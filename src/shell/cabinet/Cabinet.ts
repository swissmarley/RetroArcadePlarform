import './cabinet.css';
import { drawThumbnail } from './thumbnails.js';
import type { AttractHandle } from '../../runtime/GameModule.js';

export interface CabinetSpec {
  id: string;
  title: string;
  locked: boolean;
}

export class Cabinet {
  readonly el: HTMLDivElement;
  readonly screenCanvas: HTMLCanvasElement;
  private screenCtx: CanvasRenderingContext2D;
  private spec: CabinetSpec;
  private attract: AttractHandle | null = null;
  private lastTickAt: number | null = null;

  constructor(spec: CabinetSpec) {
    this.spec = spec;
    this.el = document.createElement('div');
    this.el.className = 'cabinet' + (spec.locked ? ' cabinet--locked' : '');

    const marquee = document.createElement('div');
    marquee.className = 'cabinet__marquee';
    marquee.textContent = `★ ${spec.title} ★`;
    this.el.appendChild(marquee);

    this.screenCanvas = document.createElement('canvas');
    this.screenCanvas.className = 'cabinet__screen';
    this.screenCanvas.width = 140;
    this.screenCanvas.height = 110;
    const ctx = this.screenCanvas.getContext('2d');
    if (!ctx) throw new Error('cabinet screen 2d context unavailable');
    this.screenCtx = ctx;
    this.el.appendChild(this.screenCanvas);

    const joystick = document.createElement('div');
    joystick.className = 'cabinet__joystick';
    this.el.appendChild(joystick);

    const buttons = document.createElement('div');
    buttons.className = 'cabinet__buttons';
    buttons.innerHTML = '<div></div><div></div>';
    this.el.appendChild(buttons);

    const coin = document.createElement('div');
    coin.className = 'cabinet__coinslot';
    this.el.appendChild(coin);

    if (spec.locked) {
      const banner = document.createElement('div');
      banner.className = 'cabinet__lock-banner';
      banner.textContent = 'COMING SOON';
      this.el.appendChild(banner);
    }

    this.drawStaticThumbnail();
  }

  private drawStaticThumbnail(): void {
    drawThumbnail(this.screenCtx, this.spec.id, this.screenCanvas.width, this.screenCanvas.height);
  }

  setAttract(handle: AttractHandle | null): void {
    if (this.attract) {
      this.attract.teardown();
      this.attract = null;
    }
    this.attract = handle;
    this.lastTickAt = null;
    if (!handle) this.drawStaticThumbnail();
  }

  tickAttract(now: number): void {
    if (!this.attract) return;
    const dt = this.lastTickAt == null ? 16 : now - this.lastTickAt;
    this.lastTickAt = now;
    this.attract.tick(dt);
    this.attract.render(this.screenCtx);
  }
}
