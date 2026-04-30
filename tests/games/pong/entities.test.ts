import { describe, it, expect } from 'vitest';
import {
  reflectOffPaddle,
  advanceBall,
  PADDLE_H, BALL_SIZE,
  BALL_BASE_SPEED, BALL_SPEED_CAP, PADDLE_SPEEDUP, MAX_PADDLE_BOUNCE_DEG,
  COURT_TOP, COURT_BOTTOM, PADDLE_W, PADDLE_X_LEFT, PADDLE_X_RIGHT,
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

describe('advanceBall', () => {
  it('moves ball linearly when no walls or paddles in path', () => {
    const b: Ball = { x: 160, y: 120, vx: 60, vy: 0, speed: 60 };
    const r = advanceBall(b, [], 1.0); // 1 second
    expect(r.ball.x).toBeCloseTo(220, 3);
    expect(r.ball.y).toBeCloseTo(120, 3);
    expect(r.events).toEqual([]);
  });

  it('reflects off top wall and emits wall-bounce event', () => {
    const b: Ball = { x: 100, y: COURT_TOP + 1, vx: 0, vy: -60, speed: 60 };
    const r = advanceBall(b, [], 1.0);
    expect(r.ball.vy).toBeGreaterThan(0);
    expect(r.ball.y).toBeGreaterThanOrEqual(COURT_TOP);
    expect(r.events.some((e) => e.kind === 'wall-bounce')).toBe(true);
  });

  it('reflects off bottom wall', () => {
    const b: Ball = { x: 100, y: COURT_BOTTOM - BALL_SIZE - 1, vx: 0, vy: 60, speed: 60 };
    const r = advanceBall(b, [], 1.0);
    expect(r.ball.vy).toBeLessThan(0);
    expect(r.events.some((e) => e.kind === 'wall-bounce')).toBe(true);
  });

  it('detects fast paddle collision without tunneling', () => {
    // Ball at x=300 moving right at 600 px/s for 1/60s = 10px traversal.
    // CPU paddle face at x=308. Should still register a hit.
    const b: Ball = { x: 300, y: 120 - BALL_SIZE / 2, vx: 600, vy: 0, speed: 600 };
    const cpuPaddle: Paddle = { x: PADDLE_X_RIGHT, y: 120 - PADDLE_H / 2, w: PADDLE_W, h: PADDLE_H, vy: 0 };
    const r = advanceBall(b, [{ side: 'right', paddle: cpuPaddle }], 1 / 60);
    expect(r.events.some((e) => e.kind === 'paddle-hit' && e.side === 'right')).toBe(true);
    // post-hit ball must be moving leftward and snapped to paddle face
    expect(r.ball.vx).toBeLessThan(0);
    expect(r.ball.x + BALL_SIZE).toBeLessThanOrEqual(PADDLE_X_RIGHT + 0.001);
  });

  it('emits paddle-hit for left paddle when ball reaches left face from the right', () => {
    const b: Ball = { x: PADDLE_X_LEFT + PADDLE_W + 2, y: 120 - BALL_SIZE / 2, vx: -600, vy: 0, speed: 600 };
    const leftPaddle: Paddle = { x: PADDLE_X_LEFT, y: 120 - PADDLE_H / 2, w: PADDLE_W, h: PADDLE_H, vy: 0 };
    const r = advanceBall(b, [{ side: 'left', paddle: leftPaddle }], 1 / 60);
    expect(r.events.some((e) => e.kind === 'paddle-hit' && e.side === 'left')).toBe(true);
    expect(r.ball.vx).toBeGreaterThan(0);
  });

  it('does not register paddle hit when paddle is out of vertical reach', () => {
    const b: Ball = { x: 300, y: 50, vx: 600, vy: 0, speed: 600 };
    const cpuPaddle: Paddle = { x: PADDLE_X_RIGHT, y: 200, w: PADDLE_W, h: PADDLE_H, vy: 0 };
    const r = advanceBall(b, [{ side: 'right', paddle: cpuPaddle }], 1 / 60);
    expect(r.events.some((e) => e.kind === 'paddle-hit')).toBe(false);
  });
});
