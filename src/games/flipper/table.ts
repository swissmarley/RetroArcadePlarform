import {
  PF_W, PF_H,
  FLIPPER_LEN, FLIPPER_REST_DEG, FLIPPER_ACTIVE_DEG,
  type Fixtures, type Flipper,
} from './entities.js';

const deg = (d: number) => (d * Math.PI) / 180;

export function buildFlippers(): { left: Flipper; right: Flipper } {
  const flipperY = PF_H - 50;
  const drainGap = 70;
  const leftPivotX  = PF_W / 2 - drainGap / 2 - FLIPPER_LEN * Math.cos(deg(FLIPPER_REST_DEG));
  const rightPivotX = PF_W / 2 + drainGap / 2 + FLIPPER_LEN * Math.cos(deg(FLIPPER_REST_DEG));

  return {
    left: {
      pivot: { x: leftPivotX, y: flipperY },
      side: 'left',
      angleRad: deg(FLIPPER_REST_DEG),
      angVel: 0,
      restAngleRad: deg(FLIPPER_REST_DEG),
      activeAngleRad: -deg(FLIPPER_ACTIVE_DEG),
      held: false,
    },
    right: {
      pivot: { x: rightPivotX, y: flipperY },
      side: 'right',
      angleRad: Math.PI - deg(FLIPPER_REST_DEG),
      angVel: 0,
      restAngleRad: Math.PI - deg(FLIPPER_REST_DEG),
      activeAngleRad: Math.PI + deg(FLIPPER_ACTIVE_DEG),
      held: false,
    },
  };
}

export function buildFixtures(): Fixtures {
  const wallR = 0.4;
  const w = PF_W;
  const h = PF_H;
  const top = 0;

  const shooterLaneX = w - 22;
  const shooterTopY = 90;

  const staticSegments = [
    // Bottom: leave drain gap ~70px wide centred
    { a: { x: 0, y: h }, b: { x: w / 2 - 35, y: h - 30 }, restitution: wallR },
    { a: { x: w / 2 - 35, y: h - 30 }, b: { x: w / 2 - 35, y: h - 80 }, restitution: wallR },
    { a: { x: w / 2 + 35, y: h - 80 }, b: { x: w / 2 + 35, y: h - 30 }, restitution: wallR },
    { a: { x: w / 2 + 35, y: h - 30 }, b: { x: w, y: h }, restitution: wallR },

    // Outlane / inlane separators (left)
    { a: { x: 12, y: h }, b: { x: 12, y: h - 110 }, restitution: wallR },
    { a: { x: 60, y: h - 80 }, b: { x: 60, y: h - 130 }, restitution: wallR },

    // Outlane / inlane separators (right) — inboard of shooter
    { a: { x: shooterLaneX - 6, y: h }, b: { x: shooterLaneX - 6, y: h - 110 }, restitution: wallR },
    { a: { x: w - 60, y: h - 80 }, b: { x: w - 60, y: h - 130 }, restitution: wallR },

    // Left wall (with top arch chamfer)
    { a: { x: 0, y: h - 110 }, b: { x: 0, y: 60 }, restitution: wallR },
    { a: { x: 0, y: 60 }, b: { x: 60, y: top + 8 }, restitution: wallR },

    // Top
    { a: { x: 60, y: top + 8 }, b: { x: w - 60, y: top + 8 }, restitution: wallR },

    // Right wall + shooter cap (full height of playfield)
    { a: { x: w - 60, y: top + 8 }, b: { x: w, y: 60 }, restitution: wallR },
    { a: { x: w, y: 60 }, b: { x: w, y: h }, restitution: wallR },

    // Shooter lane interior (left wall of the shooter, full height down to the floor)
    { a: { x: shooterLaneX, y: h }, b: { x: shooterLaneX, y: shooterTopY }, restitution: wallR },
    { a: { x: shooterLaneX, y: shooterTopY }, b: { x: shooterLaneX - 30, y: shooterTopY - 20 }, restitution: wallR },

    // Floor of the shooter lane — keeps the ball from falling out the bottom
    { a: { x: shooterLaneX, y: h - 4 }, b: { x: w, y: h - 4 }, restitution: wallR },
  ];

  return {
    staticSegments,
    popBumpers: [
      { id: 0, pos: { x: w * 0.32, y: 110 }, radius: 14, lit: 'on', flashUntilMs: 0 },
      { id: 1, pos: { x: w * 0.50, y: 90 },  radius: 14, lit: 'on', flashUntilMs: 0 },
      { id: 2, pos: { x: w * 0.68, y: 110 }, radius: 14, lit: 'on', flashUntilMs: 0 },
    ],
    slingshots: [
      {
        id: 0,
        a: { x: 60,  y: h - 130 },
        b: { x: 110, y: h - 80 },
        normal: { x: 1, y: -1 },
        lit: 'on', flashUntilMs: 0,
      },
      {
        id: 1,
        a: { x: w - 110, y: h - 80 },
        b: { x: w - 60,  y: h - 130 },
        normal: { x: -1, y: -1 },
        lit: 'on', flashUntilMs: 0,
      },
    ],
    dropTargets: [
      { id: 0, a: { x: w * 0.30, y: 220 }, b: { x: w * 0.30 + 30, y: 220 }, down: false },
      { id: 1, a: { x: w * 0.45, y: 220 }, b: { x: w * 0.45 + 30, y: 220 }, down: false },
      { id: 2, a: { x: w * 0.60, y: 220 }, b: { x: w * 0.60 + 30, y: 220 }, down: false },
    ],
    spinner: {
      id: 0,
      pivot: { x: 50, y: 180 },
      halfLen: 12,
      angleRad: 0,
      angVel: 0,
    },
    rolloverLanes: [
      { id: 0, letter: 'B', trigger: { a: { x: 75,  y: 30 }, b: { x: 95,  y: 30 } }, lit: 'off' },
      { id: 1, letter: 'O', trigger: { a: { x: 105, y: 30 }, b: { x: 125, y: 30 } }, lit: 'off' },
      { id: 2, letter: 'N', trigger: { a: { x: 135, y: 30 }, b: { x: 155, y: 30 } }, lit: 'off' },
      { id: 3, letter: 'U', trigger: { a: { x: 165, y: 30 }, b: { x: 185, y: 30 } }, lit: 'off' },
    ],
    inlanes: [
      { side: 'left',  trigger: { a: { x: 30, y: h - 100 }, b: { x: 55, y: h - 100 } } },
      { side: 'right', trigger: { a: { x: w - 55, y: h - 100 }, b: { x: w - 30, y: h - 100 } } },
    ],
    orbit: { trigger: { a: { x: w * 0.50, y: 20 }, b: { x: w * 0.50, y: 40 } } },
    saucer: {
      pos: { x: w - 60, y: 130 },
      radius: 10,
      capturing: false,
      captureUntilMs: 0,
    },
  };
}
