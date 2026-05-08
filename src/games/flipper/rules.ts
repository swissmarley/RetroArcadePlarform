import {
  PLUNGER_CHARGE_MS, PLUNGER_VMAX,
  TILT_WINDOW_MS, TILT_WARN, TILT_TILT,
  BONUS_BASE, BALL_R, PF_W,
  type GameState,
} from './entities.js';
import type { FixtureEvent, TriggerEvent } from './simulation.js';

export function plungerCharge(s: GameState, dtMs: number): void {
  if (!s.plunger.charging) return;
  const rate = 1 / PLUNGER_CHARGE_MS;
  s.plunger.charge = Math.min(s.plunger.ceiling, s.plunger.charge + rate * dtMs);
}

export function plungerRelease(s: GameState): number {
  const c = s.plunger.charge;
  s.plunger.charge = 0;
  s.plunger.charging = false;
  if (c < 0.25) {
    return PLUNGER_VMAX * 0.18 * (c / 0.25);
  }
  return PLUNGER_VMAX * c;
}

export function applyNudge(s: GameState, dir: 'left' | 'right' | 'up', magnitude: number): void {
  s.nudge.history.push({ tMs: s.tMs, magnitude });
  const dx = dir === 'left' ? -magnitude * 0.8 : dir === 'right' ? magnitude * 0.8 : 0;
  const dy = dir === 'up' ? -magnitude * 0.6 : 0;
  for (const ball of s.balls) {
    ball.vel.x += dx;
    ball.vel.y += dy;
  }
  s.nudge.shakeOffset = { x: dx > 0 ? 2 : dx < 0 ? -2 : 0, y: dy < 0 ? -2 : 0 };
  const total = s.nudge.history
    .filter(h => s.tMs - h.tMs <= TILT_WINDOW_MS)
    .reduce((sum, h) => sum + h.magnitude, 0);
  if (total > TILT_TILT) {
    s.nudge.tilted = true;
    s.sfxQueue.push('tilt');
  } else if (total > TILT_WARN) {
    s.nudge.warnUntilMs = s.tMs + 600;
    s.sfxQueue.push('tilt-warning');
  }
}

export function tickTilt(s: GameState, _dtMs: number): void {
  s.nudge.history = s.nudge.history.filter(h => s.tMs - h.tMs <= TILT_WINDOW_MS);
  if (s.nudge.shakeOffset.x !== 0 || s.nudge.shakeOffset.y !== 0) {
    s.nudge.shakeOffset = { x: 0, y: 0 };
  }
  void _dtMs;
}

export function processFixtureEvents(s: GameState, events: FixtureEvent[]): void {
  if (s.nudge.tilted) {
    return;
  }

  for (const ev of events) {
    switch (ev.type) {
      case 'bumper-hit':
        s.score += 100;
        s.sfxQueue.push('bumper');
        break;
      case 'slingshot-hit':
        s.score += 10;
        s.sfxQueue.push('slingshot');
        break;
      case 'drop-target-hit': {
        s.score += 500;
        s.sfxQueue.push('drop-target');
        // Mark this target down (simulation already does this, but defensive)
        const tgt = s.fixtures.dropTargets.find(d => d.id === ev.id);
        if (tgt) tgt.down = true;
        const allDown = s.fixtures.dropTargets.every(t => t.down);
        if (allDown) {
          s.score += s.multiball.active ? 25000 : 5000;
          s.bonus.bankClears++;
          s.multiplier = nextMultiplier(s.multiplier);
          for (const t of s.fixtures.dropTargets) t.down = false;
          s.sfxQueue.push(s.multiball.active ? 'jackpot' : 'drop-target');
        }
        break;
      }
      case 'flipper-hit':
        s.sfxQueue.push('flipper');
        break;
      case 'wall-hit':
        break;
    }
  }
}

function nextMultiplier(m: 1 | 2 | 3 | 5): 1 | 2 | 3 | 5 {
  if (m === 1) return 2;
  if (m === 2) return 3;
  return 5;
}

export function processTriggerEvents(s: GameState, events: TriggerEvent[]): void {
  if (s.nudge.tilted) return;
  for (const ev of events) {
    switch (ev.type) {
      case 'rollover': {
        const lane = s.fixtures.rolloverLanes.find(l => l.id === ev.laneId);
        if (!lane) break;
        if (lane.lit !== 'on') {
          lane.lit = 'on';
          s.bonus.letters = Math.min(5, s.bonus.letters + 1);
        }
        s.score += 500;
        break;
      }
      case 'inlane':
        s.score += 1000;
        for (const lane of s.fixtures.rolloverLanes) {
          if (lane.lit === 'off') {
            lane.lit = 'on';
            s.bonus.letters = Math.min(5, s.bonus.letters + 1);
            break;
          }
        }
        break;
      case 'orbit':
        s.score += 2000;
        // No further locks during multiball — the lock saucer is busy/disabled.
        if (!s.multiball.active) {
          s.multiball.orbitsToNextLock = Math.max(0, s.multiball.orbitsToNextLock - 1);
          if (s.multiball.orbitsToNextLock === 0) {
            s.fixtures.saucer.capturing = true;
          }
        }
        break;
      case 'saucer-lock': {
        s.score += 1000;
        s.sfxQueue.push('lock-saucer');
        const ball = s.balls[ev.ballIndex];
        if (!ball) break;
        s.fixtures.saucer.capturing = false;
        s.fixtures.saucer.captureUntilMs = s.tMs + 1000;
        ball.pos = { ...s.fixtures.saucer.pos };
        ball.vel = { x: 0, y: 0 };
        s.multiball.locks++;
        if (s.multiball.locks >= 2) {
          s.multiball.active = true;
          s.multiball.jackpotLit = true;
          s.sfxQueue.push('multiball-start');
          for (let i = 0; i < 2; i++) {
            s.balls.push({
              pos: { x: PF_W * 0.5 + (i === 0 ? -20 : 20), y: 100 },
              vel: { x: i === 0 ? -120 : 120, y: 100 },
              radius: BALL_R, alive: true,
            });
          }
          s.multiball.locks = 0;
          // Disable further lock arming until multiball ends and a new ball starts.
          s.multiball.orbitsToNextLock = Number.POSITIVE_INFINITY;
        } else {
          s.multiball.orbitsToNextLock = 2;
        }
        break;
      }
      case 'spinner-tick':
        s.score += 100;
        break;
    }
  }
}

export function tickSaucer(s: GameState, _dtMs: number): void {
  const sa = s.fixtures.saucer;
  if (sa.captureUntilMs > 0 && s.tMs >= sa.captureUntilMs) {
    sa.captureUntilMs = 0;
    const parked = s.balls.find(b => b.alive && Math.hypot(b.pos.x - sa.pos.x, b.pos.y - sa.pos.y) < sa.radius + 1);
    if (parked && !s.multiball.active) {
      parked.vel = { x: -300, y: 200 };
    }
  }
}

export function startBonusCount(s: GameState): void {
  const total = (s.bonus.letters + s.bonus.bankClears) * s.multiplier * BONUS_BASE;
  s.bonus.remaining = total;
  s.bonus.countingDown = total > 0;
  s.phase = { kind: 'bonusCount', remainingMs: 2000 };
}

export function tickBonusCount(s: GameState, dtMs: number): void {
  if (!s.bonus.countingDown) return;
  const totalAtStart =
    (s.bonus.letters + s.bonus.bankClears) * s.multiplier * BONUS_BASE;
  const drainPerMs = totalAtStart / 2000;
  const tickPts = Math.min(s.bonus.remaining, Math.max(BONUS_BASE / 2, drainPerMs * dtMs));
  s.bonus.remaining -= tickPts;
  s.score += Math.round(tickPts);
  s.sfxQueue.push('bonus-count');
  if (s.bonus.remaining <= 0) {
    s.bonus.remaining = 0;
    s.bonus.countingDown = false;
  }
}

export function awardSkillShot(s: GameState): void {
  if (s.ball !== 1) return;
  s.score += 5000;
  s.sfxQueue.push('jackpot');
}
