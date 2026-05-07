import { describe, expect, it } from 'vitest';
import { applyNudge, tickTilt, plungerCharge, plungerRelease } from '../../../src/games/flipper/rules.js';
import { createInitialState } from '../../../src/games/flipper/entities.js';
import { processFixtureEvents, processTriggerEvents, startBonusCount, tickBonusCount, awardSkillShot } from '../../../src/games/flipper/rules.js';
import type { FixtureEvent, TriggerEvent } from '../../../src/games/flipper/simulation.js';

describe('plunger', () => {
  it('charges over time and clamps at the per-game ceiling', () => {
    const s = createInitialState(0);
    s.plunger.charging = true;
    for (let i = 0; i < 200; i++) plungerCharge(s, 16);
    expect(s.plunger.charge).toBeLessThanOrEqual(s.plunger.ceiling);
    expect(s.plunger.charge).toBeGreaterThan(0);
  });

  it('release with charge < 25% spawns a dribble (low velocity)', () => {
    const s = createInitialState(0);
    s.plunger.charge = 0.1;
    const v = plungerRelease(s);
    expect(v).toBeGreaterThan(0);
    expect(v).toBeLessThan(300);
  });

  it('release at full charge yields PLUNGER_VMAX', () => {
    const s = createInitialState(0);
    s.plunger.charge = 1.0;
    expect(plungerRelease(s)).toBeGreaterThan(900);
  });
});

describe('nudge / tilt', () => {
  it('crosses TILT threshold after enough nudges within the window', () => {
    const s = createInitialState(0);
    for (let i = 0; i < 10; i++) {
      applyNudge(s, 'left', 100);
      s.tMs += 50;
      tickTilt(s, 50);
    }
    expect(s.nudge.tilted).toBe(true);
  });

  it('window expires old nudges so meter cools down', () => {
    const s = createInitialState(0);
    applyNudge(s, 'left', 100);
    s.tMs += 2000;
    tickTilt(s, 2000);
    expect(s.nudge.history.length).toBe(0);
  });
});

describe('processFixtureEvents — scoring & multiplier', () => {
  it('scores 100 for a bumper hit', () => {
    const s = createInitialState(0);
    const ev: FixtureEvent[] = [{ type: 'bumper-hit', id: 0, point: { x: 0, y: 0 } }];
    processFixtureEvents(s, ev);
    expect(s.score).toBe(100);
  });

  it('completes drop bank → +5000, bank reset, multiplier ramp ×1→×2', () => {
    const s = createInitialState(0);
    s.score = 0;
    const ev: FixtureEvent[] = [
      { type: 'drop-target-hit', id: 0, point: { x: 0, y: 0 } },
      { type: 'drop-target-hit', id: 1, point: { x: 0, y: 0 } },
      { type: 'drop-target-hit', id: 2, point: { x: 0, y: 0 } },
    ];
    processFixtureEvents(s, ev);
    expect(s.score).toBe(500 * 3 + 5000);
    expect(s.multiplier).toBe(2);
    expect(s.fixtures.dropTargets.every(t => !t.down)).toBe(true);
  });

  it('multiplier ramp caps at ×5', () => {
    const s = createInitialState(0);
    for (let bank = 0; bank < 5; bank++) {
      processFixtureEvents(s, [
        { type: 'drop-target-hit', id: 0, point: { x: 0, y: 0 } },
        { type: 'drop-target-hit', id: 1, point: { x: 0, y: 0 } },
        { type: 'drop-target-hit', id: 2, point: { x: 0, y: 0 } },
      ]);
    }
    expect(s.multiplier).toBe(5);
  });
});

describe('processTriggerEvents — lights, locks, multiball', () => {
  it('rollover lit advances BONUS letters and gives points', () => {
    const s = createInitialState(0);
    const ev: TriggerEvent[] = [{ type: 'rollover', laneId: 0 }];
    processTriggerEvents(s, ev);
    expect(s.bonus.letters).toBe(1);
    expect(s.score).toBe(500);
    expect(s.fixtures.rolloverLanes[0]!.lit).toBe('on');
  });

  it('orbit decrements orbits-to-next-lock and lights LOCK at 0', () => {
    const s = createInitialState(0);
    s.multiball.orbitsToNextLock = 1;
    processTriggerEvents(s, [{ type: 'orbit' }]);
    expect(s.multiball.orbitsToNextLock).toBe(0);
    expect(s.fixtures.saucer.capturing).toBe(true);
  });

  it('saucer-lock with one lock primed adds a lock; second lock starts multiball', () => {
    const s = createInitialState(0);
    s.fixtures.saucer.capturing = true;
    s.balls = [{ pos: { x: 0, y: 0 }, vel: { x: 0, y: 0 }, radius: 7, alive: true }];
    processTriggerEvents(s, [{ type: 'saucer-lock', ballIndex: 0 }]);
    expect(s.multiball.locks).toBe(1);
    expect(s.multiball.active).toBe(false);
    expect(s.multiball.orbitsToNextLock).toBe(2);

    s.fixtures.saucer.capturing = true;
    processTriggerEvents(s, [{ type: 'saucer-lock', ballIndex: 0 }]);
    expect(s.multiball.active).toBe(true);
    expect(s.balls.length).toBeGreaterThanOrEqual(2);
  });
});

describe('end-of-ball bonus', () => {
  it('startBonusCount sets remaining = (letters + bankClears) × multiplier × 1000', () => {
    const s = createInitialState(0);
    s.bonus.letters = 3;
    s.bonus.bankClears = 2;
    s.multiplier = 2;
    startBonusCount(s);
    expect(s.bonus.countingDown).toBe(true);
    expect(s.bonus.remaining).toBe((3 + 2) * 2 * 1000);
  });

  it('tickBonusCount drains remaining into score and stops at 0', () => {
    const s = createInitialState(0);
    s.bonus.letters = 1;
    s.bonus.bankClears = 1;
    s.multiplier = 1;
    startBonusCount(s);
    while (s.bonus.countingDown) tickBonusCount(s, 100);
    expect(s.score).toBe(2000);
    expect(s.bonus.remaining).toBe(0);
  });
});

describe('skill shot', () => {
  it('awards 5000 only on first ball', () => {
    const s = createInitialState(0);
    s.ball = 1;
    awardSkillShot(s);
    expect(s.score).toBe(5000);
    s.score = 0;
    s.ball = 2;
    awardSkillShot(s);
    expect(s.score).toBe(0);
  });
});
