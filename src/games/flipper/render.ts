import {
  CANVAS_W, CANVAS_H, PF_X, PF_Y, PF_W, PF_H, DMD_H,
  FLIPPER_LEN, FLIPPER_THICKNESS,
  type GameState, type Flipper,
} from './entities.js';

const COL_BG = '#0A0014';
const COL_PF = '#1A0030';
const COL_NEON_PINK = '#FF2A6D';
const COL_NEON_CYAN = '#05D9E8';
const COL_NEON_YELLOW = '#FFE66D';
const COL_DMD_BG = '#070016';
const COL_DMD_FG = '#FF8C42';
const COL_BEZEL = '#150028';

export function renderScene(ctx: CanvasRenderingContext2D, state: GameState): void {
  ctx.fillStyle = COL_BG;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  drawDmd(ctx, state);

  ctx.fillStyle = COL_BEZEL;
  ctx.fillRect(0, DMD_H, PF_X, PF_H);
  ctx.fillRect(PF_X + PF_W, DMD_H, CANVAS_W - (PF_X + PF_W), PF_H);

  drawBezelIndicators(ctx, state);

  ctx.save();
  ctx.translate(PF_X + state.nudge.shakeOffset.x, PF_Y + state.nudge.shakeOffset.y);
  ctx.fillStyle = COL_PF;
  ctx.fillRect(0, 0, PF_W, PF_H);
  drawTable(ctx, state);
  drawFixtures(ctx, state);
  drawFlippers(ctx, state);
  drawBalls(ctx, state);
  ctx.restore();
}

function drawDmd(ctx: CanvasRenderingContext2D, s: GameState): void {
  ctx.fillStyle = COL_DMD_BG;
  ctx.fillRect(0, 0, CANVAS_W, DMD_H);
  ctx.fillStyle = COL_DMD_FG;
  ctx.font = '24px "Press Start 2P", monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(String(s.score).padStart(7, '0'), 16, DMD_H / 2);
  ctx.textAlign = 'right';
  ctx.fillText(`BALL ${s.ball}  X${s.multiplier}`, CANVAS_W - 16, DMD_H / 2);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'start';
  if (s.nudge.tilted) {
    ctx.fillStyle = COL_NEON_PINK;
    ctx.textAlign = 'center';
    ctx.fillText('TILT', CANVAS_W / 2, DMD_H / 2 + 8);
    ctx.textAlign = 'start';
  } else if (s.tMs < s.nudge.warnUntilMs) {
    ctx.fillStyle = COL_NEON_YELLOW;
    ctx.textAlign = 'center';
    ctx.fillText('DANGER', CANVAS_W / 2, DMD_H / 2 + 8);
    ctx.textAlign = 'start';
  }
}

function drawBezelIndicators(ctx: CanvasRenderingContext2D, s: GameState): void {
  const letters = ['B', 'O', 'N', 'U', 'S'];
  ctx.font = '16px "Press Start 2P", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 5; i++) {
    const lit = i < s.bonus.letters;
    ctx.fillStyle = lit ? COL_NEON_YELLOW : '#3A2050';
    ctx.fillText(letters[i]!, PF_X / 2, DMD_H + 30 + i * 26);
  }
  ctx.font = '12px "Press Start 2P", monospace';
  for (let i = 0; i < 3; i++) {
    const t = s.fixtures.dropTargets[i]!;
    ctx.fillStyle = t.down ? '#3A2050' : COL_NEON_CYAN;
    ctx.fillRect(PF_X + PF_W + 18 + i * 30, DMD_H + 30, 22, 22);
  }
  const meterY = DMD_H + 250;
  ctx.strokeStyle = '#3A2050';
  ctx.strokeRect(PF_X + PF_W + 16, meterY, 90, 12);
  const total = s.nudge.history
    .filter(h => s.tMs - h.tMs <= 800)
    .reduce((sum, h) => sum + h.magnitude, 0);
  const pct = Math.min(1, total / 600);
  ctx.fillStyle = pct > 0.66 ? COL_NEON_PINK : pct > 0.33 ? COL_NEON_YELLOW : COL_NEON_CYAN;
  ctx.fillRect(PF_X + PF_W + 16, meterY, 90 * pct, 12);
  ctx.fillStyle = '#666';
  ctx.font = '8px "Press Start 2P", monospace';
  ctx.fillText('TILT', PF_X + PF_W + 16 + 45, meterY + 24);
  const pgX = PF_X + PF_W + 16;
  const pgY = DMD_H + PF_H - 90;
  ctx.strokeStyle = '#3A2050';
  ctx.strokeRect(pgX, pgY, 18, 70);
  ctx.fillStyle = COL_NEON_PINK;
  const fillH = 70 * s.plunger.charge;
  ctx.fillRect(pgX, pgY + 70 - fillH, 18, fillH);
  ctx.textAlign = 'start';
  ctx.textBaseline = 'alphabetic';
}

function drawTable(ctx: CanvasRenderingContext2D, s: GameState): void {
  ctx.strokeStyle = COL_NEON_CYAN;
  ctx.lineWidth = 2;
  for (const seg of s.fixtures.staticSegments) {
    ctx.beginPath();
    ctx.moveTo(seg.a.x, seg.a.y);
    ctx.lineTo(seg.b.x, seg.b.y);
    ctx.stroke();
  }
}

function drawFixtures(ctx: CanvasRenderingContext2D, s: GameState): void {
  for (const b of s.fixtures.popBumpers) {
    const flashing = s.tMs < b.flashUntilMs;
    ctx.fillStyle = flashing ? COL_NEON_YELLOW : COL_NEON_PINK;
    ctx.beginPath();
    ctx.arc(b.pos.x, b.pos.y, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.strokeStyle = COL_NEON_YELLOW;
  ctx.lineWidth = 4;
  for (const sl of s.fixtures.slingshots) {
    ctx.beginPath();
    ctx.moveTo(sl.a.x, sl.a.y);
    ctx.lineTo(sl.b.x, sl.b.y);
    ctx.stroke();
  }
  for (const t of s.fixtures.dropTargets) {
    if (t.down) continue;
    ctx.fillStyle = COL_NEON_CYAN;
    const w = t.b.x - t.a.x;
    ctx.fillRect(t.a.x, t.a.y - 6, w, 6);
  }
  const sp = s.fixtures.spinner;
  ctx.save();
  ctx.translate(sp.pivot.x, sp.pivot.y);
  ctx.rotate(sp.angleRad);
  ctx.strokeStyle = COL_NEON_YELLOW;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-sp.halfLen, 0);
  ctx.lineTo(sp.halfLen, 0);
  ctx.stroke();
  ctx.restore();
  const sa = s.fixtures.saucer;
  ctx.fillStyle = sa.capturing ? COL_NEON_PINK : '#3A2050';
  ctx.beginPath();
  ctx.arc(sa.pos.x, sa.pos.y, sa.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.stroke();
  for (const lane of s.fixtures.rolloverLanes) {
    ctx.fillStyle = lane.lit === 'on' ? COL_NEON_YELLOW : '#3A2050';
    ctx.fillRect(lane.trigger.a.x, lane.trigger.a.y - 4, lane.trigger.b.x - lane.trigger.a.x, 4);
  }
}

function drawFlippers(ctx: CanvasRenderingContext2D, s: GameState): void {
  drawFlipper(ctx, s.flippers.left);
  drawFlipper(ctx, s.flippers.right);
}

function drawFlipper(ctx: CanvasRenderingContext2D, f: Flipper): void {
  const tipX = f.pivot.x + FLIPPER_LEN * Math.cos(f.angleRad);
  const tipY = f.pivot.y + FLIPPER_LEN * Math.sin(f.angleRad);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = FLIPPER_THICKNESS;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(f.pivot.x, f.pivot.y);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();
  ctx.lineCap = 'butt';
}

function drawBalls(ctx: CanvasRenderingContext2D, s: GameState): void {
  for (const b of s.balls) {
    if (!b.alive) continue;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(b.pos.x, b.pos.y, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#888';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}
