import { describe, it, expect } from 'vitest';
import {
  reflectOffPaddle,
  PADDLE_H, BALL_SIZE,
  BALL_BASE_SPEED, BALL_SPEED_CAP, PADDLE_SPEEDUP, MAX_PADDLE_BOUNCE_DEG,
  type Ball, type Paddle,
} from '../../../src/games/pong/entities.js';

const DEG = Math.PI / 180;

function ball(over: Partial<Ball> = {}): Ball {
  return { x: 100, y: 100, vx: -200, vy: 0, speed: 200, ...over };
}
function paddle(over: Partial<Paddle> = {}): Paddle {
  return { x: 8, y: 100 - PADDLE_H / 2, w: 4, h: PADDLE_H, vy: 0, ...over };
}

describe('reflectOffPaddle', () => {
  it('horizontal exit when contact at paddle center (t=0)', () => {
    const b = ball({ y: 100 - BALL_SIZE / 2 });          // ball center y = 100
    const p = paddle({ y: 100 - PADDLE_H / 2 });          // paddle center y = 100
    const r = reflectOffPaddle(b, p);
    expect(r.vy).toBeCloseTo(0, 5);
    expect(r.vx).toBeGreaterThan(0); // flipped sign of -200 input
  });

  it('max upward angle at top edge (t = -1)', () => {
    const p = paddle({ y: 100 - PADDLE_H / 2 });          // center 100
    const b = ball({ y: 100 - PADDLE_H / 2 - BALL_SIZE / 2 }); // ball center = paddle top
    const r = reflectOffPaddle(b, p);
    const angle = Math.atan2(r.vy, r.vx);                 // negative = up
    expect(angle).toBeCloseTo(-MAX_PADDLE_BOUNCE_DEG * DEG, 3);
  });

  it('max downward angle at bottom edge (t = +1)', () => {
    const p = paddle({ y: 100 - PADDLE_H / 2 });
    const b = ball({ y: 100 + PADDLE_H / 2 - BALL_SIZE / 2 });
    const r = reflectOffPaddle(b, p);
    const angle = Math.atan2(r.vy, r.vx);
    expect(angle).toBeCloseTo(+MAX_PADDLE_BOUNCE_DEG * DEG, 3);
  });

  it('clamps t past ±1 to the bound', () => {
    const p = paddle({ y: 100 - PADDLE_H / 2 });
    const wayBelow = ball({ y: 100 + PADDLE_H }); // below paddle entirely
    const r = reflectOffPaddle(wayBelow, p);
    const angle = Math.atan2(r.vy, r.vx);
    expect(angle).toBeCloseTo(+MAX_PADDLE_BOUNCE_DEG * DEG, 3);
  });

  it('flips vx sign and applies speedup', () => {
    const b = ball({ vx: -200, speed: 200, y: 100 - BALL_SIZE / 2 });
    const p = paddle({ y: 100 - PADDLE_H / 2 });
    const r = reflectOffPaddle(b, p);
    const newSpeed = Math.hypot(r.vx, r.vy);
    expect(newSpeed).toBeCloseTo(200 * PADDLE_SPEEDUP, 5);
    expect(Math.sign(r.vx)).toBe(+1);
  });

  it('caps speed at BALL_SPEED_CAP', () => {
    const b = ball({ vx: -BALL_SPEED_CAP, vy: 0, speed: BALL_SPEED_CAP, y: 100 - BALL_SIZE / 2 });
    const p = paddle({ y: 100 - PADDLE_H / 2 });
    const r = reflectOffPaddle(b, p);
    expect(Math.hypot(r.vx, r.vy)).toBeCloseTo(BALL_SPEED_CAP, 5);
  });
});
