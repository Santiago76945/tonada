import * as abcjs from 'abcjs';
import type { TuneObject, NoteTimingEvent } from 'abcjs';

export type PlayerStatus = 'idle' | 'loading' | 'playing' | 'paused';

export interface PlayOptions {
  program: number;
  playMelody: boolean;
  metronome: boolean;
  countIn: boolean;
  loop: boolean;
  bpm: number;
  transpose: number;
}

export interface PlayerCallbacks {
  onStatus(status: PlayerStatus): void;
  /** Note event: SVG elements currently sounding + midi pitches. null = cleared. */
  onNote(ev: { elements: Element[]; midi: number[] } | null): void;
  /** Beat tick. intro = still in count-in measure. */
  onBeat(info: { beatInMeasure: number; beatsPerMeasure: number; intro: boolean; introBeatsLeft: number }): void;
  onProgress(fraction: number): void;
  onError(message: string): void;
}

/** Metronome pattern: accent on beat 1 (high woodblock), soft on the rest. */
function drumPattern(beats: number): string {
  const hits = 'd'.repeat(beats);
  const pitches = [76, ...Array(beats - 1).fill(77)].join(' ');
  const vols = [110, ...Array(beats - 1).fill(70)].join(' ');
  return `${hits} ${pitches} ${vols}`;
}

export function beatsPerMeasure(tune: TuneObject): number {
  const meter = tune.getMeterFraction();
  const beat = tune.getBeatLength();
  return Math.max(1, Math.round(meter.num / (meter.den || 4) / beat));
}

export function defaultBpm(tune: TuneObject): number {
  return Math.round(tune.getBpm() || 90);
}

/**
 * Wraps abcjs CreateSynth (audio from the free FluidR3 soundfont) and
 * TimingCallbacks (visual cursor), so melody, metronome and score animation
 * share one clock.
 */
export class Player {
  private tune: TuneObject | null = null;
  private synth: abcjs.MidiBuffer | null = null;
  private timer: abcjs.TimingCallbacks | null = null;
  private ctx: AudioContext | null = null;
  private opts: PlayOptions | null = null;
  private status: PlayerStatus = 'idle';
  private hasAudio = false;
  private introBeats = 0;
  private token = 0;
  private wakeLock: { release(): Promise<void> } | null = null;

  constructor(private cb: PlayerCallbacks) {}

  setTune(tune: TuneObject | null) {
    if (tune === this.tune) return;
    this.stop();
    this.tune = tune;
  }

  getStatus() {
    return this.status;
  }

  private setStatus(s: PlayerStatus) {
    this.status = s;
    this.cb.onStatus(s);
    if (s === 'playing') void this.lockScreen();
    else void this.unlockScreen();
  }

  private ensureContext(): AudioContext {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  /** Start playback from `fromFraction` (0..1). */
  async play(opts: PlayOptions, fromFraction = 0) {
    if (!this.tune) return;
    this.teardown();
    const token = ++this.token;
    this.opts = opts;
    const tune = this.tune;
    const bpm = Math.max(20, Math.min(300, Math.round(opts.bpm)));
    const bpmMeasure = beatsPerMeasure(tune);
    const useCountIn = opts.countIn && fromFraction === 0;
    this.introBeats = useCountIn ? bpmMeasure : 0;
    this.hasAudio = opts.playMelody || opts.metronome || useCountIn;

    this.setStatus('loading');

    if (this.hasAudio) {
      try {
        const ctx = this.ensureContext();
        const synth = new abcjs.synth.CreateSynth();
        await synth.init({
          visualObj: tune,
          audioContext: ctx,
          options: {
            program: opts.program,
            qpm: bpm,
            midiTranspose: opts.transpose,
            chordsOff: true,
            voicesOff: !opts.playMelody,
            drum: opts.metronome || useCountIn ? drumPattern(bpmMeasure) : '',
            drumBars: 1,
            drumIntro: useCountIn ? 1 : 0,
            drumOff: !opts.metronome,
          },
        });
        await synth.prime();
        if (token !== this.token) return;
        this.synth = synth;
      } catch (e) {
        if (token !== this.token) return;
        console.error(e);
        this.cb.onError('No se pudo cargar el audio. RevisÃ¡ tu conexiÃ³n: los sonidos se descargan la primera vez.');
        this.setStatus('idle');
        return;
      }
    }

    this.timer = new abcjs.TimingCallbacks(tune, {
      qpm: bpm,
      extraMeasuresAtBeginning: useCountIn ? 1 : 0,
      beatSubdivisions: 1,
      eventCallback: (ev) => this.handleEvent(ev),
      beatCallback: (beatNumber, totalBeats) => this.handleBeat(beatNumber, totalBeats),
    });

    if (fromFraction > 0) {
      this.timer.setProgress(fromFraction);
      this.synth?.seek(fromFraction);
    }
    this.synth?.start();
    this.timer.start(fromFraction > 0 ? fromFraction : undefined);
    this.setStatus('playing');
  }

  private handleEvent(ev: NoteTimingEvent | null): undefined | 'continue' {
    if (!ev) {
      this.cb.onNote(null);
      this.cb.onProgress(1);
      const opts = this.opts;
      if (opts?.loop) {
        // restart without count-in for a seamless loop
        void this.play({ ...opts, countIn: false });
      } else {
        this.stop();
      }
      return;
    }
    const elements = (ev.elements ?? []).flat() as Element[];
    const midi = (ev.midiPitches ?? []).map((p) => p.pitch);
    this.cb.onNote({ elements, midi });
    return;
  }

  private handleBeat(beatNumber: number, totalBeats: number) {
    if (!this.tune) return;
    const per = beatsPerMeasure(this.tune);
    const intro = beatNumber < this.introBeats;
    const musical = beatNumber - this.introBeats;
    this.cb.onBeat({
      beatInMeasure: intro ? beatNumber : ((musical % per) + per) % per,
      beatsPerMeasure: per,
      intro,
      introBeatsLeft: intro ? this.introBeats - beatNumber : 0,
    });
    const span = Math.max(1, totalBeats - this.introBeats);
    this.cb.onProgress(Math.max(0, Math.min(1, musical / span)));
  }

  pause() {
    if (this.status !== 'playing') return;
    this.synth?.pause();
    this.timer?.pause();
    this.setStatus('paused');
  }

  resume() {
    if (this.status !== 'paused') return;
    this.ensureContext();
    this.synth?.resume();
    this.timer?.start();
    this.setStatus('playing');
  }

  /** Jump to a fraction of the song while keeping the current state. */
  seek(fraction: number) {
    if (!this.timer) return;
    this.timer.setProgress(fraction);
    this.synth?.seek(fraction);
    this.cb.onProgress(fraction);
  }

  stop() {
    this.token++;
    this.teardown();
    this.cb.onNote(null);
    this.cb.onProgress(0);
    if (this.status !== 'idle') this.setStatus('idle');
  }

  private teardown() {
    try {
      this.synth?.stop();
    } catch {
      /* ignore */
    }
    this.timer?.stop();
    this.synth = null;
    this.timer = null;
  }

  private async lockScreen() {
    try {
      const nav = navigator as Navigator & { wakeLock?: { request(t: 'screen'): Promise<{ release(): Promise<void> }> } };
      if (nav.wakeLock && !this.wakeLock) this.wakeLock = await nav.wakeLock.request('screen');
    } catch {
      /* not critical */
    }
  }

  private async unlockScreen() {
    try {
      await this.wakeLock?.release();
    } catch {
      /* ignore */
    }
    this.wakeLock = null;
  }
}
