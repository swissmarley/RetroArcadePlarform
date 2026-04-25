const DURATION_MS = 600;

export class CrtPowerOn {
  private overlay: HTMLDivElement;

  constructor() {
    this.overlay = document.createElement('div');
    this.overlay.style.cssText = `
      position: fixed; inset: 0; z-index: 9999;
      background: #000;
      pointer-events: none;
      display: none;
    `;
    document.body.appendChild(this.overlay);
  }

  play(): Promise<void> {
    return new Promise((resolve) => {
      const start = performance.now();
      this.overlay.style.display = 'block';
      this.overlay.style.background = '#000';

      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / DURATION_MS);
        // 3 phases: collapse to bright line (0..0.4), hold (0.4..0.55), expand (0.55..1)
        let scaleY: number;
        let lineOpacity: number;
        if (t < 0.4) {
          const k = t / 0.4;
          scaleY = 1 - 0.99 * k;
          lineOpacity = k;
        } else if (t < 0.55) {
          scaleY = 0.01;
          lineOpacity = 1;
        } else {
          const k = (t - 0.55) / 0.45;
          scaleY = 0.01 + 0.99 * k;
          lineOpacity = 1 - k;
        }
        this.overlay.style.background = `
          radial-gradient(
            ellipse 100% ${Math.max(0.01, scaleY) * 100}% at 50% 50%,
            rgba(255, 255, 255, ${lineOpacity}) 0%,
            rgba(255, 43, 214, ${lineOpacity * 0.4}) 30%,
            #000 60%
          ),
          #000`;
        if (t < 1) requestAnimationFrame(tick);
        else { this.overlay.style.display = 'none'; resolve(); }
      };
      requestAnimationFrame(tick);
    });
  }
}
