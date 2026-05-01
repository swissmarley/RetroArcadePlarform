export type ThumbnailDrawer = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

export const THUMBNAILS: Record<string, ThumbnailDrawer> = {
  breakout: (ctx, w, h) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    const colors = ['#ff2bd6', '#ff2bd6', '#ffe600', '#ffe600', '#00f0ff', '#00f0ff'];
    const cols = 8;
    const brickW = (w - 8) / cols;
    const brickH = 6;
    for (let r = 0; r < colors.length; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = colors[r] ?? '#fff';
        ctx.fillRect(4 + c * brickW, 8 + r * (brickH + 2), brickW - 2, brickH);
      }
    }
    ctx.fillStyle = '#50fa7b';
    ctx.fillRect(w / 2 - 16, h - 12, 32, 4);
    ctx.fillStyle = '#fff';
    ctx.fillRect(w / 2 - 2, h / 2, 4, 4);
  },
  snake: (ctx, w, h) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#50fa7b';
    for (let i = 0; i < 5; i++) ctx.fillRect(20 + i * 8, h / 2, 6, 6);
    ctx.fillStyle = '#ff2bd6';
    ctx.fillRect(w - 24, h / 2 - 16, 6, 6);
  },
  pong: (ctx, w, h) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#00f0ff';
    ctx.fillRect(8, h / 2 - 14, 4, 28);
    ctx.fillStyle = '#ff2bd6';
    ctx.fillRect(w - 12, h / 2 - 14, 4, 28);
    ctx.fillStyle = '#fff';
    ctx.fillRect(w / 2 - 2, h / 2 - 2, 4, 4);
  },
  tetris: (ctx, w, h) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    const palette = ['#00f0ff', '#ff2bd6', '#ffe600', '#50fa7b'];
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = palette[i % palette.length] ?? '#fff';
      ctx.fillRect(20 + (i % 3) * 14, 30 + Math.floor(i / 3) * 14, 12, 12);
    }
  },
  invaders: (ctx, w, h) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ff2bd6';
    for (let r = 0; r < 2; r++)
      for (let c = 0; c < 5; c++)
        ctx.fillRect(14 + c * 18, 12 + r * 12, 12, 8);
    ctx.fillStyle = '#50fa7b';
    ctx.fillRect(w / 2 - 6, h - 14, 12, 6);
  },
  pacman: (ctx, w, h) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    // Pac wedge
    ctx.fillStyle = '#ffe600';
    ctx.beginPath();
    const cx = w * 0.35, cy = h * 0.55, r = Math.min(w, h) * 0.18;
    ctx.arc(cx, cy, r, Math.PI * 0.18, Math.PI * 1.82);
    ctx.lineTo(cx, cy);
    ctx.fill();
    // Dots
    ctx.fillStyle = '#ffb897';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(cx + r + 8 + i * 8, cy - 1, 2, 2);
    }
    // Blinky silhouette
    ctx.fillStyle = '#ff0000';
    const bx = w * 0.78, by = cy - r * 0.6;
    ctx.beginPath();
    ctx.arc(bx, by + r * 0.6, r, Math.PI, 0);
    ctx.lineTo(bx + r, by + r * 1.6);
    ctx.lineTo(bx - r, by + r * 1.6);
    ctx.fill();
  },
};

export function drawThumbnail(ctx: CanvasRenderingContext2D, gameId: string, w: number, h: number): void {
  const drawer = THUMBNAILS[gameId];
  if (drawer) {
    drawer(ctx, w, h);
  } else {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#444';
    ctx.font = '10px monospace';
    ctx.fillText('?', w / 2 - 3, h / 2 + 4);
  }
}
