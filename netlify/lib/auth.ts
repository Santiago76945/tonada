import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';

/**
 * Verifies Firebase Auth ID tokens with Google's public keys.
 * No service-account secret is needed: only the (public) Firebase project id.
 */
const JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'),
);

export interface AuthUser {
  uid: string;
  email?: string;
  name?: string;
  picture?: string;
  provider: string;
}

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export async function requireUser(req: Request): Promise<AuthUser> {
  const header = req.headers.get('authorization') ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) throw new HttpError(401, 'Falta iniciar sesión');
  const projectId = process.env.FIREBASE_PROJECT_ID || 'tonada-e95e7';
  let payload: JWTPayload & { email?: string; name?: string; picture?: string; firebase?: { sign_in_provider?: string } };
  try {
    ({ payload } = await jwtVerify(token, JWKS, {
      issuer: `https://securetoken.google.com/${projectId}`,
      audience: projectId,
    }));
  } catch {
    throw new HttpError(401, 'Sesión inválida o vencida');
  }
  if (!payload.sub) throw new HttpError(401, 'Sesión inválida');
  return {
    uid: payload.sub,
    email: payload.email,
    name: payload.name,
    picture: payload.picture,
    provider: payload.firebase?.sign_in_provider ?? 'firebase',
  };
}
