import { type InputFrame } from '../../runtime/GameModule.js';
import {
  TILE,
  type MarioState, type MarioPhase, type MarioForm, type Dir,
  GRAVITY, MAX_FALL_SPEED, JUMP_VELOCITY, JUMP_HOLD_GRAVITY, JUMP_RUN_BONUS,
  WALK_SPEED, RUN_SPEED, SKID_THRESHOLD,
  MARIO_SMALL_W, MARIO_SMALL_H, MARIO_BIG_W, MARIO_BIG_H,
  INVINCIBLE_MS, STAR_POWER_MS, DEATH_BOUNCE_MS, GROW_SHRINK_MS,
} from './entities.js';
import { isSolid, isBumpable, isLavaGap, getTileAt } from './level.js';

export function createMario(x: number, y: number): MarioState {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    dir: 'right',
    form: 'small',
    phase: 'idle',
    animFrame: 0,
    animTimer: 0,
    onGround: false,
    invincibleMs: 0,
    starPowerMs: 0,
    fireCooldownMs: 0,
    deathTimer: 0,
  };
}

export function marioCollisionRect(m: MarioState): { x: number; y: number; w: number; h: number } {
  if (m.form === 'small') {
    return { x: m.x - MARIO_SMALL_W / 2, y: m.y - MARIO_SMALL_H, w: MARIO_SMALL_W, h: MARIO_SMALL_H };
  }
  return { x: m.x - MARIO_BIG_W / 2, y: m.y - MARIO_BIG_H, w: MARIO_BIG_W, h: MARIO_BIG_H };
}

export function marioHitbox(m: MarioState): { x: number; y: number; radius: number } {
  if (m.form === 'small') {
    return { x: m.x, y: m.y - MARIO_SMALL_H / 2, radius: MARIO_SMALL_W / 2 };
  }
  return { x: m.x, y: m.y - MARIO_BIG_H / 2, radius: MARIO_BIG_W / 2 };
}

function tileAt(grid: string[], px: number, py: number): string {
  return getTileAt(grid, Math.floor(px / TILE), Math.floor(py / TILE));
}

function solidAt(grid: string[], px: number, py: number): boolean {
  return isSolid(tileAt(grid, px, py));
}

function resolveHorizontal(m: MarioState, grid: string[], dt: number): boolean {
  const rect = marioCollisionRect(m);
  const newX = m.x + m.vx * dt;
  const halfW = rect.w / 2;

  // Check corners at the new X position
  const topY = rect.y + 1;
  const botY = rect.y + rect.h - 2;
  const midY = rect.y + rect.h / 2;

  if (m.vx > 0) {
    const checkX = newX + halfW - 1;
    if (solidAt(grid, checkX, topY) || solidAt(grid, checkX, midY) || solidAt(grid, checkX, botY)) {
      // Snap to tile edge
      m.x = Math.floor((checkX) / TILE) * TILE - halfW;
      m.vx = 0;
      return true;
    }
  } else if (m.vx < 0) {
    const checkX = newX - halfW;
    if (solidAt(grid, checkX, topY) || solidAt(grid, checkX, midY) || solidAt(grid, checkX, botY)) {
      m.x = Math.floor((checkX) / TILE) * TILE + TILE + halfW;
      m.vx = 0;
      return true;
    }
  }

  m.x = newX;
  // Clip to level bounds
  m.x = Math.max(halfW, Math.min((grid[0]?.length ?? 100) * TILE - halfW, m.x));
  return false;
}

function resolveVertical(m: MarioState, grid: string[], dt: number): void {
  const rect = marioCollisionRect(m);
  const halfW = rect.w / 2 - 1;
  const leftX = m.x - halfW;
  const rightX = m.x + halfW;
  const midX = m.x;

  m.vy += GRAVITY * dt;
  if (m.vy > MAX_FALL_SPEED) m.vy = MAX_FALL_SPEED;

  const newY = m.y + m.vy * dt;

  if (m.vy > 0) {
    // Falling — scan from old position to new position for the highest solid tile
    const oldFeetY = m.y;
    const newFeetY = newY;
    const oldRow = Math.floor(oldFeetY / TILE);
    const newRow = Math.floor(newFeetY / TILE);

    let landedRow = -1;
    for (let row = oldRow; row <= newRow; row++) {
      const checkY = row * TILE + TILE - 1; // bottom of the tile row
      if (solidAt(grid, leftX, checkY) || solidAt(grid, midX, checkY) || solidAt(grid, rightX, checkY)) {
        landedRow = row;
        break;
      }
    }

    if (landedRow >= 0) {
      m.y = landedRow * TILE;
      m.vy = 0;
      m.onGround = true;

      if (isLavaGap(tileAt(grid, m.x, landedRow * TILE))) {
        m.phase = 'death';
        m.deathTimer = DEATH_BOUNCE_MS;
      }
      return;
    }

    // Check for out of bounds
    if (newY > (grid.length + 2) * TILE) {
      m.phase = 'dead';
      return;
    }
  } else if (m.vy < 0) {
    // Rising — check head
    const headY = newY - rect.h;

    if (solidAt(grid, leftX, headY) || solidAt(grid, rightX, headY)
      || solidAt(grid, midX, headY)) {
      m.y = Math.floor(headY / TILE) * TILE + TILE + rect.h;
      m.vy = 0;

      const bx = Math.floor(m.x / TILE);
      const by = Math.floor(headY / TILE);
      handleBumpBlock(grid, bx, by);
      handleBumpBlock(grid, Math.floor(leftX / TILE), by);
      handleBumpBlock(grid, Math.floor(rightX / TILE), by);
      return;
    }
  }

  m.y = newY;
  m.onGround = false;

  if (m.y > (grid.length + 2) * TILE) {
    m.phase = 'dead';
  }
}

// Returns the item kind that spawned, if any
export type BumpResult = { itemKind: string; tx: number; ty: number } | null;

export const pendingBumps: BumpResult[] = [];

function handleBumpBlock(grid: string[], tx: number, ty: number): void {
  const ch = getTileAt(grid, tx, ty);
  if (!isBumpable(ch)) return;

  switch (ch) {
    case '?': // coin block
      pendingBumps.push({ itemKind: 'coin', tx, ty });
      break;
    case 'Q':
    case 'U': // mushroom
      pendingBumps.push({ itemKind: 'mushroom', tx, ty });
      break;
    case 'f': // fire flower
      pendingBumps.push({ itemKind: 'fire-flower', tx, ty });
      break;
    case 's': // star
      pendingBumps.push({ itemKind: 'star', tx, ty });
      break;
    case '1': // 1-up
      pendingBumps.push({ itemKind: 'one-up', tx, ty });
      break;
  }

  // Mark block as used
  const row = grid[ty]!;
  grid[ty] = row.substring(0, tx) + 'E' + row.substring(tx + 1);
}

export function startDeath(m: MarioState): void {
  if (m.invincibleMs > 0) return;
  if (m.starPowerMs > 0) return;
  m.phase = 'death';
  m.deathTimer = DEATH_BOUNCE_MS;
  m.vy = JUMP_VELOCITY * 0.7;
}

export function takeDamage(m: MarioState): boolean {
  if (m.invincibleMs > 0) return false;
  if (m.starPowerMs > 0) return false;
  if (m.form === 'small') {
    startDeath(m);
    return true;
  }
  // Shrink
  m.form = 'small';
  m.invincibleMs = INVINCIBLE_MS;
  m.phase = 'shrink';
  // position adjusts next frame in tick
  return false; // not dead
}

export function collectMushroom(m: MarioState): void {
  if (m.form === 'small') {
    m.form = 'super';
    m.phase = 'grow';
  }
}

export function collectFireFlower(m: MarioState): void {
  m.form = 'fire';
}

export function collectStar(m: MarioState): void {
  m.starPowerMs = STAR_POWER_MS;
}

export function collectOneUp(_m: MarioState): void {
  // Handled in index.ts (lives++)
}

export interface MarioTickResult {
  hammerCollected?: boolean;
  hammerTileX?: number;
  hammerTileY?: number;
}

export function tickMario(
  m: MarioState,
  dtSec: number,
  input: InputFrame,
  grid: string[],
): MarioTickResult {
  const result: MarioTickResult = {};

  // Timers
  if (m.invincibleMs > 0) m.invincibleMs = Math.max(0, m.invincibleMs - dtSec * 1000);
  if (m.starPowerMs > 0) m.starPowerMs = Math.max(0, m.starPowerMs - dtSec * 1000);
  if (m.fireCooldownMs > 0) m.fireCooldownMs = Math.max(0, m.fireCooldownMs - dtSec * 1000);

  if (m.phase === 'death') {
    m.deathTimer -= dtSec * 1000;
    if (m.deathTimer <= 0) {
      m.phase = 'dead';
      return result;
    }
    // Death bounce animation
    m.vy += GRAVITY * dtSec;
    m.y += m.vy * dtSec;
    if (m.y > (grid.length + 3) * TILE) {
      m.phase = 'dead';
    }
    return result;
  }

  if (m.phase === 'dead') return result;

  if (m.phase === 'grow' || m.phase === 'shrink') {
    // Brief animation pause
    m.animTimer += dtSec * 1000;
    if (m.animTimer >= GROW_SHRINK_MS) {
      m.animTimer = 0;
      m.phase = 'idle';
    }
    // Still apply physics
    m.vy += GRAVITY * dtSec;
    if (m.vy > MAX_FALL_SPEED) m.vy = MAX_FALL_SPEED;
    resolveVertical(m, grid, dtSec);
    return result;
  }

  // ── Horizontal movement ──────────────────────────────────────────
  const isRunning = input.held.has('b');
  const maxSpeed = isRunning ? RUN_SPEED : WALK_SPEED;
  const accel = maxSpeed * 0.07;

  let moveDir = 0;
  if (input.held.has('left') || input.axis.x < -0.3) moveDir = -1;
  else if (input.held.has('right') || input.axis.x > 0.3) moveDir = 1;

  if (moveDir !== 0) {
    if (moveDir === -1) m.dir = 'left';
    else m.dir = 'right';

    const targetVx = moveDir * maxSpeed;
    if (Math.abs(m.vx - targetVx) < accel) {
      m.vx = targetVx;
    } else {
      m.vx += moveDir * accel;
    }

    // Cap speed
    if (Math.abs(m.vx) > maxSpeed) m.vx = moveDir * maxSpeed;
  } else {
    // Friction
    if (Math.abs(m.vx) < 8) {
      m.vx = 0;
    } else {
      m.vx *= 0.85;
    }
  }

  // ── Jumping ──────────────────────────────────────────────────────
  const jumpPressed = input.pressed.has('a');
  const jumpHeld = input.held.has('a');

  if (jumpPressed && m.onGround) {
    const runBonus = isRunning ? JUMP_RUN_BONUS : 0;
    m.vy = JUMP_VELOCITY + runBonus;
    m.onGround = false;
  }

  // Variable jump height: if holding jump, reduce gravity
  if (m.vy < 0 && !jumpHeld) {
    m.vy += JUMP_HOLD_GRAVITY * dtSec * 2;
    if (m.vy > 0) m.vy = 0;
  }

  // ── Resolve physics ──────────────────────────────────────────────
  resolveVertical(m, grid, dtSec);
  resolveHorizontal(m, grid, dtSec);

  // Don't overwrite death states set by physics
  if ((m.phase as string) === 'death' || (m.phase as string) === 'dead') return result;

  // ── Set phase ────────────────────────────────────────────────────
  if (m.onGround) {
    if (Math.abs(m.vx) > SKID_THRESHOLD) {
      if (moveDir !== 0) {
        m.phase = 'walk';
        m.animTimer += dtSec * 1000;
        if (m.animTimer > 120) { m.animTimer = 0; m.animFrame = (m.animFrame + 1) % 4; }
      } else {
        // Moving fast but no input = skidding
        m.phase = 'skid';
      }
    } else if (Math.abs(m.vx) > 2) {
      m.phase = 'walk';
      m.animTimer += dtSec * 1000;
      if (m.animTimer > 150) { m.animTimer = 0; m.animFrame = (m.animFrame + 1) % 4; }
    } else {
      m.phase = 'idle';
      m.animFrame = 0;
    }

    // Crouch (big mario only)
    if (m.form !== 'small' && input.held.has('down') && Math.abs(m.vx) < 5) {
      m.phase = 'crouch';
    }
  } else {
    m.phase = 'jump';
  }

  // ── Fireball ─────────────────────────────────────────────────────
  if (m.form === 'fire' && input.pressed.has('b') && m.fireCooldownMs <= 0) {
    m.fireCooldownMs = 300;
    result.hammerCollected = true; // signal to spawn fireball
  }

  return result;
}
