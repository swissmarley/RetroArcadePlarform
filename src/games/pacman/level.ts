export type FruitKind =
  | 'cherry' | 'strawberry' | 'peach' | 'apple'
  | 'grapes' | 'galaxian' | 'bell' | 'key';

export interface FruitConfig { kind: FruitKind; score: number; }

export interface LevelConfig {
  level: number;
  pacSpeedPct: number;
  pacFrightSpeedPct: number;
  ghostSpeedPct: number;
  ghostFrightSpeedPct: number;
  ghostTunnelSpeedPct: number;
  frightenedMs: number;
  frightenedFlashes: number;
  elroy1DotsLeft: number;
  elroy1SpeedPct: number;
  elroy2DotsLeft: number;
  elroy2SpeedPct: number;
  fruit: FruitConfig;
  releaseDots: { inky: number; clyde: number };
}

const FRUIT_BY_LEVEL: readonly FruitConfig[] = [
  { kind: 'cherry',     score: 100  }, // L1
  { kind: 'strawberry', score: 300  }, // L2
  { kind: 'peach',      score: 500  }, // L3
  { kind: 'peach',      score: 500  }, // L4
  { kind: 'apple',      score: 700  }, // L5
  { kind: 'apple',      score: 700  }, // L6
  { kind: 'grapes',     score: 1000 }, // L7
  { kind: 'grapes',     score: 1000 }, // L8
  { kind: 'galaxian',   score: 2000 }, // L9
  { kind: 'galaxian',   score: 2000 }, // L10
  { kind: 'bell',       score: 3000 }, // L11
  { kind: 'bell',       score: 3000 }, // L12
];
const FRUIT_CAP: FruitConfig = { kind: 'key', score: 5000 }; // L13+

function fruitFor(level: number): FruitConfig {
  if (level <= 12) return FRUIT_BY_LEVEL[level - 1]!;
  return FRUIT_CAP;
}

function frightenedFor(level: number): { ms: number; flashes: number } {
  if (level === 1)  return { ms: 6000, flashes: 5 };
  if (level <= 4)   return { ms: 5000, flashes: 5 };
  if (level === 5)  return { ms: 2000, flashes: 5 };
  if (level <= 8)   return { ms: 1000, flashes: 3 };
  if (level === 9)  return { ms: 5000, flashes: 5 };
  if (level <= 11)  return { ms: 2000, flashes: 5 };
  if (level <= 18)  return { ms: 1000, flashes: 3 };
  return { ms: 0, flashes: 0 };
}

function elroyFor(level: number, ghostSpeedPct: number) {
  let t1 = 20, t2 = 10;
  if (level >= 2)  { t1 = 30; t2 = 15; }
  if (level >= 4)  { t1 = 40; t2 = 20; }
  if (level >= 6)  { t1 = 50; t2 = 25; }
  if (level >= 9)  { t1 = 60; t2 = 30; }
  if (level >= 12) { t1 = 80; t2 = 40; }
  if (level >= 15) { t1 = 100; t2 = 50; }
  if (level >= 19) { t1 = 120; t2 = 60; }
  return {
    elroy1DotsLeft: t1,
    elroy1SpeedPct: ghostSpeedPct + 5,
    elroy2DotsLeft: t2,
    elroy2SpeedPct: ghostSpeedPct + 10,
  };
}

export function levelConfig(level: number): LevelConfig {
  const pacSpeedPct =
    level === 1 ? 80 :
    level <= 4  ? 90 :
    level <= 20 ? 100 : 90;
  const pacFrightSpeedPct =
    level === 1 ? 90 :
    level <= 4  ? 95 :
    level <= 20 ? 100 : pacSpeedPct;
  const ghostSpeedPct =
    level === 1 ? 75 :
    level <= 4  ? 85 : 95;
  const ghostFrightSpeedPct =
    level === 1 ? 50 :
    level <= 4  ? 55 : 60;
  const ghostTunnelSpeedPct =
    level === 1 ? 40 :
    level <= 4  ? 45 : 50;

  const fr = frightenedFor(level);
  const el = elroyFor(level, ghostSpeedPct);

  const inkyRelease  = level === 1 ? 30 : 0;
  const clydeRelease = level === 1 ? 60 : level === 2 ? 50 : 0;

  return {
    level,
    pacSpeedPct, pacFrightSpeedPct,
    ghostSpeedPct, ghostFrightSpeedPct, ghostTunnelSpeedPct,
    frightenedMs: fr.ms,
    frightenedFlashes: fr.flashes,
    ...el,
    fruit: fruitFor(level),
    releaseDots: { inky: inkyRelease, clyde: clydeRelease },
  };
}

/** Base movement speed in px/sec (100% = 80 px/s). */
export const BASE_SPEED_PX_PER_SEC = 80;

export function speedFromPct(pct: number): number {
  return BASE_SPEED_PX_PER_SEC * (pct / 100);
}
