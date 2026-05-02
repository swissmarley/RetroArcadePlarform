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
  donkeykong: (ctx, w, h) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    // DK (brown block)
    ctx.fillStyle = '#8B4513';
    ctx.fillRect(w * 0.55, h * 0.18, 20, 16);
    // Pauline (pink block)
    ctx.fillStyle = '#ff69b4';
    ctx.fillRect(w * 0.15, h * 0.18, 8, 12);
    // Girder lines
    ctx.fillStyle = '#d2691e';
    ctx.fillRect(4, h * 0.30, w - 8, 3);
    ctx.fillRect(4, h * 0.48, w - 8, 3);
    ctx.fillRect(4, h * 0.66, w - 8, 3);
    ctx.fillRect(4, h * 0.84, w - 8, 3);
    // Ladders
    ctx.fillStyle = '#50fa7b';
    ctx.fillRect(w * 0.30, h * 0.30, 2, h * 0.18);
    ctx.fillRect(w * 0.70, h * 0.48, 2, h * 0.18);
    // Barrel
    ctx.fillStyle = '#a0522d';
    ctx.fillRect(w * 0.45, h * 0.52, 8, 8);
    // Mario
    ctx.fillStyle = '#ff0000';
    ctx.fillRect(w * 0.25, h * 0.78, 6, 8);
  },
  paperboy: (ctx, w, h) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    // Street
    ctx.fillStyle = '#555';
    ctx.fillRect(0, h * 0.3, w, h * 0.6);
    // Yellow center line
    ctx.fillStyle = '#ffe600';
    ctx.fillRect(w / 2 - 1, h * 0.3, 2, h * 0.6);
    // Sky
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.3);
    skyGrad.addColorStop(0, '#4a90d9');
    skyGrad.addColorStop(1, '#87CEEB');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h * 0.3);
    // Houses left
    ctx.fillStyle = '#2980b9';
    ctx.fillRect(w * 0.08, h * 0.2, w * 0.2, h * 0.16);
    ctx.fillStyle = '#5d3a1a';
    ctx.beginPath();
    ctx.moveTo(w * 0.06, h * 0.2);
    ctx.lineTo(w * 0.18, h * 0.1);
    ctx.lineTo(w * 0.3, h * 0.2);
    ctx.fill();
    // House right
    ctx.fillStyle = '#c0392b';
    ctx.fillRect(w * 0.68, h * 0.15, w * 0.2, h * 0.16);
    ctx.fillStyle = '#5d3a1a';
    ctx.beginPath();
    ctx.moveTo(w * 0.65, h * 0.15);
    ctx.lineTo(w * 0.78, h * 0.06);
    ctx.lineTo(w * 0.9, h * 0.15);
    ctx.fill();
    // Green mailbox left
    ctx.fillStyle = '#50fa7b';
    ctx.fillRect(w * 0.22, h * 0.32, w * 0.06, h * 0.04);
    // Red mailbox right
    ctx.fillStyle = '#ff5555';
    ctx.fillRect(w * 0.70, h * 0.28, w * 0.06, h * 0.04);
    // Paperboy (small red/blue figure)
    ctx.fillStyle = '#0000cc';
    ctx.fillRect(w * 0.45, h * 0.68, 6, 5);
    ctx.fillStyle = '#cc0000';
    ctx.fillRect(w * 0.44, h * 0.64, 8, 5);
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
