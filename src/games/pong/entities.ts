export const VIEW_W = 320;
export const VIEW_H = 240;

export const COURT_TOP = 8;
export const COURT_BOTTOM = 232;

export const PADDLE_W = 4;
export const PADDLE_H = 28;
export const BALL_SIZE = 4;

export const PADDLE_X_LEFT = 8;
export const PADDLE_X_RIGHT = 308;

export const PADDLE_MAX_VY = 320;       // px/s
export const BALL_BASE_SPEED = 180;     // px/s
export const BALL_SPEED_CAP = 720;      // px/s
export const BALL_SPEED_PER_HIT = 18;
export const PADDLE_SPEEDUP = 1.03;
export const MAX_PADDLE_BOUNCE_DEG = 60;

export const SERVE_COUNTDOWN_MS = 1000;
export const ACE_FLASH_MS = 600;
export const GAMEOVER_HOLD_MS = 1500;

export interface Paddle {
  x: number;
  y: number;
  w: number;
  h: number;
  vy: number;
}

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number;
}

export type Side = 'left' | 'right';

export function makePaddle(x: number): Paddle {
  return { x, y: (VIEW_H - PADDLE_H) / 2, w: PADDLE_W, h: PADDLE_H, vy: 0 };
}

export function makeBall(): Ball {
  return { x: VIEW_W / 2, y: VIEW_H / 2, vx: 0, vy: 0, speed: BALL_BASE_SPEED };
}

export function clampPaddleY(y: number): number {
  const min = COURT_TOP;
  const max = COURT_BOTTOM - PADDLE_H;
  return y < min ? min : y > max ? max : y;
}
