import { describe, it, expect } from 'vitest';
import {
  ghostChainScore, fruitSpawnAt, FRUIT_DURATION_MS, EXTRA_LIFE_AT,
  shouldGrantExtraLife, DOT_SCORE, PELLET_SCORE,
} from '../../../src/games/pacman/pickups.js';

describe('DOT_SCORE / PELLET_SCORE', () => {
  it('are 10 and 50', () => {
    expect(DOT_SCORE).toBe(10);
    expect(PELLET_SCORE).toBe(50);
  });
});

describe('ghostChainScore', () => {
  it('returns 200, 400, 800, 1600 for chain length 1..4', () => {
    expect(ghostChainScore(1)).toBe(200);
    expect(ghostChainScore(2)).toBe(400);
    expect(ghostChainScore(3)).toBe(800);
    expect(ghostChainScore(4)).toBe(1600);
  });
  it('caps at 1600 for chain > 4', () => {
    expect(ghostChainScore(5)).toBe(1600);
  });
});

describe('fruitSpawnAt', () => {
  it('returns true at exactly 70 and 170 dots eaten', () => {
    expect(fruitSpawnAt(69)).toBe(false);
    expect(fruitSpawnAt(70)).toBe(true);
    expect(fruitSpawnAt(170)).toBe(true);
    expect(fruitSpawnAt(171)).toBe(false);
  });
});

describe('FRUIT_DURATION_MS', () => {
  it('is between 9 and 10 seconds', () => {
    expect(FRUIT_DURATION_MS).toBeGreaterThanOrEqual(9000);
    expect(FRUIT_DURATION_MS).toBeLessThanOrEqual(10000);
  });
});

describe('shouldGrantExtraLife', () => {
  it('triggers when crossing 10000 from below', () => {
    expect(shouldGrantExtraLife(9999, 10000)).toBe(true);
    expect(shouldGrantExtraLife(9990, 10010)).toBe(true);
  });
  it('does not trigger when already above threshold', () => {
    expect(shouldGrantExtraLife(10000, 10100)).toBe(false);
    expect(shouldGrantExtraLife(0, 9999)).toBe(false);
  });
});
