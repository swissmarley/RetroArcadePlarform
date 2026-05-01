import { describe, it, expect } from 'vitest';
import {
  POWERUP_KINDS, type PowerUpKind,
  makeEffects, applyPickup, tickEffects,
  scoreMultiplier, isPhasing, currentStepMsScale, consumeGoldenIfActive,
} from '../../../src/games/snake/powerups.js';

describe('makeEffects', () => {
  it('returns an empty effects state', () => {
    const e = makeEffects();
    expect(scoreMultiplier(e)).toBe(1);
    expect(isPhasing(e)).toBe(false);
    expect(currentStepMsScale(e)).toBe(1);
  });
});

describe('applyPickup', () => {
  it('golden sets pending multiplier (5x) consumed by next pellet', () => {
    let e = makeEffects();
    e = applyPickup(e, 'golden');
    expect(scoreMultiplier(e)).toBe(5);
    e = consumeGoldenIfActive(e);
    expect(scoreMultiplier(e)).toBe(1);
  });

  it('slow doubles step interval for 5000 ms', () => {
    let e = makeEffects();
    e = applyPickup(e, 'slow');
    expect(currentStepMsScale(e)).toBe(2);
    e = tickEffects(e, 4999);
    expect(currentStepMsScale(e)).toBe(2);
    e = tickEffects(e, 2);
    expect(currentStepMsScale(e)).toBe(1);
  });

  it('boost: 0.6× step scale and 2× score for 4000 ms', () => {
    let e = makeEffects();
    e = applyPickup(e, 'boost');
    expect(currentStepMsScale(e)).toBeCloseTo(0.6);
    expect(scoreMultiplier(e)).toBe(2);
    e = tickEffects(e, 4001);
    expect(currentStepMsScale(e)).toBe(1);
    expect(scoreMultiplier(e)).toBe(1);
  });

  it('phase enables phasing for 3000 ms', () => {
    let e = makeEffects();
    e = applyPickup(e, 'phase');
    expect(isPhasing(e)).toBe(true);
    e = tickEffects(e, 3001);
    expect(isPhasing(e)).toBe(false);
  });

  it('shrink leaves no lingering effect (caller handles segments)', () => {
    let e = makeEffects();
    e = applyPickup(e, 'shrink');
    expect(scoreMultiplier(e)).toBe(1);
    expect(isPhasing(e)).toBe(false);
    expect(currentStepMsScale(e)).toBe(1);
  });

  it('golden + boost stack to 10× on a single pellet', () => {
    let e = makeEffects();
    e = applyPickup(e, 'golden');
    e = applyPickup(e, 'boost');
    expect(scoreMultiplier(e)).toBe(10);
    e = consumeGoldenIfActive(e);
    expect(scoreMultiplier(e)).toBe(2);
  });

  it('re-pickup of slow refreshes its timer', () => {
    let e = makeEffects();
    e = applyPickup(e, 'slow');
    e = tickEffects(e, 4000);
    e = applyPickup(e, 'slow');
    e = tickEffects(e, 4000);
    expect(currentStepMsScale(e)).toBe(2);
    e = tickEffects(e, 1001);
    expect(currentStepMsScale(e)).toBe(1);
  });
});

describe('POWERUP_KINDS', () => {
  it('contains the five kinds', () => {
    const set = new Set<PowerUpKind>(POWERUP_KINDS);
    expect(set.has('golden')).toBe(true);
    expect(set.has('slow')).toBe(true);
    expect(set.has('shrink')).toBe(true);
    expect(set.has('phase')).toBe(true);
    expect(set.has('boost')).toBe(true);
    expect(POWERUP_KINDS).toHaveLength(5);
  });
});
