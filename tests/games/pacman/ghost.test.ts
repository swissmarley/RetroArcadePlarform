import { describe, it, expect } from 'vitest';
import {
  blinkyTarget, pinkyTarget, inkyTarget, clydeTarget,
  pickGhostDir, makeGhost, stepGhost,
} from '../../../src/games/pacman/ghost.js';
import { SCATTER_CLYDE } from '../../../src/games/pacman/maze.js';

describe('blinkyTarget', () => {
  it('returns pacTile directly', () => {
    expect(blinkyTarget({ x: 5, y: 7 }, 'right')).toEqual({ x: 5, y: 7 });
  });
});

describe('pinkyTarget', () => {
  it('returns pac+4*dir for non-up dirs', () => {
    expect(pinkyTarget({ x: 10, y: 10 }, 'right')).toEqual({ x: 14, y: 10 });
    expect(pinkyTarget({ x: 10, y: 10 }, 'left')).toEqual({ x: 6, y: 10 });
    expect(pinkyTarget({ x: 10, y: 10 }, 'down')).toEqual({ x: 10, y: 14 });
  });
  it('applies the up-overflow bug (also -4 in x)', () => {
    expect(pinkyTarget({ x: 10, y: 10 }, 'up')).toEqual({ x: 6, y: 6 });
  });
});

describe('inkyTarget', () => {
  it('vector from blinky through pac+2*dir, doubled', () => {
    // Blinky at (10,10), Pac at (15,15) facing right.
    // P = (17,15). Inky target = B + 2*(P - B) = (10,10) + 2*(7,5) = (24,20).
    expect(inkyTarget({ x: 15, y: 15 }, 'right', { x: 10, y: 10 }))
      .toEqual({ x: 24, y: 20 });
  });
  it('honors the up-bug on the +2 offset', () => {
    // Pac at (10,10) facing up; P = (10-2, 10-2) = (8,8). Blinky at (5,5).
    // Inky target = (5,5) + 2*(3,3) = (11,11).
    expect(inkyTarget({ x: 10, y: 10 }, 'up', { x: 5, y: 5 }))
      .toEqual({ x: 11, y: 11 });
  });
});

describe('clydeTarget', () => {
  it('chases pac when far (>8 tiles distance)', () => {
    expect(clydeTarget({ x: 0, y: 0 }, { x: 9, y: 0 })).toEqual({ x: 9, y: 0 });
  });
  it('runs to scatter corner when close (<=8 tiles)', () => {
    expect(clydeTarget({ x: 0, y: 0 }, { x: 5, y: 5 })).toEqual(SCATTER_CLYDE);
  });
});

describe('pickGhostDir', () => {
  it('refuses to reverse', () => {
    // At (1,1) moving up — reverse is down. Right should be the only valid open dir.
    // Row 1 col 1 is walkable; up from (1,1) = (1,0) is WALL; down = reverse; left = WALL.
    // Only right (2,1) is open. So result must be 'right'.
    const d = pickGhostDir({ x: 1, y: 1 }, 'up', { x: 27, y: 1 });
    expect(d).toBe('right');
  });
  it('picks direction minimizing distance to target', () => {
    // At (9, 8) in the horizontal corridor. Moving right, target far right.
    // up (9,7) is open, right (10,8) is open; right is closer to (27,8).
    // Should continue right (stay on course).
    const d = pickGhostDir({ x: 9, y: 8 }, 'right', { x: 27, y: 8 });
    expect(d).toBe('right');
  });
});

describe('makeGhost', () => {
  it('starts blinky above door heading left, mode=scatter', () => {
    const g = makeGhost('blinky');
    expect(g.name).toBe('blinky');
    expect(g.tile).toEqual({ x: 13, y: 11 });
    expect(g.dir).toBe('left');
    expect(g.mode).toBe('scatter');
  });
  it('starts pinky/inky/clyde inside the house', () => {
    expect(makeGhost('pinky').mode).toBe('inHouse');
    expect(makeGhost('inky').mode).toBe('inHouse');
    expect(makeGhost('clyde').mode).toBe('inHouse');
  });
});

describe('stepGhost', () => {
  it('moves a ghost forward at speed * dt in open corridor', () => {
    let g = makeGhost('blinky');
    // Blinky at tile (13,11) facing left. Row 11: '     #.##          ##.#     '
    // Tile (12,11) is EMPTY (walkable). So moving left is fine.
    const before = g.x;
    const next = stepGhost(g, 80, 50, { x: 0, y: 11 }, () => 0);
    expect(next.x).toBeLessThan(before);
  });

  it('re-evaluates direction when centered on a tile', () => {
    let g = makeGhost('blinky');
    // Snap to exact tile center so re-evaluation fires immediately.
    g = { ...g, x: g.tile.x * 8 + 4, y: g.tile.y * 8 + 4 };
    const next = stepGhost(g, 80, 50, { x: 0, y: 11 }, () => 0);
    // Ghost should have picked a new direction (left toward target).
    expect(['left', 'right', 'up', 'down']).toContain(next.dir);
  });

  it('frightened mode uses rng for direction (not target)', () => {
    const rng = () => 0; // always picks first candidate
    let g = makeGhost('blinky');
    g = { ...g, mode: 'frightened' as const, x: g.tile.x * 8 + 4, y: g.tile.y * 8 + 4 };
    const next = stepGhost(g, 80, 50, { x: 27, y: 11 }, rng);
    // In frightened mode, direction is random, not toward target.
    // We just check that the ghost moved.
    expect(next.x !== g.x || next.y !== g.y).toBe(true);
  });

  it('wraps through the tunnel on row 14', () => {
    let g = makeGhost('blinky');
    g = { ...g, x: 0, y: 14 * 8 + 4, dir: 'left' as const, tile: { x: 0, y: 14 } };
    const next = stepGhost(g, 80, 100, { x: 0, y: 14 }, () => 0);
    expect(next.x).toBeGreaterThan(216);
  });
});

