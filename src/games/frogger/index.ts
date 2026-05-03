import type {
  GameModule, GameInstance, GameHost, Services, InputFrame,
} from '../../runtime/GameModule.js';
import {
  CANVAS_W, CANVAS_H,
  createInitialState,
  SCORE_HOP, OVER_MS,
  type GameState,
} from './entities.js';
import { renderScene } from './render.js';
import { tickGame } from './simulation.js';
import { makeAttract } from './attract.js';

class FroggerInstance implements GameInstance {
  private state: GameState;
  private paused = false;
  private animFrame = 0;
  private animAccum = 0;
  private prevY: number;

  constructor(private host: GameHost, private services: Services) {
    const highScore = this.services.scores.get()[0]?.score ?? 0;
    this.state = createInitialState(highScore);
    this.prevY = this.state.frog.y;
    this.services.audio.play('start-game');
  }

  tick(dtMs: number, _input: InputFrame): void {
    if (this.paused) return;

    if (this.state.sfxQueue) {
      this.services.audio.play(this.state.sfxQueue as any);
      this.state.sfxQueue = null;
    }

    this.animAccum += dtMs;
    if (this.animAccum >= 100) {
      this.animAccum -= 100;
      this.animFrame = (this.animFrame + 1) % 8;
    }

    let dx = 0, dy = 0;
    let wantHop = false;

    if (_input.pressed.has('up') || _input.held.has('up') || _input.axis.y < -0.3) {
      dy = -1; wantHop = true;
    } else if (_input.pressed.has('down') || _input.held.has('down') || _input.axis.y > 0.3) {
      dy = 1; wantHop = true;
    } else if (_input.pressed.has('left') || _input.held.has('left') || _input.axis.x < -0.3) {
      dx = -1; wantHop = true;
    } else if (_input.pressed.has('right') || _input.held.has('right') || _input.axis.x > 0.3) {
      dx = 1; wantHop = true;
    }

    tickGame(this.state, dtMs, { dx, dy, wantHop }, this.animFrame);

    const curY = this.state.frog.y;
    if (curY < this.prevY - 8) {
      this.state.score += SCORE_HOP;
    }
    this.prevY = curY;

    if (this.state.phase.kind === 'gameOver' && this.state.phase.remainingMs <= 0) {
      this.services.exit('gameover', this.state.score);
    }
  }

  render(ctx: CanvasRenderingContext2D): void {
    renderScene(ctx, this.state, this.animFrame);

    if (this.paused) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.fillStyle = '#FFEB3B';
      ctx.font = '14px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', CANVAS_W / 2, CANVAS_H / 2);
      ctx.textAlign = 'start';
    }
  }

  pause(): void { this.paused = true; }
  resume(): void { this.paused = false; }
  teardown(): void {}
}

const frogger: GameModule = {
  meta: {
    id: 'frogger',
    title: 'FROGGER',
    paletteHint: ['#4CAF50', '#1565C0', '#424242', '#FFEB3B'],
  },
  mount(host, services) { return new FroggerInstance(host, services); },
  attract(canvas) { return makeAttract(canvas); },
};

export default frogger;
