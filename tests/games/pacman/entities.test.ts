import { describe, it, expect } from 'vitest';
import {
  TILE,
  type Dir, dirVec, oppositeDir, isOpposite,
  tileFromPx, pxFromTile, tileCenterPx,
  distSq, manhattan, DIR_TIE_ORDER,
} from '../../../src/games/pacman/entities.js';

describe('TILE', () => {
  it('is 8 view units', () => {
    expect(TILE).toBe(8);
  });
});

describe('dirVec', () => {
  it('returns unit vectors for cardinal dirs', () => {
    expect(dirVec('up')).toEqual({ x: 0, y: -1 });
    expect(dirVec('down')).toEqual({ x: 0, y: 1 });
    expect(dirVec('left')).toEqual({ x: -1, y: 0 });
    expect(dirVec('right')).toEqual({ x: 1, y: 0 });
  });
});

describe('oppositeDir / isOpposite', () => {
  it('maps and detects opposites', () => {
    expect(oppositeDir('up')).toBe('down');
    expect(oppositeDir('left')).toBe('right');
    expect(isOpposite('up', 'down')).toBe(true);
    expect(isOpposite('up', 'left')).toBe(false);
  });
});

describe('tileFromPx / pxFromTile / tileCenterPx', () => {
  it('round-trips tile to px', () => {
    expect(pxFromTile(3)).toBe(24);
    expect(tileFromPx(24)).toBe(3);
    expect(tileFromPx(31)).toBe(3);
  });
  it('returns center px for a tile', () => {
    expect(tileCenterPx(3)).toBe(28); // 3*8 + 4
  });
});

describe('distSq / manhattan', () => {
  it('distSq is squared Euclidean', () => {
    expect(distSq({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(25);
  });
  it('manhattan sums abs deltas', () => {
    expect(manhattan({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(7);
  });
});

describe('DIR_TIE_ORDER', () => {
  it('is up, left, down, right (canonical ghost tie-break order)', () => {
    expect(DIR_TIE_ORDER).toEqual(['up', 'left', 'down', 'right']);
  });
});
