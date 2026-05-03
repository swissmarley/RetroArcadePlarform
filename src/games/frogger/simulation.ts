import {
  CANVAS_W, CANVAS_H,
  HOME_BAY_Y, HOME_BAY_H, ARRIVAL_Y, ARRIVAL_H,
  RIVER_Y, RIVER_LANES, RIVER_LANE_H,
  MIDDLE_Y, MIDDLE_H,
  ROAD_Y, ROAD_LANES, ROAD_LANE_H,
  START_Y,
  DEATH_MS, LEVEL_CLEAR_MS, OVER_MS, READY_MS,
  SCORE_HOP, SCORE_BAY, SCORE_ALL_BAYS, SCORE_LADY_FROG, SCORE_FLY, SCORE_TIME_BONUS,
  EXTRA_LIFE_SCORE, INITIAL_TIMER_MS, MIN_TIMER_MS, TIMER_DECREASE_PER_LEVEL,
  createFrog, createVehicles, createRiverObjects, createHomeBays, laneOfY,
  type GameState, type Frog,
} from './entities.js';

// ─── Tick Entry ─────────────────────────────────────────────────────────────

export function tickGame(state: GameState, dtMs: number, input: { dx: number; dy: number; wantHop: boolean }, frame: number): void {
  state.sfxQueue = null;
  state.difficulty = Math.min(1, state.level / 10);

  switch (state.phase.kind) {
    case 'ready':   tickReady(state, dtMs); break;
    case 'playing': tickPlaying(state, dtMs, input, frame); break;
    case 'dying':   tickDying(state, dtMs); break;
    case 'levelClear': tickLevelClear(state, dtMs); break;
    case 'gameOver': tickOver(state, dtMs); break;
  }
}

// ─── Phase: Ready ───────────────────────────────────────────────────────────

function tickReady(state: GameState, dtMs: number): void {
  const t = state.phase as { kind: 'ready'; remainingMs: number };
  t.remainingMs -= dtMs;
  if (t.remainingMs <= 0) {
    state.phase = { kind: 'playing' };
  }
}

// ─── Phase: Playing ─────────────────────────────────────────────────────────

function tickPlaying(state: GameState, dtMs: number, input: { dx: number; dy: number; wantHop: boolean }, frame: number): void {
  // Timer
  state.timerMs -= dtMs;
  if (state.timerMs <= 0) {
    state.timerMs = 0;
    killFrog(state, 'timer');
    return;
  }

  // Frog hop input with cooldown (prevents multi-hop from consecutive pressed frames)
  state.hopCooldownMs = Math.max(0, state.hopCooldownMs - dtMs);
  if (input.wantHop && state.hopCooldownMs <= 0 && !state.frog.dead) {
    startHop(state.frog, input.dx, input.dy);
    state.hopCooldownMs = 150;
  }

  state.frog.hopping = false;

  // Clamp frog to bounds
  state.frog.x = Math.max(16, Math.min(CANVAS_W - 16, state.frog.x));
  state.frog.y = Math.max(HOME_BAY_Y + HOME_BAY_H, Math.min(CANVAS_H - 8, state.frog.y));

  // Move vehicles
  for (const v of state.vehicles) {
    v.x += v.speed * dtMs;
    if (v.speed > 0 && v.x > CANVAS_W + v.width) v.x = -v.width;
    if (v.speed < 0 && v.x < -v.width) v.x = CANVAS_W + v.width;
  }

  // Move river objects
  for (const obj of state.riverObjects) {
    obj.x += obj.speed * dtMs;
    if (obj.speed > 0 && obj.x > CANVAS_W + obj.width) obj.x = -obj.width;
    if (obj.speed < 0 && obj.x < -obj.width) obj.x = CANVAS_W + obj.width;

    // Turtle diving
    if (obj.type === 'turtle' && state.level >= 5) {
      obj.diveTimer += dtMs;
      if (!obj.diving && obj.diveTimer >= obj.diveInterval) {
        obj.diving = true;
        obj.diveTimer = 0;
      } else if (obj.diving && obj.diveTimer >= obj.diveDuration) {
        obj.diving = false;
        obj.diveTimer = 0;
      }
    }
  }

  // Lady frog spawn (random on a log)
  if (state.ladyFrogIdx < 0 && state.level >= 2 && Math.random() < 0.0002 * dtMs) {
    const logObjs = state.riverObjects
      .map((o, i) => ({ o, i }))
      .filter(({ o }) => (o.type === 'log-short' || o.type === 'log-long'));
    if (logObjs.length > 0) {
      state.ladyFrogIdx = logObjs[Math.floor(Math.random() * logObjs.length)]!.i;
    }
  }

  // Lady frog pickup: frog lands on same river object as lady frog
  if (state.ladyFrogIdx >= 0 && state.frog.riverObjectIdx === state.ladyFrogIdx && state.frog.onRiverObject) {
    state.frog.escortingLady = true;
    state.ladyFrogIdx = -1;
  }

  // Fly in empty bay
  if (!state.flyActive && Math.random() < 0.0003 * dtMs) {
    const emptyBays = state.homeBays.filter(b => b.state === 'empty');
    if (emptyBays.length > 0) {
      const bay = emptyBays[Math.floor(Math.random() * emptyBays.length)]!;
      bay.state = 'fly';
      bay.flyTimer = 0;
      state.flyActive = true;
    }
  }

  // Fly timer
  for (const bay of state.homeBays) {
    if (bay.state === 'fly') {
      bay.flyTimer += dtMs;
      if (bay.flyTimer > 5000) {
        bay.state = 'empty';
        bay.flyTimer = 0;
        state.flyActive = state.homeBays.some(b => b.state === 'fly');
      }
    }
  }

  // Check river riding and water hazards
  checkRiverRiding(state);

  // Check road collisions and snake
  checkCollisions(state, frame);

  // Check home arrival
  checkHomeArrival(state);

  // Extra life
  if (state.score >= state.extraLifeNext) {
    state.lives++;
    state.extraLifeNext += EXTRA_LIFE_SCORE;
    state.sfxQueue = 'highscore';
  }
}

// ─── Hop ────────────────────────────────────────────────────────────────────

function startHop(frog: Frog, dx: number, dy: number): void {
  const dir = dy < -0.5 ? 'up' : dy > 0.5 ? 'down' : dx < -0.5 ? 'left' : dx > 0.5 ? 'right' : null;
  if (!dir) return;

  frog.facingDir = dir;

  const dist = 32;
  let nx = frog.x, ny = frog.y;
  if (dir === 'up')    ny -= dist;
  if (dir === 'down')  ny += dist;
  if (dir === 'left')  nx -= dist;
  if (dir === 'right') nx += dist;

  // Clamp
  nx = Math.max(20, Math.min(CANVAS_W - 20, nx));
  ny = Math.max(HOME_BAY_Y + 10, Math.min(CANVAS_H - 10, ny));

  frog.x = nx;
  frog.y = ny;
  frog.hopping = true;
}

// ─── River Riding ───────────────────────────────────────────────────────────

function checkRiverRiding(state: GameState): void {
  const frog = state.frog;
  const loc = laneOfY(frog.y);
  frog.onRiverObject = false;
  frog.riverObjectIdx = -1;

  if (loc?.zone !== 'river') return;

  let onPlatform = false;
  for (let i = 0; i < state.riverObjects.length; i++) {
    const obj = state.riverObjects[i]!;
    if (obj.lane !== loc.lane) continue;
    if (obj.diving) continue;

    // Croc: only mouth area (left 24px) is safe
    if (obj.type === 'crocodile') {
      const mouthRight = obj.x - obj.width / 2 + 24;
      if (frog.x >= obj.x - obj.width / 2 - 12 && frog.x <= mouthRight) {
        onPlatform = true;
        frog.riverObjectIdx = i;
        frog.onRiverObject = true;
        frog.x += obj.speed * 16;
        break;
      }
      // On croc body = death
      if (Math.abs(frog.x - obj.x) < obj.width / 2 + 12) {
        killFrog(state, 'crocodile');
        return;
      }
    } else {
      // Log or turtle
      if (Math.abs(frog.x - obj.x) < obj.width / 2 + 10) {
        onPlatform = true;
        frog.riverObjectIdx = i;
        frog.onRiverObject = true;
        frog.x += obj.speed * 16;
        break;
      }
    }
  }

  if (!onPlatform) {
    killFrog(state, 'water');
  }
}

// ─── Collisions ─────────────────────────────────────────────────────────────

function checkCollisions(state: GameState, frame: number): void {
  const frog = state.frog;
  const loc = laneOfY(frog.y);
  if (!loc) return;

  // Road collisions
  if (loc.zone === 'road') {
    for (const v of state.vehicles) {
      if (v.lane !== loc.lane) continue;
      if (Math.abs(frog.x - v.x) < v.width / 2 + 10 && Math.abs(frog.y - (ROAD_Y + v.lane * ROAD_LANE_H + ROAD_LANE_H / 2)) < 18) {
        killFrog(state, 'car');
        return;
      }
    }
  }

  // Snake on middle strip
  if (loc.zone === 'middle' && state.level >= 3) {
    const snakeX = 180 + Math.sin(frame * 0.03) * 120;
    if (Math.abs(frog.x - snakeX) < 24 && Math.abs(frog.y - (MIDDLE_Y + MIDDLE_H / 2)) < 18) {
      killFrog(state, 'snake');
      return;
    }
  }
}

// ─── Home Arrival ───────────────────────────────────────────────────────────

function checkHomeArrival(state: GameState): void {
  const frog = state.frog;
  if (frog.y >= HOME_BAY_Y + HOME_BAY_H || frog.y > ARRIVAL_Y + ARRIVAL_H) return;

  for (let i = 0; i < state.homeBays.length; i++) {
    const bay = state.homeBays[i]!;
    if (Math.abs(frog.x - bay.x) < 38) {
      let points = SCORE_BAY;
      let sfx = 'paper-hit';

      if (bay.state === 'fly') {
        points += SCORE_FLY;
        sfx = 'highscore';
        state.flyActive = state.homeBays.some(b => b.state === 'fly' && b !== bay);
      }

      if (state.frog.escortingLady) {
        points += SCORE_LADY_FROG;
        state.frog.escortingLady = false;
      }

      bay.state = 'filled';
      state.score += points;
      state.sfxQueue = sfx;

      // Reset frog
      state.frog = createFrog();

      // Check if all bays filled
      if (state.homeBays.every(b => b.state === 'filled')) {
        state.score += SCORE_ALL_BAYS;
        state.score += Math.floor(state.timerMs / 1000) * SCORE_TIME_BONUS;
        state.phase = { kind: 'levelClear', remainingMs: LEVEL_CLEAR_MS };
        state.sfxQueue = 'highscore';
      }

      return;
    }
  }
}

// ─── Kill Frog ──────────────────────────────────────────────────────────────

function killFrog(state: GameState, cause: string): void {
  state.frog.dead = true;
  state.frog.escortingLady = false;
  state.phase = { kind: 'dying', remainingMs: DEATH_MS, cause };
  state.sfxQueue = cause === 'car' ? 'bike-crash' : 'life-lost';
  state.ladyFrogIdx = -1;
}

// ─── Phase: Dying ───────────────────────────────────────────────────────────

function tickDying(state: GameState, dtMs: number): void {
  const t = state.phase as { kind: 'dying'; remainingMs: number; cause: string };
  t.remainingMs -= dtMs;
  if (t.remainingMs <= 0) {
    state.lives--;
    if (state.lives <= 0) {
      state.phase = { kind: 'gameOver', remainingMs: OVER_MS };
      state.sfxQueue = 'gameover';
    } else {
      state.frog = createFrog();
      state.vehicles = createVehicles(state.level);
      state.riverObjects = createRiverObjects(state.level);
      state.timerMs = state.totalTimerMs;
      state.phase = { kind: 'ready', remainingMs: READY_MS };
      state.sfxQueue = 'start-game';
    }
  }
}

// ─── Phase: Level Clear ─────────────────────────────────────────────────────

function tickLevelClear(state: GameState, dtMs: number): void {
  const t = state.phase as { kind: 'levelClear'; remainingMs: number };
  t.remainingMs -= dtMs;
  if (t.remainingMs <= 0) {
    state.level++;
    state.homeBays = createHomeBays();
    state.frog = createFrog();
    state.vehicles = createVehicles(state.level);
    state.riverObjects = createRiverObjects(state.level);
    state.flyActive = false;
    state.ladyFrogIdx = -1;
    state.timerMs = Math.max(MIN_TIMER_MS, INITIAL_TIMER_MS - (state.level - 1) * TIMER_DECREASE_PER_LEVEL);
    state.totalTimerMs = state.timerMs;
    state.phase = { kind: 'ready', remainingMs: READY_MS };
  }
}

// ─── Phase: Game Over ───────────────────────────────────────────────────────

function tickOver(state: GameState, dtMs: number): void {
  const t = state.phase as { kind: 'gameOver'; remainingMs: number };
  t.remainingMs -= dtMs;
}
