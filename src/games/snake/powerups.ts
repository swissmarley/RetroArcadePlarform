export const POWERUP_KINDS = ['golden', 'slow', 'shrink', 'phase', 'boost'] as const;
export type PowerUpKind = typeof POWERUP_KINDS[number];

export const POWERUP_DURATION_MS: Record<PowerUpKind, number> = {
  golden: 0,
  slow:   5000,
  shrink: 0,
  phase:  3000,
  boost:  4000,
};

export const SHRINK_SEGMENTS = 5;
export const POWERUP_DESPAWN_MS = 8000;
export const POWERUP_SPAWN_EVERY_APPLES = 3;
export const POWERUP_SPAWN_CHANCE = 0.6;

export interface ActiveEffects {
  goldenPending: boolean;
  slowMs: number;
  phaseMs: number;
  boostMs: number;
}

export function makeEffects(): ActiveEffects {
  return { goldenPending: false, slowMs: 0, phaseMs: 0, boostMs: 0 };
}

export function applyPickup(e: ActiveEffects, kind: PowerUpKind): ActiveEffects {
  switch (kind) {
    case 'golden': return { ...e, goldenPending: true };
    case 'slow':   return { ...e, slowMs: POWERUP_DURATION_MS.slow };
    case 'phase':  return { ...e, phaseMs: POWERUP_DURATION_MS.phase };
    case 'boost':  return { ...e, boostMs: POWERUP_DURATION_MS.boost };
    case 'shrink': return e;
  }
}

export function tickEffects(e: ActiveEffects, dtMs: number): ActiveEffects {
  return {
    goldenPending: e.goldenPending,
    slowMs:  Math.max(0, e.slowMs  - dtMs),
    phaseMs: Math.max(0, e.phaseMs - dtMs),
    boostMs: Math.max(0, e.boostMs - dtMs),
  };
}

export function scoreMultiplier(e: ActiveEffects): number {
  let m = 1;
  if (e.goldenPending) m *= 5;
  if (e.boostMs > 0) m *= 2;
  return m;
}

export function isPhasing(e: ActiveEffects): boolean {
  return e.phaseMs > 0;
}

export function currentStepMsScale(e: ActiveEffects): number {
  let s = 1;
  if (e.slowMs  > 0) s *= 2;
  if (e.boostMs > 0) s *= 0.6;
  return s;
}

export function consumeGoldenIfActive(e: ActiveEffects): ActiveEffects {
  if (!e.goldenPending) return e;
  return { ...e, goldenPending: false };
}

export function rollSpawn(rng: () => number): PowerUpKind | null {
  if (rng() >= POWERUP_SPAWN_CHANCE) return null;
  const idx = Math.floor(rng() * POWERUP_KINDS.length);
  return POWERUP_KINDS[idx]!;
}
