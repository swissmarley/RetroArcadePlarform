import type { GameState } from './entities.js';
import {
  CANVAS_W, CANVAS_H,
  HOUSE_H,
  PB_SCREEN_X, PB_SCREEN_Y,
  worldYToScreen,
} from './entities.js';
import {
  drawPaperboy, drawObstacle, drawHouse, drawPaper,
  drawSky, drawStreet,
} from './sprites.js';

export function renderScene(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  animFrame: number,
): void {
  ctx.save();

  const { street } = state;

  // Background
  drawSky(ctx);
  drawStreet(ctx, street.offset);

  // ─── Houses ──────────────────────────────────────────────────────────
  for (const house of street.houses) {
    const screenY = worldYToScreen(house.worldY, street.offset);
    // Skip houses off screen
    if (screenY < -HOUSE_H || screenY > CANVAS_H + HOUSE_H) continue;

    drawHouse(ctx, house.x, screenY, house.color, house.subscriber, house.delivered);
  }

  // ─── Obstacles ───────────────────────────────────────────────────────
  for (const obs of street.obstacles) {
    const screenY = worldYToScreen(obs.worldY, street.offset);
    if (screenY < -30 || screenY > CANVAS_H + 30) continue;
    drawObstacle(ctx, obs.x, screenY, obs.type, obs.wobblePhase);
  }

  // ─── Papers in flight ────────────────────────────────────────────────
  for (const paper of street.papers) {
    const targetScreenX = paper.worldX;
    const targetScreenY = worldYToScreen(paper.worldY, street.offset);
    const t = paper.t;
    const px = PB_SCREEN_X + (targetScreenX - PB_SCREEN_X) * t;
    const py = PB_SCREEN_Y + (targetScreenY - PB_SCREEN_Y) * t - Math.sin(t * Math.PI) * 40;
    // Only draw if on screen
    if (py > -10 && py < CANVAS_H + 10) {
      drawPaper(ctx, px, py);
    }
  }

  // ─── Paperboy ────────────────────────────────────────────────────────
  if (state.paperboy.alive || state.phase.kind === 'dying') {
    const pb = state.paperboy;
    // Flash during death
    if (state.phase.kind === 'dying') {
      const flash = Math.floor(state.phase.remainingMs / 100) % 2 === 0;
      if (!flash) {
        ctx.restore();
        return;
      }
    }
    drawPaperboy(ctx, pb.x, pb.y, pb.steer, animFrame);
  }

  // ─── HUD ─────────────────────────────────────────────────────────────
  drawHUD(ctx, state);

  // ─── Overlays ────────────────────────────────────────────────────────
  if (state.phase.kind === 'ready') {
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = '#ffe600';
    ctx.font = '24px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('GO!', CANVAS_W / 2, CANVAS_H / 2);
    ctx.textAlign = 'start';
  }

  if (state.phase.kind === 'over') {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = '#ff0000';
    ctx.font = '18px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('GAME OVER', CANVAS_W / 2, CANVAS_H / 2 - 8);
    ctx.fillStyle = '#fff';
    ctx.font = '10px "Press Start 2P", monospace';
    ctx.fillText(`FINAL SCORE: ${state.score}`, CANVAS_W / 2, CANVAS_H / 2 + 20);
    ctx.textAlign = 'start';
  }

  ctx.restore();
}

function drawHUD(ctx: CanvasRenderingContext2D, state: GameState): void {
  ctx.save();
  // Semi-transparent HUD background
  ctx.fillStyle = 'rgba(0,0,0,0.7)';
  ctx.fillRect(0, 0, CANVAS_W, 20);

  ctx.fillStyle = '#fff';
  ctx.font = '9px "Press Start 2P", monospace';

  const scoreStr = String(state.score).padStart(7, '0');
  ctx.fillText(`SCORE:${scoreStr}`, 8, 14);

  ctx.fillText(`HOUSES:${state.housesDelivered}`, 210, 14);

  // Lives as text
  ctx.fillText('LIVES:', 370, 14);
  ctx.fillText(String(state.lives), 410, 14);

  // Papers remaining
  const papers = state.paperboy.alive ? state.paperboy.papers : 0;
  ctx.fillText(`PAPERS:${papers}`, 500, 14);

  ctx.restore();
}
