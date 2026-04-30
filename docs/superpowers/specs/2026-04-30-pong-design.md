# Pong Cabinet — Design

**Date:** 2026-04-30
**Scope:** Add a playable Pong game module to the retro arcade platform, registered as the `pong` cabinet. Single-player vs CPU, endless rally, score = paddle hits + ACE bonuses, ends on player miss.

## Goals

- Self-contained `GameModule` matching the established Tetris/Breakout pattern (`src/games/<id>/`).
- Plays well with existing controls, audio, scoring, and high-score flow.
- CPU-vs-CPU attract loop in the cabinet thumbnail when focused.

## Non-Goals (YAGNI)

- 2-player local mode.
- First-to-N match / win state. The only end is the player missing.
- Difficulty selection screens.
- Power-ups, multi-ball, court hazards.
- New audio assets — reuse existing `paddle-bounce` / `wall-bounce` / `gameover` / `highscore` SFX.
- Extra `Action` slots — `left/right/a/b` are reserved/ignored.

## Controls

Maps onto the platform's `Action` set:

| Action | Effect |
| --- | --- |
| `up` / `down` | Move player paddle (digital). |
| Analog `axis.y` | Move player paddle (proportional, takes precedence when `\|axis.y\| > 0`). |
| `left` / `right` / `a` / `b` | Reserved; ignored. |
| `start` | Pause (handled by shell). |
| `select`+`start` | Quit (handled by shell). |

Paddle max speed: **320 px/s**. Analog scales linearly to that cap.

## Playfield & Rendering

- Logical viewport: **320×240** (matches Tetris/Breakout, letterboxed by `App` shell).
- Court walls: top wall y=8, bottom wall y=232. Play area height = 224 px.
- Paddles: **4×28 px**. Player at x=8 (cyan `#00f0ff`). CPU at x=308 (magenta `#ff2bd6`).
- Ball: **4×4 px**, white `#ffffff`. One-frame trail at alpha 0.3 for high-speed readability.
- Center net: 12 dashed segments, each 4×8 px, white at alpha 0.5.
- HUD: `8px "Press Start 2P"`, neon-cyan.
  - Top-center: `PLAYER  <score>` (score = hits + ACE bonuses).
  - Top-right (small): `HITS <hits>`.
- Overlays:
  - Serve countdown: large center digits `3`, `2`, `1`, then `GO` for 200 ms.
  - CPU whiff: `ACE!  +5` flash, 600 ms.
  - Game over: `GAME OVER` center, hold ~1500 ms, then `services.exit('gameover', score)`.
- Pause overlay handled by shell, not game.

## Game Model

```ts
type Phase =
  | { kind: 'serving'; countdownMs: number; toward: 'player' | 'cpu' }
  | { kind: 'rallying' }
  | { kind: 'aceFlash'; remainingMs: number }   // brief overlay before re-serve
  | { kind: 'over'; remainingMs: number };

interface Paddle { x: number; y: number; w: 4; h: 28; vy: number }
interface Ball   { x: number; y: number; vx: number; vy: number; speed: number }

paddleL: Paddle      // player
paddleR: Paddle      // cpu
ball: Ball
score: number        // hits + ACE bonuses
hits: number         // raw hit count, drives ramp
phase: Phase
rng: () => number    // injected; seedable for attract / tests
```

### Constants

```ts
COURT_TOP    = 8
COURT_BOTTOM = 232
PADDLE_W     = 4
PADDLE_H     = 28
BALL_SIZE    = 4
PADDLE_MAX_VY    = 320  // px/s
BALL_BASE_SPEED  = 180  // px/s
BALL_SPEED_CAP   = 720  // px/s
BALL_SPEED_PER_HIT = 18 // additive ramp
PADDLE_SPEEDUP   = 1.03 // multiplier per paddle hit
LAUNCH_ANGLE_MIN_DEG = 15
LAUNCH_ANGLE_MAX_DEG = 25
SERVE_COUNTDOWN_MS   = 1000
ACE_FLASH_MS         = 600
GAMEOVER_HOLD_MS     = 1500
```

### Phases

- **`serving`** — paddles still controllable; ball pinned at center (160, 120); countdown overlay shows `3`/`2`/`1`/`GO`. On `countdownMs <= 0`, launch ball: `vx = ±BASE * cos(angle)` toward `toward`, `vy = sign(rng()-0.5) * BASE * sin(angle)`, where `angle ∈ [15°, 25°]` chosen via `rng`. `ball.speed = BALL_BASE_SPEED`. Transition → `rallying`.
- **`rallying`** — see Physics. Exits:
  - Ball x < 0 → `over` (player miss).
  - Ball x > 320 → CPU whiff. `score += 5`, `phase = aceFlash`.
- **`aceFlash`** — overlay only; ball hidden; paddles still controllable. After `ACE_FLASH_MS`, `phase = serving` toward player, `hits` retained, ball speed reset to base.
- **`over`** — freeze ball; show overlay; after `GAMEOVER_HOLD_MS`, `services.exit('gameover', score)`.

## Physics

**Paddle motion.** Player: `axis.y` if `|axis.y| > 0` else digital `up/down` → target velocity in `[-PADDLE_MAX_VY, +PADDLE_MAX_VY]`. Position integrated then clamped so paddle stays inside court (y ∈ [COURT_TOP, COURT_BOTTOM - PADDLE_H]).

**Ball substepping.** Per tick, slice motion into substeps so no single substep moves the ball more than 2 px. This prevents tunneling at 720 px/s through 4-px paddles.

For each substep:
1. Advance ball by substep delta.
2. If `ball.y <= COURT_TOP` or `ball.y + BALL_SIZE >= COURT_BOTTOM`, reflect `vy`, clamp to wall, play `wall-bounce`.
3. Test collision with each paddle (AABB). On hit:
   - Compute `t = ((ballCenterY - paddleCenterY) / (PADDLE_H/2))`, clamp to `[-1, 1]`.
   - New angle = `t * 60°` from horizontal.
   - If hit was on player paddle: `hits++`, `score++` first.
   - `ball.speed = min(BALL_SPEED_CAP, ball.speed * PADDLE_SPEEDUP)`. After a player hit, additionally floor it: `ball.speed = max(ball.speed, BALL_BASE_SPEED + hits * BALL_SPEED_PER_HIT)` (still capped).
   - `vx` flips sign; new `(vx, vy) = speed * (cos(angle) * sign(newVx), sin(angle))`.
   - Snap ball x to paddle face to avoid re-collision.
   - Play `paddle-bounce`.

## CPU AI (`ai.ts`)

**Tracking.** When `vx > 0` (ball moving toward CPU):
- Predict `targetY` by extrapolating ball trajectory through wall reflections to CPU paddle x. Algorithm: walk the ball forward in straight-line segments, reflecting off top/bottom walls at each crossing, until x reaches CPU x; final y is target.
- Move CPU paddle toward `targetY - PADDLE_H/2` at up to `cpuMaxSpeed(hits)`.

When `vx <= 0` (ball moving away): ease CPU toward court center y=120 at half max speed.

**Speed curve.**
```
cpuMaxSpeed(hits) = lerp(0.92, 1.05, clamp(hits/30, 0, 1)) * PADDLE_MAX_VY
```
Early CPU is just under player speed (occasional natural misses possible at sharp angles); by hit 30 it's slightly above.

**Whiff roll.** A `whiffRolled: boolean` flag is reset to `false` on each serve and on each player paddle hit (i.e., once per CPU-bound trip). The first tick where `vx > 0` and ball x crosses 200 with `whiffRolled === false`, set `whiffRolled = true` and roll: if `rng() < whiffChance(hits)`, set `cpuWhiffing = true`. While `cpuWhiffing`, CPU paddle holds position (does not track). `cpuWhiffing` clears when the rally ends (player miss, CPU whiff scored, or new serve).

```
whiffChance(hits) = max(0, 0.04 - hits * 0.001)   // ~4% at hit 0, 0 by hit 40
```

## Audio

Reuses existing `SfxName` values — no additions:

- `paddle-bounce` — on paddle hit (player or CPU).
- `wall-bounce` — on top/bottom wall reflection.
- `gameover` — when entering `over` phase.
- `highscore` — fired by shell's high-score flow on qualifying score.

Ambient: not used.

## Attract Loop (`attract.ts`)

`makeAttract(canvas)` returns an `AttractHandle`:

- Self-contained mini-sim. Both paddles perfect-track ball Y with capped speed (`PADDLE_MAX_VY`).
- Fixed mid-tier ball speed (e.g., 280 px/s). No difficulty ramp, no whiff roll.
- If a paddle still misses (rare; sharp-angle case), ball respawns from center toward the side that just scored, no countdown.
- Renders court + paddles + ball. **No HUD, no overlays, no score.**
- Uses an injected/seeded RNG so the attract loop is deterministic per mount.

## Shell Integration

- [src/shell/App.ts:18](src/shell/App.ts:18) — change `{ id: 'pong', ..., locked: true }` to `locked: false`.
- [src/shell/App.ts:24](src/shell/App.ts:24) — add `pong` to the `GAMES` map alongside `breakout` and `tetris`.
- [src/shell/App.ts:13](src/shell/App.ts:13) — add `import pong from '../games/pong/index.js';`.
- Thumbnail already present in [src/shell/cabinet/thumbnails.ts](src/shell/cabinet/thumbnails.ts) — no change.

## File Layout

```
src/games/pong/
  index.ts        // GameModule + PongInstance (phase machine, tick, render dispatch, teardown)
  entities.ts     // Paddle, Ball types; reflectOffPaddle; advanceBallSubstepped; clampPaddle
  ai.ts           // predictBallY, cpuMaxSpeed, whiffChance
  render.ts       // drawScene(ctx, scene), fitToCanvas
  attract.ts      // makeAttract(canvas) → AttractHandle
```

`PongInstance` owns state and the phase machine. Pure functions (physics, AI, rendering) live in their respective files and take state as input — keeps the instance file focused on orchestration and easy to read in one screen.

## Testing

Vitest unit tests under `tests/` (mirroring existing layout):

- **`tests/games/pong/entities.test.ts`**
  - `reflectOffPaddle`: `t = 0` → angle 0 (horizontal). `t = +1` → angle +60°. `t = -1` → angle −60°. `t = 1.5` clamps to +60°.
  - Speedup multiplier applied; ball speed honors `BALL_SPEED_CAP`.
  - Tunneling: a ball at `(310, 120)` with `vx = 600, vy = 0` over `dt = 1/60 s` still registers a collision with a CPU paddle at x=308 (advance through substeps).
- **`tests/games/pong/ai.test.ts`**
  - `predictBallY` with no walls in path returns straight-line target.
  - `predictBallY` with one top-wall reflection returns the reflected target.
  - `cpuMaxSpeed(0)` < `PADDLE_MAX_VY`; `cpuMaxSpeed(30)` > `PADDLE_MAX_VY`.
  - `whiffChance(0) ≈ 0.04`; `whiffChance(40) === 0`.
- **`tests/games/pong/instance.test.ts`** (uses a mock `Services` and a seeded RNG)
  - Serve countdown of `SERVE_COUNTDOWN_MS` advances to `rallying` and launches ball with `|vx| > 0` in expected direction.
  - Ball exits left side → phase becomes `over`; after `GAMEOVER_HOLD_MS` the mock's `exit('gameover', score)` is called with the accumulated score.
  - Ball exits right side → score += 5, phase becomes `aceFlash`, then `serving` toward player.
  - Player paddle hit increments `hits` and `score` by 1, plays `paddle-bounce`.

## Open Questions

None.
