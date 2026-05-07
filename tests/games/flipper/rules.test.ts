import { describe, expect, it } from 'vitest';
import { applyNudge, tickTilt, plungerCharge, plungerRelease } from '../../../src/games/flipper/rules.js';
import { createInitialState } from '../../../src/games/flipper/entities.js';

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
