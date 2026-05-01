export const DOT_SCORE = 10;
export const PELLET_SCORE = 50;
export const FRUIT_DURATION_MS = 9500;
export const EXTRA_LIFE_AT = 10000;

const CHAIN: readonly number[] = [200, 400, 800, 1600];

export function ghostChainScore(chain: number): number {
  if (chain < 1) return 0;
  if (chain > 4) return 1600;
  return CHAIN[chain - 1]!;
}

export function fruitSpawnAt(dotsEaten: number): boolean {
  return dotsEaten === 70 || dotsEaten === 170;
}

export function shouldGrantExtraLife(prevScore: number, newScore: number): boolean {
  return prevScore < EXTRA_LIFE_AT && newScore >= EXTRA_LIFE_AT;
}
