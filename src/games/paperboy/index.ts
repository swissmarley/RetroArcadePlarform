import type {
  GameModule, GameInstance, GameHost, Services, InputFrame,
} from '../../runtime/GameModule.js';
import {
  type GameState, type ObstacleType,
  createPaperboy,
  READY_MS, DEATH_MS, OVER_MS,
  MAX_PAPERS,
  EXTRA_LIFE_SCORE,
  BASE_SCROLL_SPEED, MAX_SCROLL_SPEED, SPEED_RAMP_SCORE,
  OBSTACLE_DEFS,
  CANVAS_W, CANVAS_H,
  STREET_LEFT, STREET_RIGHT,
  PB_SCREEN_Y,
  worldYToScreen,
} from './entities.js';
import { renderScene } from './render.js';
import { createStreet, tickStreet, throwPaper, checkPaperLandings } from './street.js';
import { makeAttract } from './attract.js';

// ─── Instance ──────────────────────────────────────────────────────────────

class PaperboyInstance implements GameInstance {
  private state: GameState;
  private paused = false;
  private animAccum = 0;
  private animFrame = 0;
  private sfxQueue: string | null = null;
  private elapsedMs = 0;

  constructor(private host: GameHost, private services: Services) {
    const highScore = this.services.scores.get()[0]?.score ?? 0;

    this.state = {
      phase: { kind: 'ready', remainingMs: READY_MS },
      score: 0,
      highScore,
      lives: 3,
      extraLifeNext: EXTRA_LIFE_SCORE,
      paperboy: createPaperboy(),
      street: createStreet(),
      housesDelivered: 0,
      housesTotal: 0,
      difficulty: 0,
      unlockedObstacles: new Set<ObstacleType>(['tire', 'dog']),
      lastSfx: null,
    };

    this.services.audio.play('start-game');
  }

  // ─── Tick ────────────────────────────────────────────────────────────────

  tick(dtMs: number, input: InputFrame): void {
    if (this.paused) return;
    if (this.sfxQueue) {
      this.services.audio.play(this.sfxQueue as any);
      this.sfxQueue = null;
    }

    this.elapsedMs += dtMs;

    // Difficulty = max of score-based and time-based ramps
    const scoreDifficulty = Math.min(1, this.state.score / SPEED_RAMP_SCORE);
    const timeDifficulty = Math.min(1, this.elapsedMs / 180000); // 3 min to max
    this.state.difficulty = Math.max(scoreDifficulty, timeDifficulty);

    // Obstacle unlocking
    for (const def of Object.values(OBSTACLE_DEFS)) {
      if (this.state.score >= def.unlockScore) {
        this.state.unlockedObstacles.add(def.type);
      }
    }

    this.animAccum += dtMs;
    if (this.animAccum >= 120) {
      this.animAccum -= 120;
      this.animFrame = (this.animFrame + 1) % 4;
    }

    switch (this.state.phase.kind) {
      case 'ready':
        this.tickReady(dtMs);
        break;
      case 'playing':
        this.tickPlaying(dtMs, input);
        break;
      case 'dying':
        this.tickDying(dtMs);
        break;
      case 'over':
        this.tickOver(dtMs);
        break;
    }
  }

  private tickReady(dtMs: number): void {
    const t = this.state.phase as { kind: 'ready'; remainingMs: number };
    const rem = t.remainingMs - dtMs;
    this.state.phase = rem <= 0
      ? { kind: 'playing' }
      : { kind: 'ready', remainingMs: rem };
  }

  private tickPlaying(dtMs: number, input: InputFrame): void {
    const pb = this.state.paperboy;

    // ── Steering (left/right) ───────────────────────────────────────
    if (input.held.has('left') || input.axis.x < -0.3) {
      pb.steer = Math.max(-1, pb.steer - 0.06);
    } else if (input.held.has('right') || input.axis.x > 0.3) {
      pb.steer = Math.min(1, pb.steer + 0.06);
    } else {
      pb.steer *= 0.9;
    }

    pb.x += pb.steer * 0.15 * dtMs;
    pb.x = Math.max(STREET_LEFT + 10, Math.min(STREET_RIGHT - 10, pb.x));

    // ── Vertical dodging (up/down) ──────────────────────────────────
    const vyMin = PB_SCREEN_Y - 80;
    const vyMax = PB_SCREEN_Y + 40;
    if (input.held.has('up') || input.axis.y < -0.3) {
      pb.y = Math.max(vyMin, pb.y - 0.18 * dtMs);
    } else if (input.held.has('down') || input.axis.y > 0.3) {
      pb.y = Math.min(vyMax, pb.y + 0.18 * dtMs);
    } else {
      // Drift back to default position
      if (pb.y < PB_SCREEN_Y) pb.y = Math.min(PB_SCREEN_Y, pb.y + 0.08 * dtMs);
      else if (pb.y > PB_SCREEN_Y) pb.y = Math.max(PB_SCREEN_Y, pb.y - 0.08 * dtMs);
    }

    // ── Auto speed: ramps with difficulty ────────────────────────────
    pb.speed = 0.8 + this.state.difficulty * 0.4;

    // ── Throw papers (A = left, B = right) ──────────────────────────
    if (input.pressed.has('a') && pb.papers > 0) {
      const ok = throwPaper(this.state.street, 'left', pb.x);
      if (ok) {
        pb.papers--;
        this.sfxQueue = 'paper-throw';
      }
    }
    if (input.pressed.has('b') && pb.papers > 0) {
      const ok = throwPaper(this.state.street, 'right', pb.x);
      if (ok) {
        pb.papers--;
        this.sfxQueue = 'paper-throw';
      }
    }

    // Auto-refill papers when bundle exhausted
    if (pb.papers <= 0 && this.state.street.papers.length === 0) {
      pb.papers = MAX_PAPERS;
    }

    // ── Scroll speed calculation ────────────────────────────────────
    const speedFactor = BASE_SCROLL_SPEED
      + (MAX_SCROLL_SPEED - BASE_SCROLL_SPEED) * this.state.difficulty;
    const scrollSpeed = speedFactor * pb.speed; // px per ms

    // ── Tick the street ─────────────────────────────────────────────
    tickStreet(
      this.state.street,
      scrollSpeed,
      dtMs,
      this.state.difficulty,
      this.state.unlockedObstacles,
    );

    // ── Check paper landings ────────────────────────────────────────
    const result = checkPaperLandings(
      this.state.street,
      this.state.score,
    );
    if (result.score !== this.state.score) {
      this.state.score = result.score;
      if (result.sfx) this.sfxQueue = result.sfx;
    }
    if (result.subscriberDeliveries > 0) {
      // Cumulative count — deliveries persist after houses scroll off-screen.
      this.state.housesDelivered += result.subscriberDeliveries;
      this.services.vibrate?.([30]);
    }

    // ── Collision with obstacles ────────────────────────────────────
    for (const obs of this.state.street.obstacles) {
      const obsScreenY = worldYToScreen(obs.worldY, this.state.street.offset);
      const dx = Math.abs(pb.x - obs.x);
      const dy = Math.abs(pb.y - obsScreenY);
      const def = OBSTACLE_DEFS[obs.type];
      if (dx < (def.width / 2 + 10) && dy < (def.height / 2 + 12)) {
        // Crash!
        this.state.phase = { kind: 'dying', remainingMs: DEATH_MS };
        this.sfxQueue = 'bike-crash';
        this.services.vibrate?.([100]);
        return; // stop processing this frame
      }
    }

    // ── Extra life check ────────────────────────────────────────────
    if (this.state.score >= this.state.extraLifeNext) {
      this.state.lives++;
      this.state.extraLifeNext += EXTRA_LIFE_SCORE;
      this.services.audio.play('highscore');
    }
  }

  private tickDying(dtMs: number): void {
    const t = this.state.phase as { kind: 'dying'; remainingMs: number };
    const rem = t.remainingMs - dtMs;
    if (rem <= 0) {
      this.state.lives--;
      if (this.state.lives <= 0) {
        this.state.phase = { kind: 'over', remainingMs: OVER_MS };
        this.services.audio.play('gameover');
      } else {
        // Respawn
        this.state.paperboy = createPaperboy();
        this.state.street = createStreet();
        this.state.phase = { kind: 'ready', remainingMs: READY_MS };
        this.services.audio.play('start-game');
      }
    } else {
      this.state.phase = { kind: 'dying', remainingMs: rem };
    }
  }

  private tickOver(dtMs: number): void {
    const t = this.state.phase as { kind: 'over'; remainingMs: number };
    if (t.remainingMs <= 0) return;
    const rem = t.remainingMs - dtMs;
    if (rem <= 0) {
      this.state.phase = { kind: 'over', remainingMs: 0 };
      this.services.exit('gameover', this.state.score);
    } else {
      this.state.phase = { kind: 'over', remainingMs: rem };
    }
  }

  // ─── Render ──────────────────────────────────────────────────────────────

  render(ctx: CanvasRenderingContext2D): void {
    renderScene(ctx, this.state, this.animFrame);

    if (this.paused) {
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.fillStyle = '#ffe600';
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

// ─── Module export ─────────────────────────────────────────────────────────

const paperboy: GameModule = {
  meta: {
    id: 'paperboy',
    title: 'PAPERBOY',
    paletteHint: ['#ffe600', '#0000cc', '#50fa7b', '#cc0000'],
  },
  mount(host, services) { return new PaperboyInstance(host, services); },
  attract(canvas) { return makeAttract(canvas); },
};

export default paperboy;
