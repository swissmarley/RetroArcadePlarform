import {
  TILE, GRID_W, GRID_H, PLAYFIELD_W, PLAYFIELD_H,
  type Dir,
  WALK_SPEED, CLIMB_SPEED, JUMP_VELOCITY, GRAVITY, MAX_FALL_SPEED,
  DEATH_FALL, HAMMER_DURATION,
  MARIO_HW, MARIO_HH,
  LADDER_TOLERANCE,
  dirSign, tileCenter, tileFromPx,
} from './entities.js';
import {
  type StageGrid,
  isSolid, isLadder, isHammer, isSolidAtPx, isLadderAtPx, isStandableAtPx,
  canClimbAt, ladderTopY, ladderBottomY, girderRowAtY,
} from './stages.js';
import type { InputFrame } from '../../runtime/GameModule.js';

export type MarioPhase = 'idle' | 'walk' | 'climb' | 'jump' | 'hammer' | 'death' | 'dead';

export interface MarioState {
  x: number;
  y: number;          // feet Y
  dir: Dir;
  phase: MarioPhase;
  velY: number;       // current vertical velocity
  animFrame: number;
  animTimer: number;
  hammerTimer: number; // ms remaining on hammer, 0 = inactive
  fallStartY: number;  // Y where current fall began (for death-by-fall check)
  wasOnGround: boolean;
  onLadder: boolean;
  ladderTx: number;    // tile column of ladder being climbed
  deathTimer: number;  // ms into death animation
  deathPause: number;  // brief freeze before death anim starts
  // Input buffer (prevents missed ladder inputs)
  inputDir: { x: number; y: number };
}

export function createMario(x: number, y: number): MarioState {
  return {
    x, y,
    dir: 'right',
    phase: 'idle',
    velY: 0,
    animFrame: 0,
    animTimer: 0,
    hammerTimer: 0,
    fallStartY: 0,
    wasOnGround: true,
    onLadder: false,
    ladderTx: 0,
    deathTimer: 0,
    deathPause: 0,
    inputDir: { x: 0, y: 0 },
  };
}

// ─── Tick ──────────────────────────────────────────────────────────────────────
export function tickMario(
  m: MarioState,
  dt: number,
  input: InputFrame,
  grid: StageGrid,
): { hammerCollected: boolean; hammerTileX?: number; hammerTileY?: number } {
  const result: { hammerCollected: boolean; hammerTileX?: number; hammerTileY?: number } = {
    hammerCollected: false,
  };

  // ── Death / dead states ──
  if (m.phase === 'dead') return result;

  if (m.phase === 'death') {
    m.deathPause -= dt;
    if (m.deathPause > 0) return result;
    m.deathTimer += dt;
    m.velY += GRAVITY * (dt / 1000);
    m.y += m.velY * (dt / 1000);
    if (m.y > PLAYFIELD_H + 32) {
      m.phase = 'dead';
    }
    return result;
  }

  // ── Hammer timer ──
  if (m.hammerTimer > 0) {
    m.hammerTimer -= dt;
    if (m.hammerTimer <= 0) {
      m.hammerTimer = 0;
      if (m.phase === 'hammer') m.phase = 'idle';
    }
  }

  // Read input
  const wantLeft  = input.held.has('left')  || input.axis.x < -0.3;
  const wantRight = input.held.has('right') || input.axis.x > 0.3;
  const wantUp    = input.held.has('up')    || input.axis.y < -0.3;
  const wantDown  = input.held.has('down')  || input.axis.y > 0.3;
  const pressedA  = input.pressed.has('a');

  const dtS = dt / 1000;
  const marioCX = m.x;
  const marioCY = m.y - MARIO_HH; // center Y

  // ── Check what we're standing on / near ──
  const feetTx = tileFromPx(m.x);
  const feetTy = tileFromPx(m.y);
  const onGround = isStandableAtPx(grid, m.x, m.y) || isStandableAtPx(grid, m.x, m.y + 1);
  const nearLadder = isLadderAtPx(grid, m.x, m.y) ||
    isLadderAtPx(grid, m.x, m.y - TILE) ||
    isLadderAtPx(grid, m.x, m.y - TILE * 2);

  // Determine which ladder column we're aligned with
  let alignedLadderTx: number | null = null;
  for (let tx = 0; tx < GRID_W; tx++) {
    const lcx = tileCenter(tx);
    if (Math.abs(m.x - lcx) <= LADDER_TOLERANCE) {
      // Check if there's ladder in this column within vertical range
      for (let ty = feetTy - 2; ty <= feetTy + 1; ty++) {
        if (canClimbAt(grid, tx, ty)) {
          alignedLadderTx = tx;
          break;
        }
      }
      if (alignedLadderTx !== null) break;
    }
  }

  const canClimb = alignedLadderTx !== null;

  // ── Climbing logic ──
  if (m.phase === 'climb') {
    // Already climbing
    if (!canClimb) {
      // Moved away from ladder — drop to idle/fall
      m.phase = 'idle';
      m.onLadder = false;
      m.velY = 0;
    } else {
      // Continue climbing
      if (wantUp && alignedLadderTx !== null) {
        m.y -= CLIMB_SPEED * dtS;
        m.animTimer += dt;
        if (m.animTimer > 200) { m.animTimer = 0; m.animFrame++; }
        m.ladderTx = alignedLadderTx;

        // Check if reached top of ladder
        const topY = ladderTopY(grid, alignedLadderTx, tileFromPx(m.y - MARIO_HH));
        if (m.y - MARIO_HH <= topY + 4) {
          // Pull Mario onto the girder above
          m.y = topY - 1;
          m.phase = 'idle';
          m.onLadder = false;
          m.velY = 0;
        }
      } else if (wantDown && alignedLadderTx !== null) {
        m.y += CLIMB_SPEED * dtS;
        m.animTimer += dt;
        if (m.animTimer > 200) { m.animTimer = 0; m.animFrame++; }
        m.ladderTx = alignedLadderTx;

        // Check if reached bottom of ladder — step onto girder
        const botY = ladderBottomY(grid, alignedLadderTx, tileFromPx(m.y));
        if (m.y >= botY - 2) {
          m.y = botY;
          m.phase = 'idle';
          m.onLadder = false;
          m.velY = 0;
        }
      }
      // Check for hammer at ladder
      if (alignedLadderTx !== null) {
        const ty = tileFromPx(m.y);
        if (isHammer(grid, alignedLadderTx, ty)) {
          result.hammerCollected = true;
          result.hammerTileX = alignedLadderTx;
          result.hammerTileY = ty;
        }
      }
      m.wasOnGround = false;
      return result;
    }
  }

  // Start climbing if pressing up/down near ladder
  if (canClimb && alignedLadderTx !== null) {
    if ((wantUp || wantDown) && m.phase !== 'jump') {
      // Can only climb up if there's ladder above and not blocked
      if (wantUp) {
        const ty = tileFromPx(m.y - MARIO_HH);
        if (isLadder(grid, alignedLadderTx, ty) || isLadder(grid, alignedLadderTx, ty - 1)) {
          m.phase = 'climb';
          m.onLadder = true;
          m.ladderTx = alignedLadderTx;
          m.velY = 0;
          m.animFrame = 0;
          m.animTimer = 0;
          // Align to ladder center
          m.x = tileCenter(alignedLadderTx);
          m.y -= CLIMB_SPEED * dtS;
          m.wasOnGround = false;
          return result;
        }
      }
      if (wantDown) {
        const ty = tileFromPx(m.y);
        if (isLadder(grid, alignedLadderTx, ty) || isLadder(grid, alignedLadderTx, ty + 1)) {
          m.phase = 'climb';
          m.onLadder = true;
          m.ladderTx = alignedLadderTx;
          m.velY = 0;
          m.animFrame = 0;
          m.animTimer = 0;
          m.x = tileCenter(alignedLadderTx);
          m.y += CLIMB_SPEED * dtS;
          m.wasOnGround = false;
          return result;
        }
      }
    }
  }

  // ── Jumping ──
  if (m.phase === 'jump') {
    m.velY += GRAVITY * dtS;
    m.y += m.velY * dtS;

    // Track fall distance
    if (m.velY > 0 && m.fallStartY === 0) {
      m.fallStartY = m.y;
    }

    // Horizontal movement during jump
    if (wantLeft && !wantRight) {
      m.x -= WALK_SPEED * dtS;
      m.dir = 'left';
    } else if (wantRight && !wantLeft) {
      m.x += WALK_SPEED * dtS;
      m.dir = 'right';
    }

    // Land on girder
    if (onGround && m.velY >= 0) {
      // Snap to girder top
      const gr = girderRowAtY(grid, m.x, m.y);
      if (gr !== null) {
        m.y = gr * TILE;
        m.velY = 0;
        m.phase = m.hammerTimer > 0 ? 'hammer' : 'idle';
        m.fallStartY = 0;
        m.wasOnGround = true;
        // Check for hammer
        const ftx = tileFromPx(m.x);
        const fty = tileFromPx(m.y);
        if (isHammer(grid, ftx, fty)) {
          result.hammerCollected = true;
          result.hammerTileX = ftx;
          result.hammerTileY = fty;
        }
        return result;
      } else {
        // Fell through (gap in girder) — keep falling
        m.y += m.velY * dtS;
      }
    }

    // Check death by fall
    if (m.fallStartY > 0 && m.y - m.fallStartY > DEATH_FALL) {
      startDeath(m);
      return result;
    }

    // Fell off bottom
    if (m.y > PLAYFIELD_H + 16) {
      startDeath(m);
    }

    m.wasOnGround = false;
    return result;
  }

  // ── Walking ──
  let moved = false;

  if (wantLeft && !wantRight) {
    m.x -= WALK_SPEED * dtS;
    m.dir = 'left';
    moved = true;
  } else if (wantRight && !wantLeft) {
    m.x += WALK_SPEED * dtS;
    m.dir = 'right';
    moved = true;
  }

  // Clamp to playfield
  m.x = Math.max(MARIO_HW, Math.min(PLAYFIELD_W - MARIO_HW, m.x));

  // Walk animation
  if (moved && onGround) {
    m.phase = m.hammerTimer > 0 ? 'hammer' : 'walk';
    m.animTimer += dt;
    if (m.animTimer > 100) { m.animTimer = 0; m.animFrame++; }
  } else if (onGround) {
    if (m.phase !== 'hammer' || m.hammerTimer <= 0) {
      m.phase = 'idle';
      m.animFrame = 0;
    }
  }

  // ── Jump start ──
  if (pressedA && onGround) {
    m.velY = JUMP_VELOCITY;
    m.phase = 'jump';
    m.fallStartY = 0;
    m.wasOnGround = false;
    return result;
  }

  // ── Gravity / fall off ledge ──
  if (!onGround) {
    // Walking off a ledge
    m.phase = 'jump';
    m.velY = 0;
    m.fallStartY = m.y;
    m.wasOnGround = false;
  }

  // ── Check hammer pickup while walking ──
  if (onGround) {
    const ftx = tileFromPx(m.x);
    const fty = tileFromPx(m.y);
    if (isHammer(grid, ftx, fty)) {
      result.hammerCollected = true;
      result.hammerTileX = ftx;
      result.hammerTileY = fty;
    }
  }

  // Align Y to girder top when standing
  if (onGround) {
    const gr = girderRowAtY(grid, m.x, m.y);
    if (gr !== null) {
      m.y = gr * TILE;
    }
    m.wasOnGround = true;
  }

  return result;
}

// ─── Start death sequence ──────────────────────────────────────────────────────
export function startDeath(m: MarioState): void {
  m.phase = 'death';
  m.velY = -120; // small bounce up
  m.deathPause = 300; // brief freeze
  m.deathTimer = 0;
  m.hammerTimer = 0;
}

// ─── Collect hammer ────────────────────────────────────────────────────────────
export function collectHammer(m: MarioState): void {
  m.hammerTimer = HAMMER_DURATION;
  m.phase = 'hammer';
  m.animFrame = 0;
  m.animTimer = 0;
}

// ─── Check collision with a barrel / fireball ──────────────────────────────────
export interface HitCircle {
  x: number;
  y: number;
  radius: number;
}

export function marioHitbox(m: MarioState): HitCircle {
  return {
    x: m.x,
    y: m.y - MARIO_HH,
    radius: MARIO_HW,
  };
}

export function circlesOverlap(a: HitCircle, b: HitCircle): boolean {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  return dist < a.radius + b.radius;
}
