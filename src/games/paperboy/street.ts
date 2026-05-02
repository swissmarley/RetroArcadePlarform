import type {
  House, Obstacle, StreetScroll,
} from './entities.js';
import {
  STREET_LEFT, STREET_RIGHT, CURB_Y,
  HOUSE_W, OBSTACLE_DEFS, MAX_PAPERS,
  PB_SCREEN_X, PB_SCREEN_Y,
} from './entities.js';
import type { ObstacleType } from './entities.js';

const HOUSE_COLORS = ['#c0392b', '#2980b9', '#8e44ad', '#e67e22', '#1abc9c', '#f1c40f'];
const SPAWN_AHEAD = 800; // px ahead of screen to spawn things in world space

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!;
}

export function createStreet(): StreetScroll {
  return {
    offset: 0,
    houses: [],
    obstacles: [],
    papers: [],
    nextHouseY: 200,    // spawn first house 200px ahead
    nextObstacleY: 600,  // obstacles start a bit later
    obstacleInterval: 500,
  };
}

function spawnHouse(worldY: number, difficulty: number): House {
  const side = Math.random() < 0.5 ? 'left' : 'right';
  // More non-subscribers at higher difficulty
  const nonSubChance = 0.2 + difficulty * 0.4;
  const subscriber = Math.random() > nonSubChance;
  const x = side === 'left'
    ? 20 + Math.random() * 20
    : 560 - HOUSE_W - Math.random() * 20;

  return {
    x,
    worldY,
    side,
    subscriber,
    delivered: false,
    hit: false,
    color: pick(HOUSE_COLORS),
  };
}

function spawnObstacle(
  worldY: number,
  difficulty: number,
  unlocked: Set<ObstacleType>,
): Obstacle {
  // Only spawn types that have been unlocked
  const available = Object.values(OBSTACLE_DEFS).filter(
    def => unlocked.has(def.type),
  );
  if (available.length === 0) {
    available.push(OBSTACLE_DEFS.tire); // fallback, always have tire
  }

  const def = pick(available);
  const x = 80 + Math.random() * 400;

  return {
    type: def.type,
    x,
    worldY,
    dx: (Math.random() > 0.5 ? 1 : -1) * def.speed,
    wobblePhase: Math.random() * Math.PI * 2,
  };
}

export function tickStreet(
  street: StreetScroll,
  scrollSpeed: number,
  dtMs: number,
  difficulty: number,
  unlockedObstacles: Set<ObstacleType>,
): void {
  const dY = scrollSpeed * dtMs;
  street.offset += dY;

  // Move all entities with the world scroll
  for (const h of street.houses) h.worldY += dY;
  for (const o of street.obstacles) {
    o.worldY += dY;
    o.x += o.dx * dtMs;
    // Bounce off street edges
    if (o.x < STREET_LEFT + 4 || o.x > STREET_RIGHT - 24) {
      o.dx *= -1;
      o.x = Math.max(STREET_LEFT + 4, Math.min(STREET_RIGHT - 24, o.x));
    }
  }
  for (const p of street.papers) {
    p.worldY += dY;
    p.t = Math.min(1, p.t + 0.004 * dtMs); // flight duration ~250ms
    // Arc: start at paperboy position, end at doorstep
    const t = p.t;
    p.x = PB_SCREEN_X + (p.targetX - PB_SCREEN_X) * t;
    p.y = PB_SCREEN_Y + (p.targetY - PB_SCREEN_Y) * t - Math.sin(t * Math.PI) * 40;
  }

  // Remove off-screen entities (below screen bottom)
  street.houses = street.houses.filter(
    h => h.worldY - street.offset < 600 && h.worldY - street.offset > -200,
  );
  street.obstacles = street.obstacles.filter(
    o => o.worldY - street.offset < 600 && o.worldY - street.offset > -100,
  );
  // Papers that reached destination or went off screen
  street.papers = street.papers.filter(p => p.t < 1);

  // Spawn new houses ahead
  const spawnThreshold = street.offset + 600;
  while (street.nextHouseY < spawnThreshold) {
    const house = spawnHouse(street.nextHouseY, difficulty);
    street.houses.push(house);
    street.nextHouseY += 80 + Math.random() * 60;
  }

  // Spawn obstacles ahead
  while (street.nextObstacleY < spawnThreshold) {
    const obs = spawnObstacle(street.nextObstacleY, difficulty, unlockedObstacles);
    street.obstacles.push(obs);
    // Interval decreases with difficulty
    const interval = street.obstacleInterval * (1 - difficulty * 0.6);
    street.nextObstacleY += interval + Math.random() * 100;
  }
}

export function throwPaper(
  street: StreetScroll,
  side: 'left' | 'right',
  paperboyX: number,
): boolean {
  // Find nearest undelivered subscriber house on the target side
  const targetHouses = street.houses.filter(
    h => h.side === side && !h.delivered,
  );

  if (targetHouses.length === 0) return true; // throw anyway, it's fun

  // Target the nearest one (closest to screen bottom / paperboy)
  targetHouses.sort(
    (a, b) => Math.abs(a.worldY - street.offset - PB_SCREEN_Y)
           - Math.abs(b.worldY - street.offset - PB_SCREEN_Y),
  );
  const target = targetHouses[0]!;

  // Convert worldY to screenY for the target
  const screenY = CURB_Y + (target.worldY - street.offset);

  street.papers.push({
    x: PB_SCREEN_X,
    y: PB_SCREEN_Y,
    worldY: target.worldY,
    targetX: target.x + HOUSE_W / 2,
    targetY: screenY,
    side,
    t: 0,
  });

  return true;
}

export function checkPaperLandings(
  street: StreetScroll,
  score: number,
): { score: number; sfx: string | null } {
  let newScore = score;
  let newSfx: string | null = null;

  const landed = street.papers.filter(p => p.t >= 1);
  for (const paper of landed) {
    // Find matching house
    for (const house of street.houses) {
      if (house.delivered || house.hit) continue;
      if (house.side !== paper.side) continue;
      // Check proximity in world space
      const dist = Math.abs(house.worldY - paper.worldY);
      const dx = Math.abs(paper.targetX - (house.x + HOUSE_W / 2));
      if (dist < 60 && dx < 50) {
        if (house.subscriber) {
          const perfect = dx < 12;
          newScore += perfect ? 500 : 250;
          newSfx = 'paper-hit';
        } else {
          newScore -= 250;
          newSfx = 'paper-miss';
        }
        house.hit = true;
        house.delivered = true;
        break;
      }
    }
  }

  return { score: newScore, sfx: newSfx };
}
