import type { InputFrame } from '../../runtime/GameModule.js';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ '; // space last
const IDLE_TIMEOUT_MS = 12_000;
const REPEAT_INITIAL_MS = 280;
const REPEAT_INTERVAL_MS = 110;

export interface InitialsEntryProps {
  score: number;
  onSubmit(initials: string): void;
}

export class InitialsEntry {
  readonly el: HTMLDivElement;
  private slotIdx = 0;
  private letters: number[] = [0, 0, 0]; // indexes into ALPHABET
  private idleSince: number;
  private lastRepeatAt = 0;
  private repeatDir: -1 | 0 | 1 = 0;
  private firstRepeatPending = false;
  private done = false;

  constructor(private props: InitialsEntryProps) {
    this.el = document.createElement('div');
    this.el.style.cssText = `
      position: fixed; inset: 0; z-index: 8000;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      background: radial-gradient(ellipse at 50% 50%, var(--bg-mid), var(--bg-deep));
      color: #fff; font-family: var(--font-pixel);
    `;
    this.el.innerHTML = `
      <div style="color: var(--neon-yellow); text-shadow: var(--glow-yellow); letter-spacing: 4px; font-size: 18px;">NEW HIGH SCORE</div>
      <div data-score style="margin-top: 14px; color: var(--neon-cyan); font-size: 12px;"></div>
      <div data-slots style="display:flex; gap: 24px; margin-top: 36px; font-size: 36px;"></div>
      <div style="margin-top: 28px; color: var(--neon-cyan); font-size: 9px; letter-spacing: 2px;">▲▼ LETTER &nbsp; ◀▶ SLOT &nbsp; ⏎ CONFIRM</div>
    `;
    const scoreEl = this.el.querySelector('[data-score]') as HTMLDivElement;
    scoreEl.textContent = `SCORE ${this.props.score}`;
    this.idleSince = performance.now();
    this.render();
  }

  private renderSlot(active: boolean, char: string): string {
    const color = active ? 'var(--neon-magenta)' : '#666';
    const glow = active ? 'text-shadow: var(--glow-magenta);' : '';
    return `<span style="color:${color}; ${glow}">${char === ' ' ? '_' : char}</span>`;
  }

  private render(): void {
    const slots = this.el.querySelector('[data-slots]') as HTMLDivElement;
    slots.innerHTML = this.letters
      .map((idx, i) => this.renderSlot(i === this.slotIdx, ALPHABET[idx] ?? 'A'))
      .join('');
  }

  handleInput(frame: InputFrame, nowMs: number): void {
    if (this.done) return;

    const anyInput =
      frame.pressed.size > 0 || Math.abs(frame.axis.x) > 0.5 || Math.abs(frame.axis.y) > 0.5;
    if (anyInput) this.idleSince = nowMs;

    if (nowMs - this.idleSince > IDLE_TIMEOUT_MS) {
      this.submit();
      return;
    }

    if (frame.pressed.has('left'))  this.slotIdx = (this.slotIdx + 2) % 3;
    if (frame.pressed.has('right')) this.slotIdx = (this.slotIdx + 1) % 3;

    // up/down with repeat
    if (frame.pressed.has('up'))   this.cycleLetter(-1, nowMs);
    if (frame.pressed.has('down')) this.cycleLetter(1, nowMs);
    if (this.repeatDir !== 0) {
      const stillHeld =
        (this.repeatDir === -1 && frame.held.has('up')) ||
        (this.repeatDir === 1 && frame.held.has('down'));
      if (!stillHeld) {
        this.repeatDir = 0;
        this.firstRepeatPending = false;
      } else {
        const wait = this.firstRepeatPending ? REPEAT_INITIAL_MS : REPEAT_INTERVAL_MS;
        if (nowMs - this.lastRepeatAt >= wait) {
          this.cycleLetter(this.repeatDir, nowMs);
          this.firstRepeatPending = false;
        }
      }
    }

    if (frame.pressed.has('start') || frame.pressed.has('a')) {
      this.submit();
    }

    this.render();
  }

  private cycleLetter(dir: -1 | 1, nowMs: number): void {
    const cur = this.letters[this.slotIdx] ?? 0;
    this.letters[this.slotIdx] = (cur + dir + ALPHABET.length) % ALPHABET.length;
    // arming a fresh hold (came from frame.pressed.has) → first repeat must wait REPEAT_INITIAL_MS
    if (this.repeatDir !== dir) this.firstRepeatPending = true;
    this.repeatDir = dir;
    this.lastRepeatAt = nowMs;
  }

  private submit(): void {
    if (this.done) return;
    this.done = true;
    const initials = this.letters.map((i) => ALPHABET[i] ?? 'A').join('').replace(/\s+$/, '').padEnd(3, 'A');
    this.props.onSubmit(initials);
  }

  destroy(): void { this.el.remove(); }
}
