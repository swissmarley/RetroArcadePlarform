import {
  VIEW_W, VIEW_H,
  PLAY_TOP, PLAY_BOTTOM,
  ALIEN_W, ALIEN_H,
  SHIP_W, SHIP_H, SHIP_Y,
  PLAYER_BULLET_W, PLAYER_BULLET_H,
  ALIEN_BULLET_W, ALIEN_BULLET_H,
  alienX, alienY,
  type Alien, type Bullet, type Formation,
} from './entities.js';

const COLOR_BG = '#02000a';
const COLOR_FRAME = '#00f0ff';
const COLOR_SHIP = '#00ff66';
const COLOR_BULLET_PLAYER = '#ffe600';
const COLOR_BULLET_ALIEN = '#ff5f4d';
const COLOR_TEXT = '#ffe600';
const COLOR_HUD = '#00f0ff';

const ROW_COLOR: readonly string[] = [
  '#ff2bd6', // top - magenta
  '#ff6fe0',
  '#a07dff',
  '#7fffff',
  '#50fa7b', // bottom - green
];

export interface Scene {
  formation: Formation;
  aliens: ReadonlyArray<Alien>;
  shipX: number;
  shipVisible: boolean;
  playerBullet: Bullet | null;
  alienBullets: ReadonlyArray<Bullet>;
  score: number;
  lives: number;
  wave: number;
  hitFlashOn: boolean;
  waveClearOn: boolean;
  gameOver: boolean;
}

export function fitToCanvas(ctx: CanvasRenderingContext2D, cw: number, ch: number): void {
  const scale = Math.min(cw / VIEW_W, ch / VIEW_H);
  const ox = (cw - VIEW_W * scale) / 2;
  const oy = (ch - VIEW_H * scale) / 2;
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);
}

function drawAlienSprite(ctx: CanvasRenderingContext2D, x: number, y: number, row: number, frame: number): void {
  const color = ROW_COLOR[Math.min(row, ROW_COLOR.length - 1)] ?? COLOR_HUD;
  ctx.fillStyle = color;
  // body
  ctx.fillRect(x + 2, y + 2, ALIEN_W - 4, ALIEN_H - 4);
  // head dome
  ctx.fillRect(x + 4, y, ALIEN_W - 8, 2);
  // eyes (gap)
  ctx.fillStyle = COLOR_BG;
  ctx.fillRect(x + 4, y + 4, 2, 2);
  ctx.fillRect(x + ALIEN_W - 6, y + 4, 2, 2);
  // legs / antennae alternate per frame
  ctx.fillStyle = color;
  if (frame === 0) {
    ctx.fillRect(x, y + ALIEN_H - 2, 2, 2);
    ctx.fillRect(x + ALIEN_W - 2, y + ALIEN_H - 2, 2, 2);
  } else {
    ctx.fillRect(x + 2, y + ALIEN_H - 2, 2, 2);
    ctx.fillRect(x + ALIEN_W - 4, y + ALIEN_H - 2, 2, 2);
  }
}

function drawShipSprite(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.fillStyle = COLOR_SHIP;
  // base
  ctx.fillRect(x, y + 4, SHIP_W, 4);
  // mid
  ctx.fillRect(x + 3, y + 2, SHIP_W - 6, 2);
  // turret
  ctx.fillRect(x + SHIP_W / 2 - 1, y, 2, 3);
}

export function drawScene(ctx: CanvasRenderingContext2D, s: Scene): void {
  ctx.fillStyle = COLOR_BG;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // play-field frame
  ctx.strokeStyle = COLOR_FRAME;
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, PLAY_TOP - 0.5, VIEW_W - 1, PLAY_BOTTOM - PLAY_TOP + 1);

  // ground line
  ctx.fillStyle = COLOR_SHIP;
  ctx.fillRect(2, PLAY_BOTTOM - 1, VIEW_W - 4, 1);

  // HUD top
  ctx.fillStyle = COLOR_HUD;
  ctx.font = '6px "Press Start 2P", monospace';
  ctx.fillText('SCORE', 6, 10);
  ctx.fillStyle = COLOR_TEXT;
  ctx.fillText(String(s.score).padStart(5, '0'), 38, 10);

  ctx.fillStyle = COLOR_HUD;
  ctx.fillText('WAVE', 130, 10);
  ctx.fillStyle = COLOR_TEXT;
  ctx.fillText(String(s.wave), 158, 10);

  ctx.fillStyle = COLOR_HUD;
  ctx.fillText('LIVES', 230, 10);
  for (let i = 0; i < s.lives; i++) {
    drawShipSprite(ctx, 262 + i * 12, 4);
  }

  // animation frame for aliens — flips with formation x for visible motion
  const frame = (Math.floor(s.formation.x) >> 2) & 1;

  // aliens
  for (const a of s.aliens) {
    if (!a.alive) continue;
    drawAlienSprite(ctx, alienX(s.formation, a), alienY(s.formation, a), a.row, frame);
  }

  // ship
  if (s.shipVisible) drawShipSprite(ctx, s.shipX, SHIP_Y);

  // player bullet
  if (s.playerBullet) {
    ctx.fillStyle = COLOR_BULLET_PLAYER;
    ctx.fillRect(s.playerBullet.x, s.playerBullet.y, PLAYER_BULLET_W, PLAYER_BULLET_H);
  }

  // alien bullets
  ctx.fillStyle = COLOR_BULLET_ALIEN;
  for (const b of s.alienBullets) {
    ctx.fillRect(b.x, b.y, ALIEN_BULLET_W, ALIEN_BULLET_H);
  }

  if (s.hitFlashOn) {
    ctx.fillStyle = 'rgba(255, 95, 77, 0.25)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  if (s.waveClearOn) {
    ctx.fillStyle = 'rgba(0, 240, 255, 0.18)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = COLOR_TEXT;
    ctx.font = '14px "Press Start 2P", monospace';
    ctx.fillText(`WAVE ${s.wave + 1}`, VIEW_W / 2 - 56, VIEW_H / 2);
  }

  if (s.gameOver) {
    ctx.fillStyle = 'rgba(0,0,0,0.65)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#ff2bd6';
    ctx.font = '14px "Press Start 2P", monospace';
    ctx.fillText('GAME OVER', VIEW_W / 2 - 60, VIEW_H / 2);
  }
}
