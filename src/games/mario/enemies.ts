import {
  TILE,
  type EnemyState, type EnemyKind, type EnemyPhase, type Dir,
  ENEMY_SPEED, SHELL_SPEED, JUMP_VELOCITY,
} from './entities.js';
export type { EnemyKind };
import { isSolid, getTileAt } from './level.js';

function solidAt(grid: string[], px: number, py: number): boolean {
  return isSolid(getTileAt(grid, Math.floor(px / TILE), Math.floor(py / TILE)));
}

function dirSign(d: Dir): number {
  return d === 'left' ? -1 : 1;
}

function oppositeDir(d: Dir): Dir {
  return d === 'left' ? 'right' : 'left';
}

export function createEnemy(kind: EnemyKind, x: number, y: number): EnemyState {
  const sizes: Record<EnemyKind, { w: number; h: number }> = {
    'goomba': { w: 14, h: 14 },
    'koopa-green': { w: 14, h: 22 },
    'koopa-red': { w: 14, h: 22 },
    'paratroopa-green': { w: 14, h: 24 },
    'paratroopa-red': { w: 14, h: 24 },
    'piranha': { w: 14, h: 22 },
    'bowser': { w: 28, h: 32 },
    'hammer-bro': { w: 14, h: 22 },
    'bullet-bill': { w: 12, h: 12 },
    'buzzy-beetle': { w: 14, h: 22 },
    'spiny': { w: 14, h: 14 },
    'lakitu': { w: 16, h: 22 },
    'cheep-cheep': { w: 14, h: 10 },
    'blooper': { w: 14, h: 14 },
  };
  const size = sizes[kind]!;

  return {
    kind,
    x,
    y,
    vx: kind === 'bullet-bill' ? dirSign('left') * 60 : 0,
    vy: 0,
    w: size.w,
    h: size.h,
    dir: 'left',
    phase: 'alive',
    animFrame: 0,
    animTimer: 0,
    onGround: false,
    spawnX: x,
    spawnY: y,
    hideTimer: 0,
    visible: kind !== 'piranha',
    hopTimer: 0,
    throwTimer: 0,
    moveTimer: 0,
    fireTimer: 2000,
    bossHealth: 5,
  };
}

export function tickEnemy(
  e: EnemyState,
  dt: number,
  grid: string[],
  marioX: number,
  marioY: number,
): void {
  e.animTimer += dt * 1000;

  switch (e.kind) {
    case 'goomba': tickGoomba(e, dt, grid); break;
    case 'koopa-green': tickKoopa(e, dt, grid, false); break;
    case 'koopa-red': tickKoopa(e, dt, grid, true); break;
    case 'paratroopa-green': tickParatroopa(e, dt, grid); break;
    case 'paratroopa-red': tickParatroopa(e, dt, grid); break;
    case 'piranha': tickPiranha(e, dt, marioX, marioY); break;
    case 'bowser': tickBowser(e, dt, grid); break;
    case 'hammer-bro': tickHammerBro(e, dt, grid); break;
    case 'bullet-bill': tickBulletBill(e, dt); break;
    case 'buzzy-beetle': tickKoopa(e, dt, grid, false); break;
    case 'spiny': tickGoomba(e, dt, grid); break;
    case 'lakitu': tickLakitu(e, dt, grid, marioX); break;
    case 'cheep-cheep': tickCheepCheep(e, dt, marioX, marioY); break;
    case 'blooper': tickBlooper(e, dt, marioX, marioY); break;
  }

  // Animation
  if (e.animTimer > 200) { e.animTimer = 0; e.animFrame = (e.animFrame + 1) % 2; }
}

function applyGravity(e: EnemyState, dt: number, grid: string[]): void {
  if (e.phase === 'shell' || e.phase === 'shell-moving' || e.phase === 'kicked') {
    // Shells also have gravity
    e.vy += 600 * dt;
  }
  e.vy += 700 * dt;
  if (e.vy > 350) e.vy = 350;

  const newY = e.y + e.vy * dt;
  if (e.vy > 0) {
    const feetY = newY;
    if (solidAt(grid, e.x, feetY)) {
      e.y = Math.floor(feetY / TILE) * TILE;
      e.vy = 0;
      e.onGround = true;
      return;
    }
  }
  e.y = newY;
  e.onGround = false;
}

function moveHorizontal(e: EnemyState, dt: number, grid: string[]): void {
  if (e.vx === 0) return;
  const newX = e.x + e.vx * dt;
  const halfW = e.w / 2;

  if (e.vx > 0) {
    const checkX = newX + halfW;
    if (solidAt(grid, checkX, e.y - 2) || solidAt(grid, checkX, e.y - e.h / 2)) {
      e.vx *= -1;
      e.dir = 'left';
      return;
    }
    // Edge detection: if there's no ground ahead, turn around
    if (e.onGround && e.vy === 0) {
      const groundAhead = solidAt(grid, checkX, e.y + 2);
      if (!groundAhead) {
        e.vx *= -1;
        e.dir = 'left';
        return;
      }
    }
  } else if (e.vx < 0) {
    const checkX = newX - halfW;
    if (solidAt(grid, checkX, e.y - 2) || solidAt(grid, checkX, e.y - e.h / 2)) {
      e.vx *= -1;
      e.dir = 'right';
      return;
    }
    if (e.onGround && e.vy === 0) {
      const groundAhead = solidAt(grid, checkX, e.y + 2);
      if (!groundAhead) {
        e.vx *= -1;
        e.dir = 'right';
        return;
      }
    }
  }

  e.x = newX;
}

function tickGoomba(e: EnemyState, dt: number, grid: string[]): void {
  if (e.phase === 'stomped' || e.phase === 'dead') return;
  if (e.vx === 0) e.vx = dirSign(e.dir) * ENEMY_SPEED;
  applyGravity(e, dt, grid);
  moveHorizontal(e, dt, grid);
}

function tickKoopa(e: EnemyState, dt: number, grid: string[], redVariant: boolean): void {
  if (e.phase === 'dead') return;

  if (e.phase === 'shell') {
    // Stationary shell
    applyGravity(e, dt, grid);
    return;
  }

  if (e.phase === 'shell-moving' || e.phase === 'kicked') {
    applyGravity(e, dt, grid);
    moveHorizontal(e, dt, grid);
    // Shell stops eventually
    if (Math.abs(e.vx) < 2) {
      e.vx = 0;
      e.phase = 'shell';
    }
    return;
  }

  if (e.vx === 0) e.vx = dirSign(e.dir) * ENEMY_SPEED;

  if (redVariant) {
    // Red koopa turns around at edges but doesn't fall off
  }

  applyGravity(e, dt, grid);
  moveHorizontal(e, dt, grid);
}

function tickParatroopa(e: EnemyState, dt: number, grid: string[]): void {
  if (e.phase === 'dead' || e.phase === 'shell' || e.phase === 'shell-moving') return;
  if (e.phase === 'stomped') {
    // Becomes regular koopa
    e.kind = e.kind === 'paratroopa-green' ? 'koopa-green' : 'koopa-red';
    e.h = 22;
    e.vx = 0;
    e.phase = 'alive';
    return;
  }

  // Hop pattern
  e.hopTimer += dt * 1000;
  if (e.hopTimer > 1500) {
    e.hopTimer = 0;
    e.vy = JUMP_VELOCITY * 0.5;
  }

  if (e.vx === 0) e.vx = dirSign(e.dir) * ENEMY_SPEED * 1.2;
  applyGravity(e, dt, grid);
  moveHorizontal(e, dt, grid);
}

function tickPiranha(e: EnemyState, dt: number, _marioX: number, _marioY: number): void {
  if (e.phase === 'dead') return;

  e.hideTimer += dt * 1000;
  const cycleDuration = 2000;

  if (e.visible && e.hideTimer > 1200) {
    e.visible = false;
    e.hideTimer = 0;
    e.y = e.spawnY + TILE; // hide in pipe
  } else if (!e.visible && e.hideTimer > 800) {
    e.visible = true;
    e.hideTimer = 0;
    e.y = e.spawnY - TILE; // emerge
  }
}

function tickBowser(e: EnemyState, dt: number, grid: string[]): void {
  if (e.phase === 'dead') return;

  e.fireTimer += dt * 1000;
  // Random movement
  if (Math.random() < 0.01) {
    e.vx = (Math.random() - 0.5) * ENEMY_SPEED * 1.5;
    e.dir = e.vx > 0 ? 'right' : 'left';
  }

  applyGravity(e, dt, grid);
  moveHorizontal(e, dt, grid);
}

function tickHammerBro(e: EnemyState, dt: number, grid: string[]): void {
  if (e.phase === 'dead') return;

  e.throwTimer += dt * 1000;
  if (e.vx === 0) e.vx = dirSign(e.dir) * ENEMY_SPEED * 0.6;

  if (Math.random() < 0.005) {
    e.vx *= -1;
    e.dir = oppositeDir(e.dir);
  }

  applyGravity(e, dt, grid);
  moveHorizontal(e, dt, grid);
}

function tickBulletBill(e: EnemyState, dt: number): void {
  // Just flies in one direction
  e.x += e.vx * dt;
}

function tickLakitu(e: EnemyState, dt: number, grid: string[], marioX: number): void {
  if (e.phase === 'dead') return;

  // Float above Mario
  const targetX = marioX;
  e.moveTimer += dt * 1000;

  if (e.moveTimer > 500) {
    e.moveTimer = 0;
    e.x += (targetX - e.x) * 0.1;
  }

  // Maintain height near top of screen
  e.y = e.spawnY - Math.sin(e.moveTimer * 0.005) * 20;
}

function tickCheepCheep(e: EnemyState, dt: number, _marioX: number, _marioY: number): void {
  if (e.phase === 'dead') return;
  // Bounce up and down in water
  e.y += Math.sin(Date.now() * 0.003) * 0.8;
  if (e.vx === 0) e.vx = dirSign(e.dir) * ENEMY_SPEED;
  e.x += e.vx * dt;
}

function tickBlooper(e: EnemyState, dt: number, marioX: number, marioY: number): void {
  if (e.phase === 'dead') return;
  // Chase Mario slowly through water
  const dx = marioX - e.x;
  const dy = marioY - e.y;
  const dist = Math.sqrt(dx * dx + dy * dy);
  if (dist > 1) {
    e.x += (dx / dist) * ENEMY_SPEED * 0.6 * dt;
    e.y += (dy / dist) * ENEMY_SPEED * 0.4 * dt;
  }
}

export function stompEnemy(e: EnemyState): void {
  switch (e.kind) {
    case 'goomba':
    case 'spiny':
    case 'cheep-cheep':
    case 'blooper':
      e.phase = 'stomped';
      e.vx = 0;
      break;
    case 'koopa-green':
    case 'koopa-red':
    case 'buzzy-beetle':
      if (e.phase === 'shell') {
        // Kick shell
        e.phase = 'shell-moving';
        e.vx = dirSign(e.dir) * SHELL_SPEED;
      } else {
        e.phase = 'shell';
        e.vx = 0;
      }
      break;
    case 'paratroopa-green':
    case 'paratroopa-red':
      e.phase = 'stomped';
      e.vx = 0;
      break;
    case 'piranha':
      e.phase = 'dead';
      break;
    case 'bowser':
      e.bossHealth--;
      if (e.bossHealth <= 0) e.phase = 'dead';
      break;
    case 'hammer-bro':
      e.phase = 'dead';
      break;
    case 'bullet-bill':
      e.phase = 'stomped';
      break;
    case 'lakitu':
      e.phase = 'dead';
      break;
  }
}

export function kickShell(e: EnemyState, kickDir: Dir): void {
  if (e.phase === 'shell') {
    e.phase = 'shell-moving';
    e.vx = dirSign(kickDir) * SHELL_SPEED;
    e.dir = kickDir;
  }
}

export function circlesOverlap(
  a: { x: number; y: number; radius: number },
  b: { x: number; y: number; radius: number },
): boolean {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const r = a.radius + b.radius;
  return dx * dx + dy * dy < r * r;
}

export function enemyHitbox(e: EnemyState): { x: number; y: number; radius: number } {
  return {
    x: e.x,
    y: e.y - e.h / 2,
    radius: Math.max(e.w, e.h) / 2 - 2,
  };
}
