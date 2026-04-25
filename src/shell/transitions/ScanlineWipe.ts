const DURATION_MS = 400;

export class ScanlineWipe {
  private overlay: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  constructor() {
    this.overlay = document.createElement('canvas');
    this.overlay.style.cssText = `
      position: fixed; inset: 0; z-index: 9999;
      pointer-events: none;
      display: none;
    `;
    document.body.appendChild(this.overlay);
    const ctx = this.overlay.getContext('2d');
    if (!ctx) throw new Error('ScanlineWipe: 2d ctx unavailable');
    this.ctx = ctx;
  }

  play(): Promise<void> {
    this.overlay.width = window.innerWidth;
    this.overlay.height = window.innerHeight;
    return new Promise((resolve) => {
      const start = performance.now();
      this.overlay.style.display = 'block';
      const w = this.overlay.width;
      const h = this.overlay.height;

      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / DURATION_MS);
        this.ctx.clearRect(0, 0, w, h);

        // covered region grows top-to-bottom
        const covered = h * t;
        this.ctx.fillStyle = '#0a0118';
        this.ctx.fillRect(0, 0, w, covered);

        // scanlines
        this.ctx.fillStyle = 'rgba(255, 43, 214, 0.55)';
        for (let y = 0; y < covered; y += 3) {
          this.ctx.fillRect(0, y, w, 1);
        }

        // brief noise band right at the leading edge mid-wipe
        if (t > 0.3 && t < 0.7) {
          this.ctx.fillStyle = '#fff';
          for (let i = 0; i < 200; i++) {
            const x = Math.random() * w;
            const y = covered - Math.random() * 14;
            this.ctx.fillRect(x, y, 2, 1);
          }
        }

        if (t < 1) requestAnimationFrame(tick);
        else { this.overlay.style.display = 'none'; resolve(); }
      };
      requestAnimationFrame(tick);
    });
  }
}
