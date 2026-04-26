interface Spark {
  x: number; y: number;
  vx: number; vy: number;
  life: number;     // ms remaining
  maxLife: number;
  color: string;
  size: number;
}

export class ParticleField {
  private sparks: Spark[] = [];

  burst(x: number, y: number, color: string, count = 8): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.06 + Math.random() * 0.12; // px/ms
      this.sparks.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 350,
        maxLife: 350,
        color,
        size: 1.5 + Math.random() * 1.2,
      });
    }
  }

  tick(dtMs: number): void {
    for (const s of this.sparks) {
      s.x += s.vx * dtMs;
      s.y += s.vy * dtMs;
      s.vy += 0.0005 * dtMs; // gravity
      s.life -= dtMs;
    }
    this.sparks = this.sparks.filter((s) => s.life > 0);
  }

  render(ctx: CanvasRenderingContext2D): void {
    const prev = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'lighter';
    for (const s of this.sparks) {
      const alpha = Math.max(0, s.life / s.maxLife);
      ctx.fillStyle = s.color;
      ctx.globalAlpha = alpha;
      ctx.fillRect(s.x - s.size / 2, s.y - s.size / 2, s.size, s.size);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = prev;
  }

  clear(): void { this.sparks.length = 0; }
}

export class ScreenShake {
  private remaining = 0;
  private intensity = 0;

  trigger(durationMs: number, intensity: number): void {
    this.remaining = Math.max(this.remaining, durationMs);
    this.intensity = Math.max(this.intensity, intensity);
  }

  tick(dtMs: number): void {
    this.remaining = Math.max(0, this.remaining - dtMs);
    if (this.remaining === 0) this.intensity = 0;
  }

  /**
   * Translate the canvas by a small random offset based on remaining shake intensity.
   * The caller MUST wrap their render in ctx.save() / ctx.restore() — apply only translates,
   * it does not save state.
   */
  apply(ctx: CanvasRenderingContext2D): void {
    if (this.remaining <= 0) return;
    const k = this.intensity;
    const dx = (Math.random() - 0.5) * 2 * k;
    const dy = (Math.random() - 0.5) * 2 * k;
    ctx.translate(dx, dy);
  }
}
