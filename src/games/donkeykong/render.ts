import { TILE, GRID_W, GRID_H, FULL_W, FULL_H, HUD_H, PLAYFIELD_H, PLAYFIELD_W, type Dir } from './entities.js';
import { type StageDef } from './stages.js';
import {
  type ProgSprite,
  MARIO_PROG, DK_PROG, BARREL_PROG, FIREBALL_PROG,
  PAULINE_PROG, HAMMER_PROG, HEART_PROG,
  getOilDrumProg, LADDER_PROG,
  BONUS_HAT_PROG, BONUS_PURSE_PROG, BONUS_UMBRELLA_PROG,
  blitProgFeet, blitProgCenter,
} from './sprites-prog.js';
import { REAL, ready, blitRealFeet } from './sprites-real.js';

// ─── Girder colour palette ────────────────────────────────────────────────────
const GIRDER_COLORS: Record<string, string> = {
  brown:  '#b86030',
  red:    '#d84040',
  blue:   '#4040d8',
  yellow: '#d8b000',
  pink:   '#e870a0',
  green:  '#40b840',
  cyan:   '#40b8d8',
};

// ═══════════════════════════════════════════════════════════════════════════════
// SCENE INTERFACE
// ═══════════════════════════════════════════════════════════════════════════════

export interface Scene {
  stage: StageDef;
  stageNum: number;
  marioX: number;
  marioY: number;
  marioDir: Dir;
  marioFrame: number;
  marioPhase: 'idle' | 'walk' | 'climb' | 'jump' | 'hammer' | 'death' | 'dead';
  marioVisible: boolean;
  dkFrame: 'idle1' | 'idle2' | 'throw1' | 'throw2';
  dkX: number;
  dkY: number;
  barrels: ReadonlyArray<{ x: number; y: number; frame: number; kind: 'normal' | 'fire' }>;
  fireballs: ReadonlyArray<{ x: number; y: number; frame: number }>;
  hammerPickups: ReadonlyArray<{ x: number; y: number }>;
  hammerActive: boolean;
  paulineVisible: boolean;
  paulineFrame: 'normal' | 'help';
  oilFireFrame: number;
  score: number;
  highScore: number;
  level: number;
  lives: number;
  bonusItems: ReadonlyArray<string>;
  overlay: 'none' | 'ready' | 'gameOver' | 'stageClear';
  overlayBlink: boolean;
  flashWhite: boolean;
}

// ═══════════════════════════════════════════════════════════════════════════════
// CANVAS FITTING
// ═══════════════════════════════════════════════════════════════════════════════

export function fitToCanvas(ctx: CanvasRenderingContext2D, cw: number, ch: number): void {
  const scale = Math.min(cw / FULL_W, ch / FULL_H);
  const dx = Math.floor((cw - FULL_W * scale) / 2);
  const dy = Math.floor((ch - FULL_H * scale) / 2);
  ctx.translate(dx, dy);
  ctx.scale(scale, scale);
}

// ═══════════════════════════════════════════════════════════════════════════════
// BACKGROUND BAKING
// ═══════════════════════════════════════════════════════════════════════════════

const bgCache = new Map<string, HTMLCanvasElement>();

function bakeKey(stageNum: number): string {
  return `dk-stage-${stageNum}`;
}

function bakeStageBackground(stage: StageDef, stageNum: number): HTMLCanvasElement {
  const key = bakeKey(stageNum);
  const cached = bgCache.get(key);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = PLAYFIELD_W;
  c.height = PLAYFIELD_H;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const { grid, rowColors } = stage;

  // Pass 1: girders. Each girder tile is filled with the row's color and
  // capped with a darker stripe top + bottom so the platform reads as a beam.
  for (let ty = 0; ty < GRID_H; ty++) {
    const row = grid[ty]!;
    for (let tx = 0; tx < GRID_W; tx++) {
      const ch = row[tx]!;
      if (ch !== '#' && ch !== 'H' && ch !== 'O') continue;
      const px = tx * TILE;
      const py = ty * TILE;
      const colorName = rowColors[ty] ?? 'brown';
      const color = GIRDER_COLORS[colorName] ?? GIRDER_COLORS['brown']!;
      ctx.fillStyle = color;
      ctx.fillRect(px, py, TILE, TILE);
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(px, py, TILE, 1);
      ctx.fillRect(px, py + TILE - 1, TILE, 1);
    }
  }

  // Pass 2: ladders. Drawn after girders so the rails read clearly against
  // any platform underneath. Each '|' tile renders one TILE×TILE ladder
  // segment from LADDER_PROG (8×8 pattern, scaled down from the 16×16 cached
  // canvas via drawImage — the LADDER_PROG canvas is 2× the logical size).
  for (let ty = 0; ty < GRID_H; ty++) {
    const row = grid[ty]!;
    for (let tx = 0; tx < GRID_W; tx++) {
      if (row[tx] !== '|') continue;
      const px = tx * TILE;
      const py = ty * TILE;
      ctx.drawImage(
        LADDER_PROG.canvas,
        0, 0, LADDER_PROG.canvas.width, LADDER_PROG.canvas.height,
        px, py, TILE, TILE,
      );
    }
  }

  bgCache.set(key, c);
  return c;
}

export function clearBgCache(): void {
  bgCache.clear();
}

// ═══════════════════════════════════════════════════════════════════════════════
// MAIN DRAW
// ═══════════════════════════════════════════════════════════════════════════════

export function drawScene(ctx: CanvasRenderingContext2D, s: Scene): void {
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, FULL_W, FULL_H);

  if (s.flashWhite) {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, HUD_H, PLAYFIELD_W, PLAYFIELD_H);
    drawHUD(ctx, s);
    ctx.restore();
    return;
  }

  // Stage background
  const bg = bakeStageBackground(s.stage, s.stageNum);
  ctx.drawImage(bg, 0, HUD_H);

  // Playfield (clipped)
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, HUD_H, PLAYFIELD_W, PLAYFIELD_H);
  ctx.clip();

  const pfTop = HUD_H;

  // Oil drums — real sprite + procedural flame on top.
  for (let ty = 0; ty < GRID_H; ty++) {
    const row = s.stage.grid[ty]!;
    for (let tx = 0; tx < GRID_W; tx++) {
      if (row[tx] === 'O') {
        const cx = tx * TILE + TILE / 2 + 2;
        const cy = ty * TILE + TILE / 2 + pfTop;
        if (ready(REAL.oilDrum)) {
          // Bottom-aligned drum (16×16). Procedural flame still drawn on top
          // so the hazard reads as "burning oil" the way the arcade did.
          blitRealFeet(ctx, REAL.oilDrum, cx, cy + REAL.oilDrum.h / 2);
          const drumSprite = getOilDrumProg(s.oilFireFrame);
          blitProgCenter(ctx, drumSprite, cx, cy - REAL.oilDrum.h / 2 - 2);
        } else {
          const drumSprite = getOilDrumProg(s.oilFireFrame);
          blitProgCenter(ctx, drumSprite, cx, cy);
        }
      }
    }
  }

  // Hammer pickups
  for (const h of s.hammerPickups) {
    if (ready(REAL.hammer)) {
      blitRealFeet(ctx, REAL.hammer, h.x, h.y + pfTop);
    } else {
      blitProgFeet(ctx, HAMMER_PROG, h.x, h.y + pfTop);
    }
  }

  // Fireballs (no real asset for these — keep procedural).
  for (const f of s.fireballs) {
    const sprite = FIREBALL_PROG[f.frame % FIREBALL_PROG.length]!;
    blitProgFeet(ctx, sprite, f.x, f.y + pfTop);
  }

  // Barrels — no real asset has rolling rotation frames, so the procedural
  // 4-frame rolling sprite is kept (better gameplay readability).
  for (const b of s.barrels) {
    const sprite = BARREL_PROG[b.frame % BARREL_PROG.length]!;
    blitProgFeet(ctx, sprite, b.x, b.y + pfTop);
  }

  // Pauline
  if (s.paulineVisible) {
    const pp = s.stage.paulinePos;
    if (ready(REAL.pauline)) {
      blitRealFeet(ctx, REAL.pauline, pp.x, pp.y + pfTop);
    } else {
      const pSprite = PAULINE_PROG[s.paulineFrame];
      blitProgFeet(ctx, pSprite, pp.x, pp.y + pfTop);
    }
  }

  // DK — pick a real-asset frame matching the throw phase. The animated
  // Dk1.gif handles its own idle bob (browser-driven), and the static
  // holding-barrel / blue-barrel PNGs cover the wind-up and release frames.
  {
    const realFrame =
      s.dkFrame === 'throw1' ? REAL.dkBarrel :
      s.dkFrame === 'throw2' ? REAL.dkBlueBarrel :
      REAL.dkIdle;
    if (ready(realFrame)) {
      blitRealFeet(ctx, realFrame, s.dkX, s.dkY + pfTop);
    } else {
      const dkSprite = DK_PROG[s.dkFrame];
      blitProgFeet(ctx, dkSprite, s.dkX, s.dkY + pfTop);
    }
  }

  // Mario
  if (s.marioVisible) {
    drawMario(ctx, s, pfTop);
  }

  // Overlays
  drawOverlay(ctx, s, pfTop);

  ctx.restore(); // end clip

  // HUD
  drawHUD(ctx, s);

  ctx.restore();
}

// ═══════════════════════════════════════════════════════════════════════════════
// MARIO
// ═══════════════════════════════════════════════════════════════════════════════

function drawMario(ctx: CanvasRenderingContext2D, s: Scene, pfTop: number): void {
  const flipH = s.marioDir === 'left';

  // Real-sprite path. Each phase maps to one of the bundled arcade PNGs/GIFs;
  // animated GIFs (run, hammer) animate themselves via the browser. While
  // climbing we alternate the climb / climb-top frames manually using the
  // marioFrame counter so the rungs don't appear static.
  switch (s.marioPhase) {
    case 'climb': {
      const useTop = s.marioFrame % 2 === 0;
      const real = useTop ? REAL.marioClimbTop : REAL.marioClimb;
      if (ready(real)) {
        blitRealFeet(ctx, real, s.marioX, s.marioY + pfTop);
        return;
      }
      break;
    }
    case 'jump':
      if (ready(REAL.marioJump)) {
        blitRealFeet(ctx, REAL.marioJump, s.marioX, s.marioY + pfTop, flipH);
        return;
      }
      break;
    case 'hammer':
      if (ready(REAL.marioHammer)) {
        blitRealFeet(ctx, REAL.marioHammer, s.marioX, s.marioY + pfTop, flipH);
        return;
      }
      break;
    case 'death':
    case 'dead':
      if (ready(REAL.marioDead)) {
        blitRealFeet(ctx, REAL.marioDead, s.marioX, s.marioY + pfTop);
        return;
      }
      break;
    case 'walk':
      if (ready(REAL.marioRun)) {
        blitRealFeet(ctx, REAL.marioRun, s.marioX, s.marioY + pfTop, flipH);
        return;
      }
      break;
    case 'idle':
    default:
      if (ready(REAL.marioIdle)) {
        blitRealFeet(ctx, REAL.marioIdle, s.marioX, s.marioY + pfTop, flipH);
        return;
      }
      break;
  }

  // Procedural fallback (used during the brief window before images load).
  let sprite: ProgSprite;
  switch (s.marioPhase) {
    case 'climb':
      sprite = MARIO_PROG.climb[s.marioFrame % MARIO_PROG.climb.length]!;
      blitProgFeet(ctx, sprite, s.marioX, s.marioY + pfTop);
      return;
    case 'jump':
      sprite = MARIO_PROG.jump;
      break;
    case 'hammer':
      sprite = MARIO_PROG.hammer[s.marioFrame % MARIO_PROG.hammer.length]!;
      break;
    case 'death':
    case 'dead':
      sprite = MARIO_PROG.death;
      break;
    case 'walk':
      sprite = MARIO_PROG.walk[s.marioFrame % MARIO_PROG.walk.length]!;
      break;
    case 'idle':
    default:
      sprite = MARIO_PROG.idle;
      break;
  }
  blitProgFeet(ctx, sprite, s.marioX, s.marioY + pfTop, flipH);
}

// ═══════════════════════════════════════════════════════════════════════════════
// OVERLAYS
// ═══════════════════════════════════════════════════════════════════════════════

function drawOverlay(ctx: CanvasRenderingContext2D, s: Scene, pfTop: number): void {
  if (s.overlay === 'none') return;

  ctx.save();
  ctx.font = '8px "Press Start 2P", monospace';
  ctx.textAlign = 'center';

  if (s.overlay === 'ready') {
    ctx.fillStyle = '#ffffff';
    ctx.fillText('READY!', PLAYFIELD_W / 2, pfTop + 14 * TILE);
  } else if (s.overlay === 'gameOver') {
    ctx.fillStyle = '#ff0000';
    ctx.fillText('GAME OVER', PLAYFIELD_W / 2, pfTop + 14 * TILE);
  } else if (s.overlay === 'stageClear') {
    if (s.overlayBlink) {
      ctx.fillStyle = '#ffffff';
      ctx.fillText('STAGE CLEAR!', PLAYFIELD_W / 2, pfTop + 14 * TILE);
    }
  }

  ctx.textAlign = 'start';
  ctx.restore();
}

// ═══════════════════════════════════════════════════════════════════════════════
// HUD
// ═══════════════════════════════════════════════════════════════════════════════

function drawHUD(ctx: CanvasRenderingContext2D, s: Scene): void {
  ctx.fillStyle = '#ffffff';
  ctx.font = '8px "Press Start 2P", monospace';

  const topY = 10;
  ctx.fillText('1UP', 16, topY);
  ctx.fillText(String(Math.floor(s.score)).padStart(6, '0'), 16, topY + 10);

  ctx.fillText('HIGH SCORE', 72, topY);
  ctx.fillText(String(Math.floor(s.highScore)).padStart(6, '0'), 80, topY + 10);

  ctx.fillText('L=' + String(s.level).padStart(2, '0'), 170, topY + 10);

  // Lives (hearts) below playfield
  const bottomY = HUD_H + PLAYFIELD_H + 12;
  for (let i = 0; i < Math.max(0, s.lives - 1); i++) {
    blitProgCenter(ctx, HEART_PROG, 20 + i * 16, bottomY);
  }

  // Bonus items
  const bonusSprites: Record<string, ProgSprite> = {
    hat: BONUS_HAT_PROG, purse: BONUS_PURSE_PROG, umbrella: BONUS_UMBRELLA_PROG,
  };
  for (let i = 0; i < s.bonusItems.length; i++) {
    const key = s.bonusItems[i]!;
    const sprite = bonusSprites[key];
    if (sprite) {
      blitProgCenter(ctx, sprite, FULL_W - 24 - i * 20, bottomY);
    }
  }
}

