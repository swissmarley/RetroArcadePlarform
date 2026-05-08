import type { AttractHandle } from '../../runtime/GameModule.js';
import { TILE, PLAYFIELD_W, PLAYFIELD_H, FULL_W, FULL_H, HUD_H } from './entities.js';
import { getStage } from './stages.js';
import { drawScene, fitToCanvas } from './render.js';
import type { Scene } from './render.js';
import { ensureSheets } from './sprites.js';

const DURATION_MS = 5000;

export function makeAttract(canvas: HTMLCanvasElement): AttractHandle {
  let elapsed = 0;
  const stage = getStage(1);

  ensureSheets().catch(() => {});

  return {
    tick: (dtMs: number) => { elapsed = (elapsed + dtMs) % DURATION_MS; },
    render: (ctx: CanvasRenderingContext2D) => {
      const t = elapsed / DURATION_MS;
      const animStep = Math.floor(elapsed / 200) % 2;
      const barrelX = 60 + t * 120;
      const barrelY = 5 * TILE + ((t * 4) | 0) * 3; // rough roll down

      const dkPos = stage.dkPos;
      const paulinePos = stage.paulinePos;
      const scene: Scene = {
        stage,
        stageNum: 1,
        marioX: stage.marioSpawn.x,
        marioY: stage.marioSpawn.y,
        marioDir: 'right',
        marioFrame: 0,
        marioPhase: 'idle',
        marioVisible: true,
        dkFrame: t < 0.3 ? 'throw1' : t < 0.6 ? 'throw2' : 'idle1',
        dkX: dkPos.x,
        dkY: dkPos.y,
        barrels: [
          { x: barrelX, y: barrelY, frame: Math.floor(elapsed / 80), kind: 'normal' },
          { x: barrelX - 40, y: barrelY + 16, frame: Math.floor(elapsed / 80) + 1, kind: 'normal' },
        ],
        fireballs: [],
        hammerPickups: [
          { x: 15 * TILE + TILE / 2, y: 13 * TILE + TILE },
          { x: 12 * TILE + TILE / 2, y: 19 * TILE + TILE },
        ],
        hammerActive: false,
        paulineVisible: true,
        paulineFrame: animStep === 0 ? 'normal' : 'help',
        oilFireFrame: animStep,
        score: 0,
        highScore: 0,
        level: 1,
        lives: 3,
        bonusItems: [],
        overlay: 'none',
        overlayBlink: false,
        flashWhite: false,
      };

      ctx.save();
      fitToCanvas(ctx, canvas.width, canvas.height);
      drawScene(ctx, scene);

      // Blinking title
      if (elapsed > 2000) {
        const blink = Math.floor(elapsed / 400) % 2 === 0;
        if (blink) {
          ctx.fillStyle = '#ff0000';
          ctx.font = '10px "Press Start 2P", monospace';
          ctx.textAlign = 'center';
          ctx.fillText('DONKEY KONG', PLAYFIELD_W / 2, HUD_H + PLAYFIELD_H / 2);
          ctx.textAlign = 'start';
        }
      }
      ctx.restore();
    },
    teardown: () => {},
  };
}
