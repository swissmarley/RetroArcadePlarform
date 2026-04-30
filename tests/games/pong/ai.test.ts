import { describe, it, expect } from 'vitest';
import {
  predictBallY, cpuMaxSpeed, whiffChance,
} from '../../../src/games/pong/ai.js';
import {
  COURT_TOP, COURT_BOTTOM, PADDLE_MAX_VY, BALL_SIZE,
  type Ball,
} from '../../../src/games/pong/entities.js';

const courtH = COURT_BOTTOM - COURT_TOP - BALL_SIZE;

describe('predictBallY', () => {
  it('straight-line prediction with no wall reflections', () => {
    const b: Ball = { x: 100, y: 120, vx: 100, vy: 0, speed: 100 };
    const y = predictBallY(b, 200);
    expect(y).toBeCloseTo(120, 3);
  });

  it('extrapolates linear y when no wall is reached', () => {
    const b: Ball = { x: 100, y: 100, vx: 100, vy: 50, speed: 0 };
    // dx = 100, dy = 50, target y at x=200 = 150 (still within court)
    const y = predictBallY(b, 200);
    expect(y).toBeCloseTo(150, 3);
  });

  it('reflects once off bottom wall', () => {
    // Place ball heading down such that it would land below the court before x=200.
    const b: Ball = { x: 100, y: COURT_BOTTOM - BALL_SIZE - 10, vx: 100, vy: 100, speed: 0 };
    const y = predictBallY(b, 200);
    // Reflection point inside court; result must be within court bounds.
    expect(y).toBeGreaterThanOrEqual(COURT_TOP);
    expect(y + BALL_SIZE).toBeLessThanOrEqual(COURT_BOTTOM);
  });

  it('returns current y when ball has no horizontal motion', () => {
    const b: Ball = { x: 100, y: 90, vx: 0, vy: 100, speed: 100 };
    expect(predictBallY(b, 200)).toBe(90);
  });
});

describe('cpuMaxSpeed', () => {
  it('is below player speed at hit 0', () => {
    expect(cpuMaxSpeed(0)).toBeLessThan(PADDLE_MAX_VY);
    expect(cpuMaxSpeed(0)).toBeCloseTo(0.92 * PADDLE_MAX_VY, 3);
  });

  it('is above player speed by hit 30', () => {
    expect(cpuMaxSpeed(30)).toBeGreaterThan(PADDLE_MAX_VY);
    expect(cpuMaxSpeed(30)).toBeCloseTo(1.05 * PADDLE_MAX_VY, 3);
  });

  it('clamps for hits beyond 30', () => {
    expect(cpuMaxSpeed(1000)).toBeCloseTo(1.05 * PADDLE_MAX_VY, 3);
  });
});

describe('whiffChance', () => {
  it('is ~0.04 at hit 0', () => {
    expect(whiffChance(0)).toBeCloseTo(0.04, 5);
  });

  it('decreases with hits', () => {
    expect(whiffChance(20)).toBeCloseTo(0.02, 5);
  });

  it('is 0 by hit 40 (and beyond)', () => {
    expect(whiffChance(40)).toBe(0);
    expect(whiffChance(100)).toBe(0);
  });
});

// Used to silence unused-import lint when courtH isn't referenced.
void courtH;
