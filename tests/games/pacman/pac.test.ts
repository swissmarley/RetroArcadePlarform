// tests/games/pacman/pac.test.ts
import { describe, it, expect } from 'vitest';
import {
  makePac, stepPac, type PacState,
} from '../../../src/games/pacman/pac.js';

describe('makePac', () => {
  it('starts at the spawn tile center, facing left, stopped', () => {
    const p = makePac();
    expect(p.x).toBe(13 * 8 + 4);
    expect(p.y).toBe(23 * 8 + 4);
    expect(p.dir).toBe('left');
    expect(p.wantDir).toBe('left');
    expect(p.moving).toBe(false);
  });
});

describe('stepPac', () => {
  it('moves along corridor at speed * dt', () => {
    let p = makePac();
    p = { ...p, dir: 'left' as const, wantDir: 'left' as const };
    const next = stepPac(p, 80, 100); // 80 px/s * 0.1s = 8px
    expect(next.x).toBeCloseTo(p.x - 8, 5);
    expect(next.y).toBe(p.y);
    expect(next.moving).toBe(true);
  });

  it('does not move into a wall — snaps to tile center on blocked axis', () => {
    // Row 5: '#............##............#' — col 0 is WALL.
    // Place pac at x=10 (inside tile 1, not at center) facing left.
    // Probe for canEnter: tileFromPx(10 - 4) = tileFromPx(6) = 0 → WALL at col 0, row 5.
    const p: PacState = {
      x: 10, y: 5 * 8 + 4, // inside tile 1 col, tile (1,5) row — probe hits col 0 WALL
      dir: 'left' as const, wantDir: 'left' as const, moving: true,
    };
    // Tile to the left is col 0 row 5 = WALL.
    const next = stepPac(p, 80, 100);
    expect(next.moving).toBe(false);
    // x should snap to tile 1 center.
    expect(next.x).toBe(1 * 8 + 4);
  });

  it('U-turn applies immediately', () => {
    // Row 5 open corridor. Tile (3,5) has walkable tiles both left (col 2) and right (col 4).
    // Row 5: '#............##............#' — cols 1-12 are all dots (walkable).
    const p: PacState = {
      x: 3 * 8 + 4, y: 5 * 8 + 4,
      dir: 'left' as const, wantDir: 'right' as const, moving: true,
    };
    const next = stepPac(p, 80, 50);
    expect(next.dir).toBe('right');
    expect(next.x).toBeGreaterThan(p.x); // moved right
  });

  it('perpendicular cornering — turns at an intersection', () => {
    // Pac moving right along row 5, requests 'up'. Row 5 is a horizontal corridor.
    // At column 13, row 5 we need to check if up is walkable: tile (13,4) on row 4.
    // Row 4: '#.####.#####.##.#####.####.#' — col 13 is '#' (wall).
    // Try column 6, row 5 going right, request 'up': tile (6,4) on row 4 = '.' (walkable).
    const p: PacState = {
      x: 6 * 8 + 4, y: 5 * 8 + 4, // tile (6,5) center — already at tile center
      dir: 'right' as const, wantDir: 'up' as const, moving: true,
    };
    const next = stepPac(p, 80, 100);
    expect(next.dir).toBe('up');
    expect(next.y).toBeLessThan(p.y); // moved up
  });

  it('wraps through the tunnel row', () => {
    const p: PacState = {
      x: 0, y: 14 * 8 + 4,
      dir: 'left' as const, wantDir: 'left' as const, moving: true,
    };
    const next = stepPac(p, 80, 100);
    expect(next.x).toBeGreaterThan(216);
  });

  it('speed=0 leaves position unchanged and moving=false', () => {
    const p = makePac();
    const next = stepPac(p, 0, 50);
    expect(next.x).toBe(p.x);
    expect(next.y).toBe(p.y);
    expect(next.moving).toBe(false);
  });
});
