import type {
  GameModule, GameInstance, Services, InputFrame,
} from './GameModule.js';

export class GameHost {
  private instance: GameInstance | null = null;
  private ctx: CanvasRenderingContext2D;
  private crashed = false;
  onCrash: ((err: unknown) => void) | null = null;

  constructor(public readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('GameHost: canvas 2d ctx unavailable');
    this.ctx = ctx;
  }

  mount(game: GameModule, services: Services): GameInstance | null {
    this.crashed = false;
    try {
      this.instance = game.mount(
        { canvas: this.canvas, width: this.canvas.width, height: this.canvas.height },
        services,
      );
      return this.instance;
    } catch (err) {
      this.crash(err);
      return null;
    }
  }

  frame(dtMs: number, input: InputFrame): void {
    if (!this.instance || this.crashed) return;
    try {
      this.instance.tick(dtMs, input);
      // tick may have synchronously called services.exit → unmount, which sets instance = null
      if (!this.instance || this.crashed) return;
      this.instance.render(this.ctx);
    } catch (err) {
      this.crash(err);
    }
  }

  pause(): void { if (this.instance && !this.crashed) this.instance.pause(); }
  resume(): void { if (this.instance && !this.crashed) this.instance.resume(); }

  unmount(): void {
    if (this.instance && !this.crashed) {
      try { this.instance.teardown(); } catch { /* ignore on unmount */ }
    }
    this.instance = null;
    this.crashed = false;
  }

  private crash(err: unknown): void {
    if (this.instance && !this.crashed) {
      try { this.instance.teardown(); } catch { /* ignore */ }
    }
    this.crashed = true;
    this.onCrash?.(err);
  }
}
