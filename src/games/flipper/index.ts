import type {
  GameModule, GameInstance, GameHost, Services, InputFrame,
} from '../../runtime/GameModule.js';
import { makeAttract } from './attract.js';
import {
  CANVAS_W, BALL_R, PF_W, PF_H,
  BALLS_PER_GAME,
  createInitialState, type GameState,
} from './entities.js';
import { renderScene } from './render.js';
import { resolveBallBall } from './physics.js';
import {
  stepBallsWithFixtures, detectTriggers,
  type FixtureEvent, type TriggerEvent,
} from './simulation.js';
import { tickFlipper, cradleClamp } from './flippers.js';
import {
  plungerCharge, plungerRelease,
  applyNudge, tickTilt,
  processFixtureEvents, processTriggerEvents,
  startBonusCount, tickBonusCount,
  tickSaucer, awardSkillShot,
} from './rules.js';

export interface ResolvedInput {
  left: boolean;
  right: boolean;
  plunger: boolean;
  nudge: 'none' | 'left' | 'right' | 'up';
  start: boolean;
}

function resolveInput(input: InputFrame): ResolvedInput {
  return {
    left: input.held.has('left'),
    right: input.held.has('right'),
    plunger: input.held.has('down'),
    nudge: input.pressed.has('a') ? 'left'
         : input.pressed.has('b') ? 'right'
         : input.pressed.has('up') ? 'up'
         : 'none',
    start: input.pressed.has('start'),
  };
}

export function advanceFrame(s: GameState, dtMs: number, ri: ResolvedInput): {
  fixtureEvents: FixtureEvent[];
  triggerEvents: TriggerEvent[];
} {
  s.tMs += dtMs;
  if (s.phase.kind === 'ready') {
    s.phase.remainingMs -= dtMs;
    if (s.phase.remainingMs <= 0) {
      s.balls = [{
        pos: { x: PF_W - 11, y: PF_H - 60 },
        vel: { x: 0, y: 0 }, radius: BALL_R, alive: true,
      }];
      s.phase = { kind: 'inPlay' };
    }
    return { fixtureEvents: [], triggerEvents: [] };
  }
  if (s.phase.kind === 'bonusCount') {
    tickBonusCount(s, dtMs);
    s.phase.remainingMs -= dtMs;
    if (!s.bonus.countingDown && s.phase.remainingMs <= 0) {
      if (s.ball >= BALLS_PER_GAME) {
        s.phase = { kind: 'gameOver', remainingMs: 2500 };
      } else {
        s.ball++;
        s.bonus = { letters: 0, bankClears: 0, countingDown: false, remaining: 0 };
        s.nudge.tilted = false;
        s.fixtures.rolloverLanes.forEach(l => { l.lit = 'off'; });
        // Re-arm lock orbit progression for the new ball
        s.multiball.orbitsToNextLock = 3;
        s.fixtures.saucer.capturing = false;
        s.phase = { kind: 'ready', remainingMs: 1500 };
      }
    }
    return { fixtureEvents: [], triggerEvents: [] };
  }
  if (s.phase.kind === 'gameOver') {
    s.phase.remainingMs -= dtMs;
    return { fixtureEvents: [], triggerEvents: [] };
  }

  // inPlay
  if (s.nudge.tilted) {
    s.flippers.left.held = false;
    s.flippers.right.held = false;
  } else {
    s.flippers.left.held = ri.left;
    s.flippers.right.held = ri.right;
  }
  tickFlipper(s.flippers.left, dtMs / 1000);
  tickFlipper(s.flippers.right, dtMs / 1000);

  s.plunger.charging = ri.plunger;
  plungerCharge(s, dtMs);
  if (!ri.plunger && s.plunger.charge > 0) {
    const charge = s.plunger.charge;
    const v = plungerRelease(s);
    const sb = s.balls.find(b => b.alive && b.pos.x > PF_W - 30 && b.pos.y > PF_H - 110);
    if (sb) {
      sb.vel.y = -v;
      s.sfxQueue.push('plunger-release');
      if (charge >= 0.85 && charge <= 0.95) awardSkillShot(s);
    }
  }

  if (ri.nudge !== 'none') applyNudge(s, ri.nudge, 100);
  tickTilt(s, dtMs);

  const prevPositions = s.balls.map(b => ({ ...b.pos }));
  const fixtureEvents: FixtureEvent[] = [];
  stepBallsWithFixtures(s.balls, dtMs / 1000, s.fixtures, s.flippers, fixtureEvents);
  for (const b of s.balls) {
    cradleClamp(b, s.flippers.left);
    cradleClamp(b, s.flippers.right);
  }
  for (let i = 0; i < s.balls.length; i++) {
    for (let j = i + 1; j < s.balls.length; j++) {
      resolveBallBall(s.balls[i]!, s.balls[j]!);
    }
  }
  const triggerEvents = detectTriggers(prevPositions, s.fixtures, s.balls);
  tickSaucer(s, dtMs);

  processFixtureEvents(s, fixtureEvents);
  processTriggerEvents(s, triggerEvents);

  drainAndProgress(s);

  return { fixtureEvents, triggerEvents };
}

export function drainAndProgress(s: GameState): void {
  for (const b of s.balls) {
    if (b.alive && b.pos.y > PF_H + 30) {
      b.alive = false;
      s.sfxQueue.push('life-lost');
    }
  }
  s.balls = s.balls.filter(b => b.alive);
  if (s.multiball.active && s.balls.length <= 1) {
    s.multiball.active = false;
    s.multiball.jackpotLit = false;
  }
  if (s.balls.length === 0 && s.phase.kind === 'inPlay') {
    startBonusCount(s);
  }
}

class FlipperInstance implements GameInstance {
  private state: GameState;
  private paused = false;

  constructor(_host: GameHost, private services: Services) {
    const high = services.scores.get()[0]?.score ?? 0;
    this.state = createInitialState(high);
    services.audio.play('start-game');
  }

  tick(dtMs: number, input: InputFrame): void {
    if (this.paused) return;
    const ri = resolveInput(input);
    advanceFrame(this.state, dtMs, ri);
    for (const sfx of this.state.sfxQueue) this.services.audio.play(sfx);
    this.state.sfxQueue.length = 0;
    if (this.state.phase.kind === 'gameOver' && this.state.phase.remainingMs <= 0) {
      this.services.exit('gameover', this.state.score);
    }
  }

  render(ctx: CanvasRenderingContext2D): void {
    renderScene(ctx, this.state);
    if (this.paused) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0, 0, CANVAS_W, 480);
      ctx.fillStyle = '#FFE66D';
      ctx.font = '14px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', CANVAS_W / 2, 240);
      ctx.textAlign = 'start';
    }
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
  attract(canvas) { return makeAttract(canvas); },
};

export default flipper;
