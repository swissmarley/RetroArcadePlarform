import { describe, it, expect } from 'vitest';
import {
  reflectBallOnWalls, reflectBallOnPaddle, reflectBallOnBrick,
} from '../../../src/games/breakout/physics.js';
import type { Ball, Paddle, Brick, Bounds } from '../../../src/games/breakout/entities.js';

const bounds: Bounds = { width: 320, height: 240 };

function ball(over: Partial<Ball> = {}): Ball {
  return { x: 100, y: 100, vx: 0, vy: 0, r: 2, ...over };
}

describe('reflectBallOnWalls', () => {
  it('reflects off the left wall', () => {
    const b = ball({ x: 1, vx: -2 });
    reflectBallOnWalls(b, bounds);
    expect(b.x).toBe(b.r);
    expect(b.vx).toBe(2);
  });

  it('reflects off the right wall', () => {
    const b = ball({ x: 319, vx: 2 });
    reflectBallOnWalls(b, bounds);
    expect(b.x).toBe(bounds.width - b.r);
    expect(b.vx).toBe(-2);
  });

  it('reflects off the top wall', () => {
    const b = ball({ y: 0, vy: -2 });
    reflectBallOnWalls(b, bounds);
    expect(b.y).toBe(b.r);
    expect(b.vy).toBe(2);
  });

  it('does not reflect off the bottom (handled as life-lost elsewhere)', () => {
    const b = ball({ y: 240, vy: 2 });
    const before = { ...b };
    reflectBallOnWalls(b, bounds);
    expect(b.vy).toBe(before.vy);
  });
});

describe('reflectBallOnPaddle', () => {
  const paddle: Paddle = { x: 100, y: 220, w: 48, h: 6 };

  it('reflects ball moving down on top of paddle and steers by contact point', () => {
    const b = ball({ x: 124, y: 220, vx: 0, vy: 2 });
    const hit = reflectBallOnPaddle(b, paddle);
    expect(hit).toBe(true);
    expect(b.vy).toBeLessThan(0);
    expect(b.y).toBeLessThanOrEqual(paddle.y - b.r);
  });

  it('contact off-center adds horizontal velocity component', () => {
    const left  = ball({ x: 100, y: 220, vx: 0, vy: 2 });
    const right = ball({ x: 148, y: 220, vx: 0, vy: 2 });
    reflectBallOnPaddle(left, paddle);
    reflectBallOnPaddle(right, paddle);
    expect(left.vx).toBeLessThan(0);
    expect(right.vx).toBeGreaterThan(0);
  });

  it('returns false and does not modify ball when not overlapping', () => {
    const b = ball({ x: 200, y: 100, vy: 2 });
    const before = { ...b };
    expect(reflectBallOnPaddle(b, paddle)).toBe(false);
    expect(b).toEqual(before);
  });

  it('returns false when ball is moving upward (no double-bounce)', () => {
    const b = ball({ x: 124, y: 220, vy: -2 });
    expect(reflectBallOnPaddle(b, paddle)).toBe(false);
  });
});

describe('reflectBallOnBrick', () => {
  const brick: Brick = { x: 100, y: 60, w: 30, h: 10, hp: 1, points: 10, color: '#ff2bd6' };

  it('vertical hit reflects vy', () => {
    const b = ball({ x: 115, y: 70, vy: -2, vx: 0 });
    const hit = reflectBallOnBrick(b, brick);
    expect(hit).toBe(true);
    expect(b.vy).toBe(2);
  });

  it('horizontal hit reflects vx', () => {
    const b = ball({ x: 100, y: 65, vx: -2, vy: 0 });
    const hit = reflectBallOnBrick(b, brick);
    expect(hit).toBe(true);
    expect(b.vx).toBe(2);
  });

  it('returns false when ball does not overlap brick', () => {
    const b = ball({ x: 200, y: 200 });
    expect(reflectBallOnBrick(b, brick)).toBe(false);
  });
});
