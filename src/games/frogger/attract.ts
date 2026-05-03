import type { AttractHandle } from '../../runtime/GameModule.js';
import {
  CANVAS_W, CANVAS_H,
  HOME_BAY_Y, HOME_BAY_H,
  getHomeBayX, getLaneY,
  type Vehicle, type RiverObject, type HomeBay,
} from './entities.js';
import {
  drawFrog, drawVehicle, drawLog, drawTurtle,
  drawCrocodile, drawSnake, drawHomeBay,
  drawTimerBar,
} from './sprites.js';

const DURATION_MS = 8000;

const DEMO_VEHICLES: Vehicle[] = [
  { type: 'sedan',  x: 150, lane: 0, speed: 0.08,  width: 48, color: '#1565C0' },
  { type: 'truck',  x: 500, lane: 1, speed: -0.06, width: 64, color: '#E65100' },
  { type: 'racer',  x: 100, lane: 2, speed: 0.1,   width: 44, color: '#FFD600' },
  { type: 'sedan',  x: 400, lane: 2, speed: 0.1,   width: 48, color: '#C62828' },
  { type: 'dozer',  x: 550, lane: 3, speed: -0.07, width: 46, color: '#FF6F00' },
];

const DEMO_RIVER: RiverObject[] = [
  { type: 'log-long',   x: 100, lane: 0, speed: 0.04,  width: 120, diving: false, diveTimer: 0, diveInterval: 3000, diveDuration: 1500 },
  { type: 'turtle',     x: 500, lane: 1, speed: -0.035, width: 30,  diving: false, diveTimer: 0, diveInterval: 3000, diveDuration: 1500 },
  { type: 'log-short',  x: 550, lane: 2, speed: -0.05, width: 72,  diving: false, diveTimer: 0, diveInterval: 3000, diveDuration: 1500 },
  { type: 'crocodile',  x: 300, lane: 2, speed: -0.05, width: 100, diving: false, diveTimer: 0, diveInterval: 3000, diveDuration: 1500 },
  { type: 'log-long',   x: 200, lane: 3, speed: 0.045, width: 120, diving: false, diveTimer: 0, diveInterval: 3000, diveDuration: 1500 },
  { type: 'turtle',     x: 400, lane: 4, speed: -0.04, width: 30,  diving: false, diveTimer: 0, diveInterval: 3000, diveDuration: 1500 },
];

const DEMO_BAYS: HomeBay[] = [];
for (let i = 0; i < 5; i++) {
  DEMO_BAYS.push({
    x: getHomeBayX(i),
    y: HOME_BAY_Y + HOME_BAY_H / 2,
    state: i < 2 ? 'filled' : 'empty',
    flyTimer: 0,
  });
}

function fitToCanvas(ctx: CanvasRenderingContext2D, cw: number, ch: number): void {
  const scale = Math.min(cw / CANVAS_W, ch / CANVAS_H);
  const dx = Math.floor((cw - CANVAS_W * scale) / 2);
  const dy = Math.floor((ch - CANVAS_H * scale) / 2);
  ctx.translate(dx, dy);
  ctx.scale(scale, scale);
}

export function makeAttract(canvas: HTMLCanvasElement): AttractHandle {
  let elapsed = 0;

  return {
    tick: (dtMs: number) => {
      elapsed = Math.min(DURATION_MS, elapsed + dtMs);
    },
    render: (ctx: CanvasRenderingContext2D) => {
      ctx.save();
      fitToCanvas(ctx, canvas.width, canvas.height);

      const t = Math.min(1, elapsed / DURATION_MS);

      // Sky background
      ctx.fillStyle = '#1a1a2e';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      // Home bay row
      ctx.fillStyle = '#0D1B0D';
      ctx.fillRect(0, HOME_BAY_Y, CANVAS_W, HOME_BAY_H + 32);
      ctx.fillStyle = '#1a5c1a';
      ctx.fillRect(0, 92, CANVAS_W, 32);

      // Water lanes
      for (let l = 0; l < 5; l++) {
        const ly = 92 + l * 32;
        ctx.fillStyle = l % 2 === 0 ? '#0D47A1' : '#1565C0';
        ctx.fillRect(0, ly, CANVAS_W, 32);
      }

      // Middle grass
      ctx.fillStyle = '#1a5c1a';
      ctx.fillRect(0, 252, CANVAS_W, 32);

      // Road
      for (let l = 0; l < 4; l++) {
        const ly = 284 + l * 32;
        ctx.fillStyle = l % 2 === 0 ? '#424242' : '#4E4E4E';
        ctx.fillRect(0, ly, CANVAS_W, 32);
      }

      // Start grass
      ctx.fillStyle = '#1a5c1a';
      ctx.fillRect(0, 412, CANVAS_W, 68);

      // Move demo vehicles
      for (const v of DEMO_VEHICLES) {
        v.x = ((v.x + v.speed * 16 + CANVAS_W + v.width * 2) % (CANVAS_W + v.width * 2)) - v.width;
        const ly = getLaneY(v.lane, true);
        drawVehicle(ctx, v.x, ly, v.type, v.color, v.speed < 0);
      }

      // Move demo river objects
      for (const obj of DEMO_RIVER) {
        obj.x = ((obj.x + obj.speed * 16 + CANVAS_W + obj.width * 2) % (CANVAS_W + obj.width * 2)) - obj.width;
        const ly = getLaneY(obj.lane, false);
        if (obj.type === 'log-short' || obj.type === 'log-long') {
          drawLog(ctx, obj.x, ly, obj.width);
        } else if (obj.type === 'turtle') {
          drawTurtle(ctx, obj.x, ly, false);
        } else if (obj.type === 'crocodile') {
          drawCrocodile(ctx, obj.x, ly, elapsed / 150);
        }
      }

      // Home bays
      for (const bay of DEMO_BAYS) {
        drawHomeBay(ctx, bay.x, bay.y, bay.state, Math.floor(elapsed / 100));
      }

      // Scripted frog path
      const phase1End = 0.35;
      const phase2End = 0.65;
      const phase3End = 0.85;
      const titleStart = 0.72;

      let fx = CANVAS_W / 2;
      let fy = CANVAS_H - 40;

      if (t < phase1End) {
        const roadT = t / phase1End;
        fy = CANVAS_H - 40 - roadT * 200;
        fx = CANVAS_W / 2 + Math.sin(roadT * Math.PI * 3) * 30;
      } else if (t < phase2End) {
        const riverT = (t - phase1End) / (phase2End - phase1End);
        const log = DEMO_RIVER[0]!;
        fx = log.x + Math.sin(riverT * Math.PI * 2) * 15;
        fy = getLaneY(0, false) + (riverT < 0.5 ? 0 : riverT < 0.75 ? -32 : -64);
      } else if (t < phase3End) {
        const homeT = (t - phase2End) / (phase3End - phase2End);
        fx = getHomeBayX(2);
        fy = HOME_BAY_Y + HOME_BAY_H / 2;
        fy += Math.sin(homeT * Math.PI * 4) * 3;
      } else {
        fx = getHomeBayX(2);
        fy = HOME_BAY_Y + HOME_BAY_H / 2;
      }

      drawFrog(ctx, fx, fy, 'up', false);

      // Title card overlay
      if (t > titleStart) {
        const alpha = Math.min(1, (t - titleStart) / 0.15);
        ctx.fillStyle = `rgba(0,0,0,${0.55 * alpha})`;
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#FFEB3B';
        ctx.font = '22px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('FROGGER', CANVAS_W / 2, CANVAS_H / 2);
        ctx.fillStyle = '#4CAF50';
        ctx.font = '9px "Press Start 2P", monospace';
        ctx.fillText('INSERT COIN', CANVAS_W / 2, CANVAS_H / 2 + 28);
        ctx.globalAlpha = 1;
        ctx.textAlign = 'start';
      }

      // HUD
      ctx.fillStyle = '#111';
      ctx.fillRect(0, 0, CANVAS_W, 28);
      ctx.fillStyle = '#fff';
      ctx.font = '9px "Press Start 2P", monospace';
      ctx.fillText('SCORE  024800', 10, 14);
      ctx.fillStyle = '#F44336';
      ctx.font = '10px monospace';
      ctx.fillText('♥♥♥', 360, 14);
      drawTimerBar(ctx, 440, 6, 0.7);

      ctx.restore();
    },
    teardown: () => {},
  };
}
