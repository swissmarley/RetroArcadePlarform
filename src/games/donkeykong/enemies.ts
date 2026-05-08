import {
  TILE, GRID_W, GRID_H, PLAYFIELD_W, PLAYFIELD_H,
  type Dir, type Vec,
  BARREL_ROLL_SPEED, BARREL_SIZE,
  FIRE_SPEED, FIRE_CLIMB_SPEED, FIRE_SIZE,
  dirSign, tileCenter, tileFromPx, oppositeDir,
} from './entities.js';
import {
  type StageGrid, type StageDef,
  isSolid, isLadder, isSolidAtPx, isStandableAtPx, getTileAtPx,
} from './stages.js';

// ─── DK State ──────────────────────────────────────────────────────────────────
export type DKFrame = 'idle1' | 'idle2' | 'throw1' | 'throw2';

export interface DKState {
  x: number;
  y: number;
  frame: DKFrame;
  animTimer: number;
  throwTimer: number;
  throwInterval: number;  // ms between throws (varies by level)
  throwing: boolean;
  throwPhase: number;     // 0=grab, 1=pull back, 2=release
  throwPhaseTimer: number;
}

export function createDK(stage: StageDef, level: number): DKState {
  return {
    x: stage.dkPos.x,
    y: stage.dkPos.y,
    frame: 'idle1',
    animTimer: 0,
    throwTimer: 0,
    throwInterval: dkThrowInterval(level),
    throwing: false,
    throwPhase: 0,
    throwPhaseTimer: 0,
  };
}

function dkThrowInterval(level: number): number {
  // Starts at ~3s, gets faster each level
  return Math.max(1200, 3000 - (level - 1) * 200);
}

export function tickDK(dk: DKState, dt: number): boolean {
  // Returns true when a barrel should be spawned
  let spawnBarrel = false;

  if (dk.throwing) {
    dk.throwPhaseTimer += dt;
    if (dk.throwPhase === 0 && dk.throwPhaseTimer > 200) {
      dk.throwPhase = 1;
      dk.throwPhaseTimer = 0;
      dk.frame = 'throw1';
    } else if (dk.throwPhase === 1 && dk.throwPhaseTimer > 300) {
      dk.throwPhase = 2;
      dk.throwPhaseTimer = 0;
      dk.frame = 'throw2';
      spawnBarrel = true;
    } else if (dk.throwPhase === 2 && dk.throwPhaseTimer > 300) {
      // Return to idle
      dk.throwing = false;
      dk.throwPhase = 0;
      dk.throwPhaseTimer = 0;
      dk.frame = 'idle1';
      dk.throwTimer = 0;
    }
  } else {
    dk.throwTimer += dt;
    // Idle animation
    dk.animTimer += dt;
    if (dk.animTimer > 500) {
      dk.animTimer = 0;
      dk.frame = dk.frame === 'idle1' ? 'idle2' : 'idle1';
    }

    if (dk.throwTimer >= dk.throwInterval) {
      dk.throwing = true;
      dk.throwPhase = 0;
      dk.throwPhaseTimer = 0;
      dk.frame = 'throw1';
    }
  }

  return spawnBarrel;
}

// ─── Barrel ────────────────────────────────────────────────────────────────────
export interface BarrelState {
  x: number;
  y: number;         // center of barrel
  velX: number;      // px/s
  velY: number;
  frame: number;
  kind: 'normal' | 'fire';
  rolling: boolean;   // on a girder rolling
  falling: boolean;   // falling through air
  onLadder: boolean;
  ladderTx: number;
  ladderDir: number;  // -1 = up, 1 = down
  ladderTimer: number; // time spent on ladder
  alive: boolean;
}

export function spawnBarrel(x: number, y: number, kind: 'normal' | 'fire', dir: Dir): BarrelState {
  return {
    x, y,
    velX: dirSign(dir) * BARREL_ROLL_SPEED * 0.5,
    velY: 0,
    frame: 0,
    kind,
    rolling: true,
    falling: false,
    onLadder: false,
    ladderTx: 0,
    ladderDir: 0,
    ladderTimer: 0,
    alive: true,
  };
}

export function tickBarrel(
  b: BarrelState,
  dt: number,
  grid: StageGrid,
  rng: () => number, // 0..1
): void {
  if (!b.alive) return;

  const dtS = dt / 1000;

  // Advance animation
  b.frame = (b.frame + dt * 0.01) | 0;

  if (b.onLadder) {
    tickBarrelOnLadder(b, dt, grid, rng);
    return;
  }

  if (b.falling) {
    tickBarrelFalling(b, dt, grid, rng);
    return;
  }

  if (b.rolling) {
    tickBarrelRolling(b, dt, grid, rng);
  }
}

function tickBarrelRolling(b: BarrelState, dt: number, grid: StageGrid, rng: () => number): void {
  b.x += b.velX * (dt / 1000);

  // Check if barrel reached a gap (no solid ahead at barrel level)
  const aheadTx = tileFromPx(b.x + Math.sign(b.velX) * BARREL_SIZE * 0.6);
  const barrelTy = tileFromPx(b.y);

  // Check if there's solid ahead in the direction of movement
  const aheadSolid = isSolidAtPx(grid, b.x + Math.sign(b.velX) * BARREL_SIZE * 0.6, b.y);

  if (!aheadSolid) {
    // Reached edge of girder — decide: fall or go down ladder
    // Check for ladder at this edge
    const edgeTx = tileFromPx(b.x);
    let foundLadder = false;

    if (b.kind === 'normal') {
      // Check for ladder at this column and below
      for (let ty = barrelTy; ty < barrelTy + 3; ty++) {
        if (isLadder(grid, edgeTx, ty)) {
          // Chance to go down ladder
          if (rng() < 0.55) {
            b.onLadder = true;
            b.ladderTx = edgeTx;
            b.ladderDir = 1; // down
            b.ladderTimer = 0;
            b.velX = 0;
            b.x = tileCenter(edgeTx);
            foundLadder = true;
            break;
          }
        }
      }
    }

    if (!foundLadder) {
      // Fall off edge
      b.falling = true;
      b.rolling = false;
      b.velY = 10; // initial downward velocity
    }
  }

  // Check if barrel is on a ladder and randomly descends
  if (!b.falling && !b.onLadder && b.kind === 'normal') {
    const tx = tileFromPx(b.x);
    const ty = tileFromPx(b.y);
    if (isLadder(grid, tx, ty) && rng() < 0.008) {
      b.onLadder = true;
      b.ladderTx = tx;
      b.ladderDir = 1;
      b.ladderTimer = 0;
      b.velX = 0;
      b.x = tileCenter(tx);
    }
  }

  // Off-screen removal
  if (b.x < -16 || b.x > PLAYFIELD_W + 16 || b.y > PLAYFIELD_H + 32) {
    b.alive = false;
    return;
  }

  // Snap Y to girder top
  b.y = snapToGirderTop(grid, b.x, b.y);
}

function tickBarrelFalling(b: BarrelState, dt: number, grid: StageGrid, rng: () => number): void {
  const dtS = dt / 1000;
  b.velY += 350 * dtS; // gravity
  b.y += b.velY * dtS;

  // Check if landed on a girder
  if (isStandableAtPx(grid, b.x, b.y) || isStandableAtPx(grid, b.x, b.y + 1)) {
    b.y = snapToGirderTop(grid, b.x, b.y);
    b.falling = false;
    b.rolling = true;
    b.velY = 0;
    // Maintain horizontal direction
    if (Math.abs(b.velX) < 5) {
      b.velX = BARREL_ROLL_SPEED * (rng() > 0.5 ? 1 : -1);
    }
  }

  // Fell off bottom
  if (b.y > PLAYFIELD_H + 32) {
    b.alive = false;
  }
}

function tickBarrelOnLadder(b: BarrelState, dt: number, grid: StageGrid, _rng: () => number): void {
  const dtS = dt / 1000;
  b.ladderTimer += dt;
  b.y += b.ladderDir * BARREL_ROLL_SPEED * 0.6 * dtS;

  // Check if reached bottom of ladder
  const ty = tileFromPx(b.y);
  if (b.ladderDir === 1) {
    // Going down — check if we've reached the bottom
    if (!isLadder(grid, b.ladderTx, ty) && isSolidAtPx(grid, b.x, b.y + 4)) {
      // Stepped off ladder onto girder
      b.onLadder = false;
      b.rolling = true;
      b.y = snapToGirderTop(grid, b.x, b.y + 4);
      b.velX = BARREL_ROLL_SPEED * (b.ladderTimer % 2 === 0 ? 1 : -1);
      b.ladderDir = 0;
    }
  }

  if (b.y > PLAYFIELD_H + 32) {
    b.alive = false;
  }
}

function snapToGirderTop(grid: StageGrid, px: number, py: number): number {
  const tx = tileFromPx(px);
  for (let ty = tileFromPx(py); ty < GRID_H; ty++) {
    if (isStandableAtPx(grid, px, ty * TILE)) return ty * TILE;
    if (isSolidAtPx(grid, px, ty * TILE) && !isSolidAtPx(grid, px, (ty - 1) * TILE)) return ty * TILE;
  }
  return py;
}

// ─── Fireball ──────────────────────────────────────────────────────────────────
export interface FireballState {
  x: number;
  y: number;
  velX: number;
  velY: number;
  dir: Dir;
  frame: number;
  onLadder: boolean;
  ladderTx: number;
  alive: boolean;
  spawnTimer: number; // delay before first spawn
}

export function createFireball(x: number, y: number): FireballState {
  return {
    x, y,
    velX: 0,
    velY: 0,
    dir: 'left',
    frame: 0,
    onLadder: false,
    ladderTx: 0,
    alive: true,
    spawnTimer: 0,
  };
}

export function tickFireball(
  f: FireballState,
  dt: number,
  grid: StageGrid,
  marioX: number,
  marioY: number,
  rng: () => number,
): void {
  if (!f.alive) return;

  const dtS = dt / 1000;
  f.frame = (f.frame + dt * 0.008) | 0;

  if (f.onLadder) {
    // Climbing ladder
    f.y += f.velY * dtS;
    const ty = tileFromPx(f.y);

    if (f.velY < 0 && !isLadder(grid, f.ladderTx, ty)) {
      // Reached top
      f.onLadder = false;
      f.y = (ty + 1) * TILE;
      f.velY = 0;
      f.velX = dirSign(f.dir) * FIRE_SPEED;
    } else if (f.velY > 0 && (!isLadder(grid, f.ladderTx, ty) || isSolidAtPx(grid, f.x, f.y + 2))) {
      // Reached bottom
      f.onLadder = false;
      f.y = snapToGirderTop(grid, f.x, f.y);
      f.velY = 0;
      f.velX = dirSign(f.dir) * FIRE_SPEED;
    }
  } else {
    // Moving horizontally on girder
    f.x += f.velX * dtS;

    // Snap to girder
    f.y = snapToGirderTop(grid, f.x, f.y);

    // Check ahead for solid — if blocked, reverse
    const aheadX = f.x + Math.sign(f.velX) * FIRE_SIZE * 0.6;
    if (!isSolidAtPx(grid, aheadX, f.y)) {
      // At edge — reverse direction
      f.dir = oppositeDir(f.dir);
      f.velX = dirSign(f.dir) * FIRE_SPEED;
    }

    // Randomly climb ladders
    const tx = tileFromPx(f.x);
    const ty = tileFromPx(f.y);
    if (isLadder(grid, tx, ty) && rng() < 0.01) {
      // Decide up or down — bias toward Mario
      const goUp = marioY < f.y;
      f.onLadder = true;
      f.ladderTx = tx;
      f.x = tileCenter(tx);
      f.velX = 0;
      f.velY = goUp ? -FIRE_CLIMB_SPEED : FIRE_CLIMB_SPEED;
    }
  }

  // Off screen
  if (f.y > PLAYFIELD_H + 32) {
    f.alive = false;
  }
}

// ─── Oil drum fireball spawning ────────────────────────────────────────────────
export interface OilDrumState {
  x: number;
  y: number;
  spawnTimer: number;
  spawnInterval: number;
  fireFrame: number;
  animTimer: number;
}

export function createOilDrums(grid: StageGrid): OilDrumState[] {
  const drums: OilDrumState[] = [];
  for (let ty = 0; ty < GRID_H; ty++) {
    const row = grid[ty]!;
    for (let tx = 0; tx < GRID_W; tx++) {
      if (row[tx] === 'O') {
        drums.push({
          x: tx * TILE + TILE + 6,
          y: ty * TILE + TILE / 2,
          spawnTimer: 0,
          spawnInterval: 4000 + Math.random() * 2000,
          fireFrame: 0,
          animTimer: 0,
        });
      }
    }
  }
  return drums;
}

export function tickOilDrums(
  drums: OilDrumState[],
  dt: number,
): FireballState[] {
  const spawned: FireballState[] = [];

  for (const d of drums) {
    d.animTimer += dt;
    if (d.animTimer > 200) { d.animTimer = 0; d.fireFrame++; }

    d.spawnTimer += dt;
    if (d.spawnTimer >= d.spawnInterval) {
      d.spawnTimer = 0;
      spawned.push(createFireball(d.x, d.y));
    }
  }

  return spawned;
}

// ─── Hitbox helpers ────────────────────────────────────────────────────────────
export function barrelHitbox(b: BarrelState): { x: number; y: number; radius: number } {
  return { x: b.x, y: b.y, radius: BARREL_SIZE * 0.4 };
}

export function fireballHitbox(f: FireballState): { x: number; y: number; radius: number } {
  return { x: f.x, y: f.y, radius: FIRE_SIZE * 0.4 };
}

// ─── Hammer smash check ────────────────────────────────────────────────────────
export function canSmashBarrel(
  hammerX: number,
  hammerY: number,
  barrel: BarrelState,
): boolean {
  const dx = hammerX - barrel.x;
  const dy = hammerY - barrel.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  return dist < 16; // generous hammer range
}
