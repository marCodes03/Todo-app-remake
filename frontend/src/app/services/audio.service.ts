import { Injectable } from '@angular/core';

/** The brand chime: three sine tones (528, 1056 and 1584 Hz), staggered, each with an exponential fade. */
const CHIME_FREQUENCIES = [528, 1056, 1584];

@Injectable({ providedIn: 'root' })
export class AudioService {
  private context: AudioContext | null = null;

  /** Creates or resumes the audio context. Call it from a user gesture (for example pressing Start). */
  async unlock(): Promise<void> {
    try {
      const ctx = this.ensureContext();
      if (ctx && ctx.state === 'suspended') await ctx.resume();
    } catch {
      // Audio is optional; never let it break the timer.
    }
  }

  /** Plays the chime. Resolves true only if audio was actually allowed to play. */
  async chime(): Promise<boolean> {
    try {
      const ctx = this.ensureContext();
      if (!ctx) return false;
      if (ctx.state === 'suspended') await ctx.resume();
      if (ctx.state !== 'running') return false;

      const start = ctx.currentTime;
      CHIME_FREQUENCIES.forEach((frequency, i) => {
        const at = start + i * 0.18;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = frequency;
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(0.16, at + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 1.6);
        osc.connect(gain).connect(ctx.destination);
        osc.start(at);
        osc.stop(at + 1.7);
      });
      return true;
    } catch {
      return false;
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.context) return this.context;
    const Ctor: typeof AudioContext | undefined =
      typeof AudioContext !== 'undefined'
        ? AudioContext
        : (globalThis as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    this.context = new Ctor();
    return this.context;
  }
}
