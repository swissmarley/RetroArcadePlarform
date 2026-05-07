import type {
  GameModule, GameInstance, GameHost, Services, InputFrame,
} from '../../runtime/GameModule.js';
import { CANVAS_W, CANVAS_H, createInitialState, type GameState } from './entities.js';

class FlipperInstance implements GameInstance {
  private state: GameState;
  private paused = false;

  constructor(_host: GameHost, services: Services) {
    const high = services.scores.get()[0]?.score ?? 0;
    this.state = createInitialState(high);
    services.audio.play('start-game');
  }

  tick(_dtMs: number, _input: InputFrame): void {
    if (this.paused) return;
  }

  render(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = '#FF2A6D';
    ctx.font = '24px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('FLIPPER', CANVAS_W / 2, CANVAS_H / 2);
    ctx.textAlign = 'start';
  }

  pause(): void { this.paused = true; }
  resume(): void { this.paused = false; }
  teardown(): void {}
}

const flipper: GameModule = {
  meta: {
    id: 'flipper',
    title: 'FLIPPER',
    paletteHint: ['#0A0014', '#FF2A6D', '#05D9E8', '#FFE66D'],
  },
  mount(host, services) { return new FlipperInstance(host, services); },
};

export default flipper;
