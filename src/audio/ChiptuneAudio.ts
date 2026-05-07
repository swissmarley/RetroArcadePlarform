import type { SfxName, AmbientName } from '../runtime/GameModule.js';

interface Recipe {
  type: OscillatorType;
  freqStart: number;
  freqEnd: number;
  durationMs: number;
  gainPeak: number;
}

const RECIPES: Record<SfxName, Recipe> = {
  'nav-blip':       { type: 'square',   freqStart: 880,  freqEnd: 880,  durationMs: 60,  gainPeak: 0.18 },
  'nav-deny':       { type: 'sawtooth', freqStart: 220,  freqEnd: 110,  durationMs: 120, gainPeak: 0.20 },
  'start-game':     { type: 'square',   freqStart: 440,  freqEnd: 1320, durationMs: 240, gainPeak: 0.25 },
  'paddle-bounce':  { type: 'square',   freqStart: 660,  freqEnd: 660,  durationMs: 50,  gainPeak: 0.20 },
  'wall-bounce':    { type: 'square',   freqStart: 440,  freqEnd: 440,  durationMs: 40,  gainPeak: 0.15 },
  'brick-break':    { type: 'square',   freqStart: 990,  freqEnd: 1320, durationMs: 80,  gainPeak: 0.22 },
  'life-lost':      { type: 'sawtooth', freqStart: 330,  freqEnd: 110,  durationMs: 360, gainPeak: 0.30 },
  'gameover':       { type: 'sawtooth', freqStart: 220,  freqEnd: 55,   durationMs: 800, gainPeak: 0.35 },
  'highscore':      { type: 'square',   freqStart: 660,  freqEnd: 1760, durationMs: 600, gainPeak: 0.28 },
  'tetris-clear':   { type: 'square',   freqStart: 660,  freqEnd: 1980, durationMs: 320, gainPeak: 0.30 },
  'pac-chomp':      { type: 'square',   freqStart: 660,  freqEnd: 880,  durationMs: 40,  gainPeak: 0.16 },
  'pac-eat-ghost':  { type: 'square',   freqStart: 220,  freqEnd: 1320, durationMs: 220, gainPeak: 0.28 },
  'pac-eat-fruit':  { type: 'square',   freqStart: 880,  freqEnd: 1760, durationMs: 180, gainPeak: 0.24 },
  'pac-power':      { type: 'sawtooth', freqStart: 110,  freqEnd: 880,  durationMs: 320, gainPeak: 0.30 },
  'paper-throw':   { type: 'square',   freqStart: 440,  freqEnd: 660,  durationMs: 80,  gainPeak: 0.15 },
  'paper-hit':     { type: 'square',   freqStart: 880,  freqEnd: 440,  durationMs: 60,  gainPeak: 0.18 },
  'paper-miss':    { type: 'sawtooth', freqStart: 220,  freqEnd: 110,  durationMs: 100, gainPeak: 0.15 },
  'bike-crash':      { type: 'sawtooth', freqStart: 330,  freqEnd: 55,   durationMs: 250, gainPeak: 0.30 },
  // Pinball SFX (real synthesis added in Task 15)
  'flipper':         { type: 'square',   freqStart: 220,  freqEnd: 440,  durationMs: 60,  gainPeak: 0.18 },
  'bumper':          { type: 'square',   freqStart: 880,  freqEnd: 1320, durationMs: 80,  gainPeak: 0.22 },
  'slingshot':       { type: 'square',   freqStart: 660,  freqEnd: 990,  durationMs: 70,  gainPeak: 0.20 },
  'drop-target':     { type: 'square',   freqStart: 440,  freqEnd: 220,  durationMs: 90,  gainPeak: 0.18 },
  'spinner':         { type: 'square',   freqStart: 660,  freqEnd: 660,  durationMs: 40,  gainPeak: 0.12 },
  'lock-saucer':     { type: 'square',   freqStart: 440,  freqEnd: 880,  durationMs: 200, gainPeak: 0.24 },
  'multiball-start': { type: 'square',   freqStart: 440,  freqEnd: 1760, durationMs: 400, gainPeak: 0.30 },
  'jackpot':         { type: 'square',   freqStart: 880,  freqEnd: 1760, durationMs: 500, gainPeak: 0.30 },
  'tilt-warning':    { type: 'sawtooth', freqStart: 330,  freqEnd: 330,  durationMs: 120, gainPeak: 0.20 },
  'tilt':            { type: 'sawtooth', freqStart: 220,  freqEnd: 110,  durationMs: 400, gainPeak: 0.28 },
  'plunger-release': { type: 'square',   freqStart: 110,  freqEnd: 880,  durationMs: 150, gainPeak: 0.22 },
  'bonus-count':     { type: 'square',   freqStart: 660,  freqEnd: 880,  durationMs: 60,  gainPeak: 0.16 },
};

export class ChiptuneAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private duck = 1;
  private ambientNode: { source: AudioBufferSourceNode; gain: GainNode } | null = null;

  private ensure(): AudioContext {
    if (!this.ctx) {
      const Ctx = (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext);
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.7;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => { /* still suspended; will retry on next call */ });
    return this.ctx;
  }

  /** Call from a user-gesture handler to wake the AudioContext on browsers that block autoplay. */
  unlock(): void { this.ensure(); }

  play(sfx: SfxName): void {
    const recipe = RECIPES[sfx];
    if (!recipe) return;
    const ctx = this.ensure();
    if (!this.master) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = recipe.type;
    const t0 = ctx.currentTime;
    const t1 = t0 + recipe.durationMs / 1000;
    osc.frequency.setValueAtTime(recipe.freqStart, t0);
    osc.frequency.linearRampToValueAtTime(recipe.freqEnd, t1);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(recipe.gainPeak * this.duck, t0 + 0.005);
    gain.gain.linearRampToValueAtTime(0, t1);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t1 + 0.02);
    osc.onended = () => { osc.disconnect(); gain.disconnect(); };
  }

  ambient(name: AmbientName, on: boolean): void {
    if (name !== 'floor-hum') return;
    const ctx = this.ensure();
    if (!this.master) return;
    if (on && !this.ambientNode) {
      const length = Math.floor(ctx.sampleRate * 1.0);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * 0.4;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 220;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.gain.linearRampToValueAtTime(0.06, ctx.currentTime + 0.4);
      source.connect(filter).connect(gain).connect(this.master);
      source.start();
      this.ambientNode = { source, gain };
    } else if (!on && this.ambientNode) {
      const { source, gain } = this.ambientNode;
      gain.gain.cancelScheduledValues(ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.3);
      setTimeout(() => { source.stop(); source.disconnect(); gain.disconnect(); }, 400);
      this.ambientNode = null;
    }
  }

  setDuck(factor: number): void {
    this.duck = Math.max(0.1, Math.min(1, factor));
  }
}
