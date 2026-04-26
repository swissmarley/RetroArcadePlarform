export interface Ball {
  x: number; y: number;
  vx: number; vy: number;
  r: number;
}

export interface Paddle {
  x: number; y: number;
  w: number; h: number;
}

export interface Brick {
  x: number; y: number;
  w: number; h: number;
  hp: number;
  points: number;
  color: string;
}

export interface Bounds {
  width: number;
  height: number;
}
