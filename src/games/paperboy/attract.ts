import type { AttractHandle } from '../../runtime/GameModule.js';
import { drawPaperboy, drawHouse, drawObstacle, drawSky, drawStreet } from './sprites.js';

const DURATION_MS = 7000;
const PB_Y = 410;

export function makeAttract(canvas: HTMLCanvasElement): AttractHandle {
  let elapsed = 0;

  return {
    tick: (dtMs: number) => {
      elapsed = Math.min(DURATION_MS, elapsed + dtMs);
    },
    render: (ctx: CanvasRenderingContext2D) => {
      ctx.save();

      // Background
      drawSky(ctx);
      drawStreet(ctx);

      // Two demo houses
      const houseLeftX = 30;
      const houseRightX = 530;
      const houseY = 280;
      drawHouse(ctx, houseLeftX, houseY, '#2980b9', true, true);
      drawHouse(ctx, houseRightX, houseY, '#c0392b', false, false);

      // Paperboy moving in a sine wave left to right
      const t = Math.min(1, elapsed / DURATION_MS);
      const px = 100 + 400 * Math.sin(t * Math.PI);
      const steer = Math.cos(t * Math.PI) * 0.5;
      const animFrame = Math.floor(elapsed / 120) % 4;

      drawPaperboy(ctx, px, PB_Y, steer, animFrame);

      // Dog obstacle running across
      if (elapsed > 1500 && elapsed < 5500) {
        const dogX = 80 + ((elapsed - 1500) / 4000) * 480;
        drawObstacle(ctx, dogX, 360, 'dog', elapsed / 150);
      }

      // Title card fade-in
      if (elapsed > 5500) {
        const alpha = Math.min(1, (elapsed - 5500) / 1000);
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#ffe600';
        ctx.font = '20px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('PAPERBOY', canvas.width / 2, canvas.height / 2);
        ctx.globalAlpha = 1;
        ctx.textAlign = 'start';
      }

      ctx.restore();
    },
    teardown: () => {},
  };
}
