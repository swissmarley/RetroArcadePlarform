import type {
  House, Obstacle, StreetScroll,
} from './entities.js';
import {
  STREET_LEFT, STREET_RIGHT,
  HOUSE_W, OBSTACLE_DEFS, CANVAS_H,
  PB_SCREEN_Y,
  worldYToScreen,
} from './entities.js';
import type { ObstacleType } from './entities.js';

const HOUSE_COLORS = ['#c0392b', '#2980b9', '#8e44ad', '#e67e22', '#1abc9c', '#f1c40f'];
const SPAWN_AHEAD = 300;

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!;
}

export function createStreet(): StreetScroll {
  return {
    offset: 0,
    houses: [],
    obstacles: [],
    papers: [],
    nextHouseY: 200,
    nextObstacleY: 600,
    obstacleInterval: 500,
  };
}

function spawnHouse(worldY: number, difficulty: number): House {
  const side = Math.random() < 0.5 ? 'left' : 'right';
  const nonSubChance = 0.2 + difficulty * 0.4;
  const subscriber = Math.random() > nonSubChance;
  // House body is 60px wide; sidewalks are exactly 60px wide
  // (left 20-80, right 560-620). Lock x to the sidewalk edge so the
  // body cannot spill into the street or past the canvas.
  const x = side === 'left' ? 20 : 560;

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
  const available = Object.values(OBSTACLE_DEFS).filter(
    def => unlocked.has(def.type),
  );
  if (available.length === 0) {
    available.push(OBSTACLE_DEFS.tire);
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

  // Obstacles bounce horizontally if they have non-zero speed; static
  // obstacles (manholes) sit on a fixed road position and only scroll vertically.
  for (const o of street.obstacles) {
    if (o.dx === 0) continue;
    o.x += o.dx * dtMs;
    if (o.x < STREET_LEFT + 4 || o.x > STREET_RIGHT - 24) {
      o.dx *= -1;
      o.x = Math.max(STREET_LEFT + 4, Math.min(STREET_RIGHT - 24, o.x));
    }
  }

  // Advance paper flight timers (screen position computed in render)
  for (const p of street.papers) {
    p.t = Math.min(1, p.t + 0.004 * dtMs);
  }

  // Cull entities that have scrolled past the player off the bottom of the
  // screen. With the forward-facing camera, entities enter at the horizon and
  // scroll downward; we keep a small buffer beyond the canvas to avoid popping.
  street.houses = street.houses.filter(h => {
    const sy = worldYToScreen(h.worldY, street.offset);
    return sy < CANVAS_H + HOUSE_W;
  });
  street.obstacles = street.obstacles.filter(o => {
    const sy = worldYToScreen(o.worldY, street.offset);
    return sy < CANVAS_H + 40;
  });
  // Spawn new houses ahead of camera
  const spawnAhead = street.offset + SPAWN_AHEAD;
  while (street.nextHouseY < spawnAhead) {
    const house = spawnHouse(street.nextHouseY, difficulty);
    street.houses.push(house);
    street.nextHouseY += 80 + Math.random() * 60;
  }

  // Spawn obstacles ahead of camera
  while (street.nextObstacleY < spawnAhead) {
    const obs = spawnObstacle(street.nextObstacleY, difficulty, unlockedObstacles);
    street.obstacles.push(obs);
    const interval = street.obstacleInterval * (1 - difficulty * 0.6);
    street.nextObstacleY += interval + Math.random() * 100;
  }
}

export function throwPaper(
  street: StreetScroll,
  side: 'left' | 'right',
  _paperboyX: number,
): boolean {
  const targetHouses = street.houses.filter(
    h => h.side === side && !h.delivered,
  );

  if (targetHouses.length === 0) return true;

  // Target the nearest house (closest to the paperboy on screen).
  targetHouses.sort(
    (a, b) => Math.abs(worldYToScreen(a.worldY, street.offset) - PB_SCREEN_Y)
           - Math.abs(worldYToScreen(b.worldY, street.offset) - PB_SCREEN_Y),
  );
  const target = targetHouses[0]!;

  street.papers.push({
    worldX: target.x + HOUSE_W / 2,
    worldY: target.worldY,
    side,
    t: 0,
  });

  return true;
}

export function checkPaperLandings(
  street: StreetScroll,
  score: number,
): { score: number; sfx: string | null; subscriberDeliveries: number } {
  let newScore = score;
  let newSfx: string | null = null;
  let subscriberDeliveries = 0;

  // Process papers that have finished their flight arc
  const stillFlying: typeof street.papers = [];
  for (const paper of street.papers) {
    if (paper.t < 1) {
      stillFlying.push(paper);
      continue;
    }

    // Find matching house
    for (const house of street.houses) {
      if (house.delivered || house.hit) continue;
      if (house.side !== paper.side) continue;
      const dist = Math.abs(house.worldY - paper.worldY);
      const dx = Math.abs(paper.worldX - (house.x + HOUSE_W / 2));
      if (dist < 60 && dx < 50) {
        if (house.subscriber) {
          const perfect = dx < 12;
          newScore += perfect ? 500 : 250;
          newSfx = 'paper-hit';
          subscriberDeliveries++;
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
  street.papers = stillFlying;

  return { score: newScore, sfx: newSfx, subscriberDeliveries };
}
