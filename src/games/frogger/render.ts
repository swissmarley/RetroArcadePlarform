import {
  CANVAS_W, CANVAS_H,
  HOME_BAY_Y, HOME_BAY_H, ARRIVAL_Y, ARRIVAL_H,
  RIVER_Y, RIVER_LANE_H, RIVER_LANES,
  MIDDLE_Y, MIDDLE_H,
  ROAD_Y, ROAD_LANE_H, ROAD_LANES,
  START_Y,
  HUD_H,
  getLaneY,
  type GameState,
} from './entities.js';
import {
  drawFrog, drawVehicle, drawLog, drawTurtle,
  drawCrocodile, drawSnake, drawFly, drawHomeBay,
  drawCarSplat, drawTimerBar,
} from './sprites.js';

// ─── Background ─────────────────────────────────────────────────────────────

function drawBackground(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = '#1a1a2e';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Home bay row
  ctx.fillStyle = '#0D1B0D';
  ctx.fillRect(0, HOME_BAY_Y, CANVAS_W, HOME_BAY_H);

  // Arrival grass
  ctx.fillStyle = '#1a5c1a';
  ctx.fillRect(0, ARRIVAL_Y, CANVAS_W, ARRIVAL_H);

  // River lanes
  for (let l = 0; l < RIVER_LANES; l++) {
    const ly = RIVER_Y + l * RIVER_LANE_H;
    ctx.fillStyle = l % 2 === 0 ? '#0D47A1' : '#1565C0';
    ctx.fillRect(0, ly, CANVAS_W, RIVER_LANE_H);
    // Subtle wave lines
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 0.5;
    for (let wy = ly + 2; wy < ly + RIVER_LANE_H; wy += 5) {
      ctx.beginPath(); ctx.moveTo(0, wy + ((wy - ly) % 2 ? 2 : -2)); ctx.lineTo(CANVAS_W, wy); ctx.stroke();
    }
    ctx.lineWidth = 1;
  }

  // Middle grass
  ctx.fillStyle = '#1a5c1a';
  ctx.fillRect(0, MIDDLE_Y, CANVAS_W, MIDDLE_H);

  // Road lanes
  for (let l = 0; l < ROAD_LANES; l++) {
    const ly = ROAD_Y + l * ROAD_LANE_H;
    ctx.fillStyle = l % 2 === 0 ? '#424242' : '#4E4E4E';
    ctx.fillRect(0, ly, CANVAS_W, ROAD_LANE_H);
    // Dashed lane divider
    ctx.fillStyle = '#FFEB3B';
    for (let dx = (l * 18) % 36; dx < CANVAS_W; dx += 36) {
      ctx.fillRect(dx, ly + ROAD_LANE_H - 2, 18, 2);
    }
  }

  // Start grass
  const grassGrad = ctx.createLinearGradient(0, START_Y, 0, CANVAS_H);
  grassGrad.addColorStop(0, '#1a5c1a');
  grassGrad.addColorStop(1, '#0D3B0D');
  ctx.fillStyle = grassGrad;
  ctx.fillRect(0, START_Y, CANVAS_W, CANVAS_H - START_Y);
}

// ─── HUD ────────────────────────────────────────────────────────────────────

function drawHUD(ctx: CanvasRenderingContext2D, state: GameState): void {
  ctx.fillStyle = '#111';
  ctx.fillRect(0, 0, CANVAS_W, HUD_H);

  const pct = state.timerMs / state.totalTimerMs;

  ctx.fillStyle = '#fff';
  ctx.font = '9px "Press Start 2P", monospace';
  ctx.fillText(`SCORE ${String(state.score).padStart(6, '0')}`, 10, 14);

  ctx.fillStyle = '#aaa';
  ctx.font = '7px monospace';
  ctx.fillText(`LVL ${state.level}`, 260, 14);

  ctx.fillStyle = '#F44336';
  ctx.font = '10px monospace';
  const hearts = '❤'.repeat(Math.max(0, state.lives));
  ctx.fillText(hearts, 360, 14);

  drawTimerBar(ctx, 440, 6, Math.max(0, pct));
  ctx.fillStyle = '#888';
  ctx.font = '6px monospace';
  ctx.fillText('TIME', 440, 22);
}

// ─── Main Render ────────────────────────────────────────────────────────────

export function renderScene(ctx: CanvasRenderingContext2D, state: GameState, frame: number): void {
  drawBackground(ctx);

  // River Objects
  for (const obj of state.riverObjects) {
    const ly = getLaneY(obj.lane, false);
    if (obj.type === 'log-short' || obj.type === 'log-long') {
      drawLog(ctx, obj.x, ly, obj.width);
    } else if (obj.type === 'turtle') {
      drawTurtle(ctx, obj.x, ly, obj.diving);
    } else if (obj.type === 'crocodile') {
      drawCrocodile(ctx, obj.x, ly, frame);
    }

    // Lady frog riding on this river object
    if (state.ladyFrogIdx >= 0 && state.riverObjects[state.ladyFrogIdx] === obj) {
      drawFrog(ctx, obj.x, ly - 6, 'up', false, '#E91E63', '#F48FB1', '#AD1457');
    }
  }

  // Snake on middle strip
  if (state.level >= 3) {
    const snakeX = 180 + Math.sin(frame * 0.03) * 120;
    drawSnake(ctx, snakeX, MIDDLE_Y + MIDDLE_H / 2, frame);
  }

  // Vehicles
  for (const v of state.vehicles) {
    const ly = getLaneY(v.lane, true);
    const flipped = v.speed < 0;
    drawVehicle(ctx, v.x, ly, v.type, v.color, flipped);
  }

  // Home Bays
  for (const bay of state.homeBays) {
    drawHomeBay(ctx, bay.x, bay.y, bay.state, frame);
    if (bay.state === 'fly') {
      drawFly(ctx, bay.x + 24, bay.y - 8, frame);
    }
  }

  // Frog
  const frog = state.frog;
  if (!frog.dead) {
    drawFrog(ctx, frog.x, frog.y, frog.facingDir, frog.hopping);

    // Escort indicator
    if (frog.escortingLady) {
      ctx.fillStyle = '#F48FB1';
      ctx.font = '7px monospace';
      ctx.fillText('♡', frog.x + 18, frog.y - 14);
    }
  } else if (state.phase.kind === 'dying' && state.phase.cause === 'car') {
    drawCarSplat(ctx, frog.x, frog.y);
  }

  // Phase Overlays
  if (state.phase.kind === 'ready') {
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = '#fff';
    ctx.font = '12px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('GET READY!', CANVAS_W / 2, CANVAS_H / 2 - 10);
    ctx.fillText(`LEVEL ${state.level}`, CANVAS_W / 2, CANVAS_H / 2 + 14);
    ctx.textAlign = 'start';
  }

  if (state.phase.kind === 'dying') {
    ctx.fillStyle = 'rgba(255,0,0,0.15)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  }

  if (state.phase.kind === 'levelClear') {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = '#FFEB3B';
    ctx.font = '14px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('LEVEL CLEAR!', CANVAS_W / 2, CANVAS_H / 2 - 10);
    const timeBonus = Math.floor(state.timerMs / 1000) * 10;
    ctx.fillText(`+${timeBonus} BONUS`, CANVAS_W / 2, CANVAS_H / 2 + 14);
    ctx.textAlign = 'start';
  }

  if (state.phase.kind === 'gameOver') {
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = '#F44336';
    ctx.font = '16px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('GAME OVER', CANVAS_W / 2, CANVAS_H / 2 - 10);
    ctx.fillStyle = '#fff';
    ctx.font = '10px "Press Start 2P", monospace';
    ctx.fillText(`FINAL SCORE: ${state.score}`, CANVAS_W / 2, CANVAS_H / 2 + 16);
    ctx.textAlign = 'start';
  }

  // HUD (drawn last, on top)
  drawHUD(ctx, state);
}
