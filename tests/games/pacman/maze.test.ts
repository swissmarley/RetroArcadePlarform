import { describe, it, expect } from 'vitest';
import {
  GRID_W, GRID_H, MAZE_VIEW_W, MAZE_VIEW_H,
  TUNNEL_ROW, SCATTER_BLINKY, SCATTER_PINKY, SCATTER_INKY, SCATTER_CLYDE,
  HOUSE_DOOR_TILE, HOUSE_CENTER, GHOST_HOME, PAC_SPAWN,
  tileAt, isWall, isWalkable, isDoor, isTunnel,
  initialDots, initialPellets,
  TileCode,
} from '../../../src/games/pacman/maze.js';

describe('grid dimensions', () => {
  it('is 28x31, 224x248 view', () => {
    expect(GRID_W).toBe(28);
    expect(GRID_H).toBe(31);
    expect(MAZE_VIEW_W).toBe(224);
    expect(MAZE_VIEW_H).toBe(248);
  });
});

describe('scatter corners', () => {
  it('are the canonical off-map targets', () => {
    expect(SCATTER_BLINKY).toEqual({ x: 25, y: -3 });
    expect(SCATTER_PINKY).toEqual({ x: 2, y: -3 });
    expect(SCATTER_INKY).toEqual({ x: 27, y: 31 });
    expect(SCATTER_CLYDE).toEqual({ x: 0, y: 31 });
  });
});

describe('tunnel row', () => {
  it('is row 14', () => {
    expect(TUNNEL_ROW).toBe(14);
  });
  it('isTunnel marks the side cells of the tunnel row as tunnel', () => {
    expect(isTunnel(0, 14)).toBe(true);
    expect(isTunnel(27, 14)).toBe(true);
    expect(isTunnel(13, 14)).toBe(false);
  });
});

describe('isWall / isWalkable / isDoor', () => {
  it('outer corners are walls', () => {
    expect(isWall(0, 0)).toBe(true);
    expect(isWall(27, 0)).toBe(true);
    expect(isWall(0, 30)).toBe(true);
    expect(isWall(27, 30)).toBe(true);
  });
  it('the cell just inside the top-left corner is walkable', () => {
    expect(isWalkable(1, 1)).toBe(true);
  });
  it('the ghost-house door is a door tile', () => {
    expect(isDoor(HOUSE_DOOR_TILE.x, HOUSE_DOOR_TILE.y)).toBe(true);
    expect(isWall(HOUSE_DOOR_TILE.x, HOUSE_DOOR_TILE.y)).toBe(false);
  });
});

describe('initialDots / initialPellets', () => {
  it('counts the canonical 240 dots and 4 pellets', () => {
    const dots = initialDots();
    const pellets = initialPellets();
    expect(dots.size).toBe(240);
    expect(pellets.size).toBe(4);
    // Canonical pellet positions
    expect(pellets.has('1,3')).toBe(true);
    expect(pellets.has('26,3')).toBe(true);
    expect(pellets.has('1,23')).toBe(true);
    expect(pellets.has('26,23')).toBe(true);
  });
  it('pellet tiles do not overlap dot tiles', () => {
    const dots = initialDots();
    const pellets = initialPellets();
    for (const k of pellets) expect(dots.has(k)).toBe(false);
  });
});

describe('ghost home positions', () => {
  it('exposes the four canonical home tiles inside the house', () => {
    expect(GHOST_HOME.blinky).toEqual({ x: 13, y: 11 });
    expect(GHOST_HOME.pinky).toEqual({ x: 13, y: 14 });
    expect(GHOST_HOME.inky).toEqual({ x: 11, y: 14 });
    expect(GHOST_HOME.clyde).toEqual({ x: 15, y: 14 });
    expect(HOUSE_CENTER).toEqual({ x: 13, y: 14 });
    expect(HOUSE_DOOR_TILE).toEqual({ x: 13, y: 12 });
  });
  it('PAC_SPAWN is at (13,23)', () => {
    expect(PAC_SPAWN).toEqual({ x: 13, y: 23 });
  });
});

describe('tileAt out-of-bounds', () => {
  it('returns wall for any out-of-bounds query', () => {
    expect(tileAt(-1, 5)).toBe<TileCode>('WALL');
    expect(tileAt(28, 5)).toBe<TileCode>('WALL');
    expect(tileAt(5, -1)).toBe<TileCode>('WALL');
    expect(tileAt(5, 31)).toBe<TileCode>('WALL');
  });
});
