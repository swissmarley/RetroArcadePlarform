import { TILE, type ItemState, type ItemKind } from './entities.js';
import { isSolid, getTileAt } from './level.js';

function solidAt(grid: string[], px: number, py: number): boolean {
  return isSolid(getTileAt(grid, Math.floor(px / TILE), Math.floor(py / TILE)));
}

export function createItem(kind: ItemKind, x: number, y: number): ItemState {
  const sizes: Record<ItemKind, { w: number; h: number }> = {
    'mushroom': { w: 14, h: 14 },
    'fire-flower': { w: 14, h: 14 },
    'star': { w: 12, h: 14 },
    'one-up': { w: 14, h: 14 },
    'coin': { w: 10, h: 12 },
  };
  const size = sizes[kind];

  return {
    kind,
    x,
    y: y - TILE, // spawn above block
    vx: kind === 'coin' ? 0 : 40,
    vy: kind === 'coin' ? -120 : -150,
    w: size.w,
    h: size.h,
    onGround: false,
    animTimer: 0,
    despawnTimer: 8000,
    collected: false,
  };
}

export function tickItem(e: ItemState, dt: number, grid: string[]): void {
  if (e.collected) return;

  e.animTimer += dt * 1000;
  e.despawnTimer -= dt * 1000;
  if (e.despawnTimer <= 0) {
    e.collected = true;
    return;
  }

  // Coins just fly up and disappear
  if (e.kind === 'coin') {
    e.y += e.vy * dt;
    if (e.animTimer > 300) e.collected = true;
    return;
  }

  // Other items have gravity
  e.vy += 650 * dt;
  if (e.vy > 300) e.vy = 300;

  const newY = e.y + e.vy * dt;
  if (e.vy > 0) {
    const checkY = newY;
    if (solidAt(grid, e.x, checkY)) {
      e.y = Math.floor(checkY / TILE) * TILE;
      e.vy = 0;
      e.onGround = true;
    } else {
      e.y = newY;
      e.onGround = false;
    }
  } else {
    e.y = newY;
    e.onGround = false;
  }

  // Horizontal movement with collision
  const newX = e.x + e.vx * dt;
  const halfW = e.w / 2;
  if (e.vx > 0) {
    if (solidAt(grid, newX + halfW, e.y - 2)) {
      e.vx *= -1;
    } else {
      e.x = newX;
    }
  } else if (e.vx < 0) {
    if (solidAt(grid, newX - halfW, e.y - 2)) {
      e.vx *= -1;
    } else {
      e.x = newX;
    }
  }
}

export function itemHitbox(item: ItemState): { x: number; y: number; radius: number } {
  return {
    x: item.x,
    y: item.y - item.h / 2,
    radius: Math.max(item.w, item.h) / 3,
  };
}
