import './carousel.css';
import { Cabinet, type CabinetSpec } from '../cabinet/Cabinet.js';
import type { InputFrame } from '../../runtime/GameModule.js';

const REPEAT_INITIAL_MS = 280;
const REPEAT_INTERVAL_MS = 140;
const SLOT_WIDTH = 180 + 40; // cabinet width + gap

export interface CarouselEvents {
  onActivate(spec: CabinetSpec): void;
  onDeny(spec: CabinetSpec): void;
  onFocusChanged(spec: CabinetSpec): void;
}

export class Carousel {
  readonly el: HTMLDivElement;
  private track: HTMLDivElement;
  private _cabinets: Cabinet[];
  private specs: CabinetSpec[];
  private _focusedIndex = 0;
  private holdSince: { dir: -1 | 1; at: number; nextRepeatAt: number } | null = null;

  constructor(specs: CabinetSpec[], private events: CarouselEvents) {
    if (specs.length === 0) throw new Error('carousel needs at least one cabinet');
    this.specs = specs;

    this.el = document.createElement('div');
    this.el.className = 'carousel';

    this.track = document.createElement('div');
    this.track.className = 'carousel__track';
    this.el.appendChild(this.track);

    this._cabinets = specs.map((s) => new Cabinet(s));
    for (const c of this._cabinets) {
      const slot = document.createElement('div');
      slot.className = 'carousel__slot';
      slot.appendChild(c.el);
      this.track.appendChild(slot);
    }

    const hint = document.createElement('div');
    hint.className = 'carousel__hint';
    hint.textContent = '◀  ▶   PRESS START';
    this.el.appendChild(hint);

    this.applyFocusClasses();
    // initial position with no animation
    this.track.style.transition = 'none';
    this.applyTransform();
    requestAnimationFrame(() => {
      this.track.style.transition = '';
    });
  }

  get focusedIndex(): number { return this._focusedIndex; }
  get focusedSpec(): CabinetSpec { return this.specs[this._focusedIndex]!; }
  get focusedCabinet(): Cabinet { return this._cabinets[this._focusedIndex]!; }
  get cabinets(): readonly Cabinet[] { return this._cabinets; }

  handleInput(frame: InputFrame, nowMs: number): void {
    // start press: shift immediately and arm repeat
    if (frame.pressed.has('left')) this.beginShift(-1, nowMs);
    if (frame.pressed.has('right')) this.beginShift(1, nowMs);

    // released
    if (!frame.held.has('left') && !frame.held.has('right')) {
      this.holdSince = null;
    }

    // repeat
    if (this.holdSince) {
      const stillHeld =
        (this.holdSince.dir === -1 && frame.held.has('left')) ||
        (this.holdSince.dir === 1 && frame.held.has('right'));
      if (!stillHeld) {
        this.holdSince = null;
      } else if (nowMs >= this.holdSince.nextRepeatAt) {
        this.shift(this.holdSince.dir);
        this.holdSince.nextRepeatAt = nowMs + REPEAT_INTERVAL_MS;
      }
    }

    if (frame.pressed.has('start')) {
      const spec = this.focusedSpec;
      if (spec.locked) this.events.onDeny(spec);
      else this.events.onActivate(spec);
    }
  }

  private beginShift(dir: -1 | 1, nowMs: number): void {
    this.shift(dir);
    this.holdSince = { dir, at: nowMs, nextRepeatAt: nowMs + REPEAT_INITIAL_MS };
  }

  private shift(dir: -1 | 1): void {
    const n = this.specs.length;
    this._focusedIndex = (this._focusedIndex + dir + n) % n;
    this.applyFocusClasses();
    this.applyTransform();
    this.events.onFocusChanged(this.focusedSpec);
  }

  private applyTransform(): void {
    const containerWidth = this.el.clientWidth || window.innerWidth;
    const offsetToCenter = containerWidth / 2 - SLOT_WIDTH / 2 - this._focusedIndex * SLOT_WIDTH;
    this.track.style.transform = `translateX(${offsetToCenter}px)`;
  }

  private applyFocusClasses(): void {
    for (let i = 0; i < this._cabinets.length; i++) {
      const slot = this.track.children[i] as HTMLElement;
      const dist = Math.abs(i - this._focusedIndex);
      slot.className = 'carousel__slot ' + (
        dist === 0 ? 'carousel__slot--focused' :
        dist === 1 ? 'carousel__slot--near' :
                     'carousel__slot--far'
      );
    }
  }

  observeResize(): () => void {
    const onResize = () => this.applyTransform();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }
}
