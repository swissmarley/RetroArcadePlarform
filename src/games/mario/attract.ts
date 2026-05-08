import { type AttractHandle } from '../../runtime/GameModule.js';
import { PLAYFIELD_W, PLAYFIELD_H } from './entities.js';
import { ensureSheets, getSheets } from './sprites.js';

export function makeAttract(canvas: HTMLCanvasElement): AttractHandle {
  const ctx = canvas.getContext('2d')!;
  let frame = 0;
  let rafId = 0;
  let animTimer = 0;
  let destroyed = false;

  ensureSheets().catch(() => {});

  function drawBg(): void {
    // Overworld sky background
    const sky = ctx.createLinearGradient(0, 0, 0, PLAYFIELD_H * 0.6);
    sky.addColorStop(0, '#5c94fc');
    sky.addColorStop(1, '#a4d4fc');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, PLAYFIELD_W, PLAYFIELD_H);

    // Ground
    ctx.fillStyle = '#c84c0c';
    ctx.fillRect(0, PLAYFIELD_H * 0.72, PLAYFIELD_W, PLAYFIELD_H * 0.28);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, PLAYFIELD_H * 0.72, PLAYFIELD_W, 1);

    // Ground detail
    ctx.fillStyle = '#a04000';
    for (let x = 0; x < PLAYFIELD_W; x += 48) {
      ctx.fillRect(x, PLAYFIELD_H * 0.73, 24, 2);
    }

    // Clouds
    ctx.fillStyle = '#fff';
    drawCloud(ctx, 30, 30, 1);
    drawCloud(ctx, 150, 50, 0.6);
    drawCloud(ctx, 250, 25, 0.8);

    // Hills
    ctx.fillStyle = '#6dba4a';
    drawHill(ctx, 100, PLAYFIELD_H * 0.66, 80, 35);
    drawHill(ctx, 280, PLAYFIELD_H * 0.68, 60, 25);

    // Bush
    ctx.fillStyle = '#48a030';
    drawBush(ctx, 180, PLAYFIELD_H * 0.69, 40, 14);
  }

  function tick(dtMs: number): void {
    if (destroyed) return;
    animTimer += dtMs;
    frame = Math.floor(animTimer / 150) % 4;
  }

  function render(): void {
    if (destroyed) return;
    const w = canvas.width;
    const h = canvas.height;
    ctx.save();
    ctx.clearRect(0, 0, w, h);

    const scale = Math.min(w / PLAYFIELD_W, h / PLAYFIELD_H);
    ctx.translate((w - PLAYFIELD_W * scale) / 2, (h - PLAYFIELD_H * scale) / 2);
    ctx.scale(scale, scale);
    ctx.imageSmoothingEnabled = false;

    drawBg();

    // Logo
    const sheets = getSheets();
    if (sheets?.logo) {
      ctx.drawImage(sheets.logo, PLAYFIELD_W / 2 - 60, 20, 120, 60);
    } else {
      ctx.fillStyle = '#d82800';
      ctx.font = '18px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('SUPER', PLAYFIELD_W / 2, 40);
      ctx.fillText('MARIO', PLAYFIELD_W / 2, 60);
    }

    // Mario running animation
    const marioX = 80 + Math.sin(animTimer * 0.002) * 40;
    const marioY = PLAYFIELD_H * 0.72;
    if (sheets?.marioWalk) {
      ctx.save();
      if (Math.cos(animTimer * 0.002) < 0) {
        ctx.translate(marioX + 7, marioY - 16);
        ctx.scale(-1, 1);
        ctx.drawImage(sheets.marioWalk, -7, 0, 14, 16);
      } else {
        ctx.drawImage(sheets.marioWalk, marioX - 7, marioY - 16, 14, 16);
      }
      ctx.restore();
    }

    // Goomba walking
    const goombaX = 180 + Math.sin(animTimer * 0.0015 + 1) * 50;
    if (sheets?.goomba) {
      ctx.drawImage(sheets.goomba, goombaX - 7, marioY - 14, 14, 14);
    }

    // Koopa walking
    const koopaX = 260 + Math.sin(animTimer * 0.001 + 2) * 40;
    if (sheets?.koopaGreen) {
      ctx.drawImage(sheets.koopaGreen, koopaX - 7, marioY - 22, 14, 22);
    }

    // Press start text (blinking)
    if (Math.floor(animTimer / 600) % 2 === 0) {
      ctx.fillStyle = '#fff';
      ctx.font = '8px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('PRESS START', PLAYFIELD_W / 2, PLAYFIELD_H * 0.75);
    }

    // Copyright
    ctx.fillStyle = '#ffffff';
    ctx.font = '6px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('(C) 1985 NINTENDO', PLAYFIELD_W / 2, PLAYFIELD_H * 0.82);
    ctx.textAlign = 'start';

    ctx.restore();
  }

  // Animate loop
  let lastTime = performance.now();
  function loop(now: number) {
    if (destroyed) return;
    const dt = now - lastTime;
    lastTime = now;
    tick(dt);
    render();
    rafId = requestAnimationFrame(loop);
  }
  rafId = requestAnimationFrame(loop);

  return {
    tick,
    render,
    teardown() {
      destroyed = true;
      cancelAnimationFrame(rafId);
    },
  };
}

function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.fillRect(0, 0, 32, 8);
  ctx.fillRect(10, -6, 16, 14);
  ctx.fillRect(24, 0, 16, 6);
  ctx.restore();
}

function drawHill(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y);
  ctx.quadraticCurveTo(x, y - h, x + w / 2, y);
  ctx.fill();
}

function drawBush(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  ctx.fillRect(x - w / 2, y - h, w, h);
  ctx.fillRect(x - w / 3, y - h - 4, w * 0.6, 6);
}
