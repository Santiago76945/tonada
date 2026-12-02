/** Starter songs. Simple melodies that fit a 12-hole C ocarina. */
export interface SongTemplate {
  title: string;
  abc: string;
}

export const TEMPLATES: SongTemplate[] = [
  {
    title: 'Twinkle, Twinkle, Little Star',
    abc: `X:1
T:Twinkle, Twinkle, Little Star
C:Tradicional
M:4/4
L:1/4
Q:1/4=90
K:C
C C G G | A A G2 | F F E E | D D C2 |
G G F F | E E D2 | G G F F | E E D2 |
C C G G | A A G2 | F F E E | D D C2 |]`,
  },
  {
    title: 'London Bridge Is Falling Down',
    abc: `X:1
T:London Bridge Is Falling Down
C:Tradicional
M:4/4
L:1/4
Q:1/4=100
K:C
G3/2 A/ G F | E F G2 | D E F2 | E F G2 |
G3/2 A/ G F | E F G2 | D2 G2 | E C2 z |]`,
  },
  {
    title: 'Amazing Grace',
    abc: `X:1
T:Amazing Grace
C:John Newton
M:3/4
L:1/4
Q:1/4=80
K:G
D | G2 B/G/ | B2 A | G2 E | D2 D | G2 B/G/ | B2 A | d3- | d2 B |
d3/2 B/ d/B/ | G2 D | E3/2 G/ G/E/ | D2 D | G2 B/G/ | B2 A | G3- | G2 |]`,
  },
  {
    title: 'Oda a la Alegría',
    abc: `X:1
T:Oda a la Alegría
C:L. v. Beethoven
M:4/4
L:1/4
Q:1/4=100
K:C
E E F G | G F E D | C C D E | E3/2 D/ D2 |
E E F G | G F E D | C C D E | D3/2 C/ C2 |]`,
  },
];

export const BLANK_SONG = `X:1
T:Nueva canción
M:4/4
L:1/4
Q:1/4=90
K:C
C D E F | G2 G2 | A A A A | G4 |]`;
