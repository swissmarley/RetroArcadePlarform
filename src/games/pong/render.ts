import {
  VIEW_W, VIEW_H, COURT_TOP, COURT_BOTTOM, BALL_SIZE, PADDLE_W, PADDLE_H,
  type Ball, type Paddle,
} from './entities.js';

export interface Scene {
  paddleL: Paddle;
  paddleR: Paddle;
  ball: Ball;
  ballVisible: boolean;
  score: number;
  hits: number;
  hudVisible: boolean;
  countdownText: string | null;     // "3" / "2" / "1" / "GO" or null
  aceFlash: boolean;
  gameOver: boolean;
}

const COLOR_BG       = '#000000';
const COLOR_PADDLE_L = '#00f0ff';
const COLOR_PADDLE_R = '#ff2bd6';
const COLOR_BALL     = '#ffffff';
const COLOR_NET      = '#ffffff';
const COLOR_HUD      = '#00f0ff';

export function fitToCanvas(ctx: CanvasRenderingContext2D, canvasW: number, canvasH: number): void {
  const scale = Math.min(canvasW / VIEW_W, canvasH / VIEW_H);
  const ox = (canvasW - VIEW_W * scale) / 2;
  const oy = (canvasH - VIEW_H * scale) / 2;
  ctx.fillStyle = COLOR_BG;
  ctx.fillRect(0, 0, canvasW, canvasH);
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);
}

function drawNet(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = COLOR_NET;
  const segH = 8;
  const gap = 4;
  const x = VIEW_W / 2 - 2;
  for (let y = COURT_TOP + 4; y + segH <= COURT_BOTTOM; y += segH + gap) {
    ctx.fillRect(x, y, 4, segH);
  }
  ctx.restore();
}

function drawText(
  ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string, size: number,
): void {
  ctx.fillStyle = color;
  ctx.font = `${size}px "Press Start 2P", monospace`;
  ctx.textBaseline = 'top';
  ctx.fillText(text, x, y);
}

export function drawScene(ctx: CanvasRenderingContext2D, scene: Scene): void {
  ctx.fillStyle = COLOR_BG;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  drawNet(ctx);

  // Walls (thin lines for readability)
  ctx.fillStyle = '#222';
  ctx.fillRect(0, COURT_TOP - 1, VIEW_W, 1);
  ctx.fillRect(0, COURT_BOTTOM, VIEW_W, 1);

  // Paddles
  ctx.fillStyle = COLOR_PADDLE_L;
  ctx.fillRect(scene.paddleL.x, scene.paddleL.y, PADDLE_W, PADDLE_H);
  ctx.fillStyle = COLOR_PADDLE_R;
  ctx.fillRect(scene.paddleR.x, scene.paddleR.y, PADDLE_W, PADDLE_H);

  // Ball trail (one frame back along velocity)
  if (scene.ballVisible) {
    const speed = Math.hypot(scene.ball.vx, scene.ball.vy);
    if (speed > 0) {
      ctx.save();
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = COLOR_BALL;
      const trailLen = Math.min(8, speed / 60);
      const tx = scene.ball.x - (scene.ball.vx / speed) * trailLen;
      const ty = scene.ball.y - (scene.ball.vy / speed) * trailLen;
      ctx.fillRect(tx, ty, BALL_SIZE, BALL_SIZE);
      ctx.restore();
    }
    ctx.fillStyle = COLOR_BALL;
    ctx.fillRect(scene.ball.x, scene.ball.y, BALL_SIZE, BALL_SIZE);
  }

  if (scene.hudVisible) {
    drawText(ctx, `PLAYER  ${scene.score}`, VIEW_W / 2 - 56, 4, COLOR_HUD, 8);
    drawText(ctx, `HITS ${scene.hits}`, VIEW_W - 70, 4, COLOR_HUD, 8);
  }

  if (scene.countdownText) {
    drawText(ctx, scene.countdownText, VIEW_W / 2 - 12, VIEW_H / 2 - 12, '#ffe600', 24);
  }

  if (scene.aceFlash) {
    drawText(ctx, 'ACE!  +5', VIEW_W / 2 - 48, VIEW_H / 2 - 8, '#ff2bd6', 16);
  }

  if (scene.gameOver) {
    drawText(ctx, 'GAME OVER', VIEW_W / 2 - 48, VIEW_H / 2 - 8, '#ff2bd6', 16);
  }
}
