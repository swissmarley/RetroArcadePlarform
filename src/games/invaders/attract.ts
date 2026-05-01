import type { AttractHandle } from '../../runtime/GameModule.js';
import {
  VIEW_W,
  SHIP_W, SHIP_Y, SHIP_X_MIN, SHIP_X_MAX,
  PLAYER_BULLET_W, PLAYER_BULLET_H, PLAYER_BULLET_SPEED,
  STEP_X, STEP_DROP,
  ALIEN_W, ALIEN_H, ALIEN_STRIDE_X,
  COLS,
  ROW_SCORE,
  alienX, alienY, makeAliens, makeFormation, stepIntervalMs,
  rectsOverlap,
  type Alien, type Bullet, type Formation,
} from './entities.js';
import { drawScene, fitToCanvas, type Scene } from './render.js';

export function makeAttract(canvas: HTMLCanvasElement): AttractHandle {
  let formation: Formation = makeFormation();
  let aliens: Alien[] = makeAliens();
  let shipX = (VIEW_W - SHIP_W) / 2;
  let shipDir: 1 | -1 = 1;
  let bullet: Bullet | null = null;
  let score = 0;
  let stepAccum = 0;
  let shootCooldown = 700;

  function aliveCount(): number {
    let n = 0;
    for (const a of aliens) if (a.alive) n += 1;
    return n;
  }

  function aliveBounds() {
    let minCol = COLS, maxCol = -1;
    for (const a of aliens) {
      if (!a.alive) continue;
      if (a.col < minCol) minCol = a.col;
      if (a.col > maxCol) maxCol = a.col;
    }
    if (maxCol < 0) return null;
    return {
      minX: formation.x + minCol * ALIEN_STRIDE_X,
      maxX: formation.x + maxCol * ALIEN_STRIDE_X + ALIEN_W,
    };
  }

  function step(): void {
    const b = aliveBounds();
    if (!b) {
      formation = makeFormation();
      aliens = makeAliens();
      score = 0;
      return;
    }
    let dir = formation.dir;
    let drop = false;
    if (dir > 0 && b.maxX + STEP_X > VIEW_W - 2) { dir = -1; drop = true; }
    else if (dir < 0 && b.minX - STEP_X < 2) { dir = 1; drop = true; }
    formation = drop
      ? { x: formation.x, y: formation.y + STEP_DROP, dir }
      : { x: formation.x + dir * STEP_X, y: formation.y, dir };
  }

  function targetAlien(): Alien | null {
    let best: Alien | null = null;
    let bestDist = Infinity;
    for (const a of aliens) {
      if (!a.alive) continue;
      const ax = alienX(formation, a) + ALIEN_W / 2;
      const d = Math.abs(ax - (shipX + SHIP_W / 2));
      if (d < bestDist) { bestDist = d; best = a; }
    }
    return best;
  }

  return {
    tick(dtMs: number) {
      const dtSec = dtMs / 1000;

      // ship oscillation
      shipX += shipDir * 60 * dtSec;
      if (shipX <= SHIP_X_MIN) { shipX = SHIP_X_MIN; shipDir = 1; }
      else if (shipX >= SHIP_X_MAX) { shipX = SHIP_X_MAX; shipDir = -1; }

      // formation step
      const interval = stepIntervalMs(aliveCount(), 1);
      stepAccum += dtMs;
      while (stepAccum >= interval) { stepAccum -= interval; step(); }

      // shoot
      shootCooldown -= dtMs;
      if (!bullet && shootCooldown <= 0) {
        bullet = { x: shipX + SHIP_W / 2 - PLAYER_BULLET_W / 2, y: SHIP_Y - PLAYER_BULLET_H };
        shootCooldown = 600;
      }
      if (bullet) {
        const ny = bullet.y - PLAYER_BULLET_SPEED * dtSec;
        if (ny + PLAYER_BULLET_H < 18) {
          bullet = null;
        } else {
          bullet = { x: bullet.x, y: ny };
          // hit-test
          for (const a of aliens) {
            if (!a.alive) continue;
            const ax = alienX(formation, a);
            const ay = alienY(formation, a);
            if (rectsOverlap(bullet.x, bullet.y, PLAYER_BULLET_W, PLAYER_BULLET_H, ax, ay, ALIEN_W, ALIEN_H)) {
              a.alive = false;
              score += ROW_SCORE[a.row] ?? 10;
              bullet = null;
              break;
            }
          }
        }
      }

      // bias the ship roughly toward a target alien once in a while
      const tgt = targetAlien();
      if (tgt) {
        const tx = alienX(formation, tgt) + ALIEN_W / 2;
        if (tx < shipX + 2) shipDir = -1;
        else if (tx > shipX + SHIP_W - 2) shipDir = 1;
      }
    },
    render(ctx) {
      ctx.save();
      fitToCanvas(ctx, canvas.width, canvas.height);
      const scene: Scene = {
        formation,
        aliens,
        shipX,
        shipVisible: true,
        playerBullet: bullet,
        alienBullets: [],
        score,
        lives: 3,
        wave: 1,
        hitFlashOn: false,
        waveClearOn: false,
        gameOver: false,
      };
      drawScene(ctx, scene);
      ctx.restore();
    },
    teardown() {},
  };
}
