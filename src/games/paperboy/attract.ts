import type { AttractHandle } from '../../runtime/GameModule.js';
import { renderScene } from './render.js';
import { type GameState, type ObstacleType, createPaperboy, CANVAS_W, CANVAS_H } from './entities.js';
import { createStreet } from './street.js';

const DURATION_MS = 6000;

function makeDummyState(): GameState {
  return {
    phase: { kind: 'playing' },
    score: 0,
    highScore: 0,
    lives: 3,
    extraLifeNext: 10_000,
    paperboy: createPaperboy(),
    street: createStreet(),
    housesDelivered: 0,
    housesTotal: 0,
    difficulty: 0,
    unlockedObstacles: new Set<ObstacleType>(['tire']),
    lastSfx: null,
  };
}

export function makeAttract(canvas: HTMLCanvasElement): AttractHandle {
  let elapsed = 0;
  const state = makeDummyState();

  return {
    tick: (dtMs: number) => { elapsed = Math.min(DURATION_MS, elapsed + dtMs); },
    render: (ctx: CanvasRenderingContext2D) => {
      ctx.save();
      const scaleX = canvas.width / CANVAS_W;
      const scaleY = canvas.height / CANVAS_H;
      const scale = Math.min(scaleX, scaleY);
      const ox = (canvas.width - CANVAS_W * scale) / 2;
      const oy = (canvas.height - CANVAS_H * scale) / 2;
      ctx.translate(ox, oy);
      ctx.scale(scale, scale);

      renderScene(ctx, state, 0);

      ctx.resetTransform();

      // Overlay title
      ctx.fillStyle = '#ffe600';
      ctx.font = '24px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('PAPERBOY', canvas.width / 2, 60);
      ctx.textAlign = 'start';

      ctx.restore();
    },
    teardown: () => {},
  };
}
