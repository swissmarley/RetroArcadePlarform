# Retro Flipper — Design Spec

**Date:** 2026-05-07
**Module ID:** `flipper`
**Era reference:** Williams / Bally solid-state pinball (early-to-mid 1980s) — Black Knight, Centaur, Firepower
**Goal:** Add a pinball ("flipper") game to the Retro Arcade Platform that captures the look, sound, and *feel* of a Williams/Bally solid-state machine, with multiball and authentic flipper physics.

---

## 1. Scope

### In scope (v1)
- Single original table (no trademarked artwork or rule reproductions)
- 2 flippers, plunger lane with skill shot
- 3 pop bumpers in a triangle, 2 slingshots
- 3-target drop-target bank with bonus-multiplier ramp
- 1 spinner
- Top orbit lane that lights LOCK
- 4 top rollover lanes spelling B-O-N-U-S
- Lock saucer + 2-ball lock → 3-ball multiball with jackpot
- Tilt warning + tilt penalty (rolling-magnitude nudge meter)
- 3 balls per game, end-of-ball bonus countdown, persistent multiplier
- DMD-style score panel (score, ball #, multiplier, status messages)
- Attract loop for the cabinet carousel
- High-score submission via existing platform services

### Out of scope (deferred)
- Ramp / wireform shot
- Extra ball award
- Match bonus on game over
- Multiple tables
- Custom keybindings UI

---

## 2. Architecture

New module at `src/games/flipper/`, mirroring `frogger/` and `breakout/`:

```
src/games/flipper/
  index.ts        // GameModule + GameInstance (lifecycle, lives, score wiring)
  entities.ts     // GameState, Ball, Flipper, fixture types, constants
  table.ts        // Static table geometry (segments, arcs, fixture positions)
  physics.ts      // Ball integration + swept collisions
  flippers.ts     // Flipper kinematics + ball impulse on contact
  rules.ts        // Score events, drop-target progress, multiball lock, bonus, tilt
  render.ts       // Playfield, fixtures, lights, balls, DMD panel, plunger
  attract.ts      // Demo loop driven by a recorded input track
```

Touch-points outside the module:
1. `src/shell/App.ts` — register the module in the games list
2. `src/shell/cabinet/thumbnails.ts` — add procedural thumbnail
3. `src/runtime/GameModule.ts` — extend `SfxName` union with pinball SFX names
4. `src/audio/ChiptuneAudio.ts` — add synthesised SFX for the new names
5. `tests/games/flipper/` — unit tests mirroring `tests/games/paperboy/`

Persistence (`services.scores`) is reused unchanged.

---

## 3. Controls

Mapping uses the platform `Action` enum (`left/right/up/down/a/b/start/select`):

| Input              | Action                                                |
|--------------------|-------------------------------------------------------|
| `left arrow`       | Left flipper (held = active angle)                    |
| `right arrow`      | Right flipper (held = active angle)                   |
| `down`             | Plunger pull while held; release fires                |
| `a`                | Nudge left (impulse + tilt-meter contribution)        |
| `b`                | Nudge right (impulse + tilt-meter contribution)       |
| `up`               | Nudge forward (small upfield assist; counts toward tilt) |
| `start`            | Pause / resume / start next ball                      |
| `select`           | Quit to cabinet                                       |

Plunger charges over ~1.2 s with a small randomised ceiling so skill-shot timing requires *feel*, not pixel-perfect hold time. Releases below 25 % charge produce a dribble.

---

## 4. Table Layout

The platform canvas is 640 × 480 landscape. Pinball needs a portrait playfield, so the table is rendered as a centred portrait inset with cabinet-style sidebars (matching how a Williams cabinet looks from above):

- **DMD strip (top)** — 640 × 56 px, score / ball # / multiplier / status messages
- **Playfield (centred)** — 360 × 424 px portrait inset (`PF_X = 140, PF_Y = 56`)
- **Left bezel (140 × 424 px)** — decorative cabinet trim, BONUS letters indicator, drop-target progress lights
- **Right bezel (140 × 424 px)** — plunger gauge, ball-in-play indicator, nudge / tilt meter, controls hint

All fixture coordinates in `table.ts` are expressed in *playfield-local* coordinates (origin at `PF_X, PF_Y`). The renderer translates by that offset; physics works in playfield-local space and never needs to know about the bezels.

Sketch (playfield-local, origin top-left of the 360 × 424 inset):

```
   ┌─────────── DMD panel (score / ball / mult / messages) ─────────┐
   ├──────────────────────────────────────────────────────────────┤
   │ ↻ orbit lane (top arc)                                          │
   │ ┌──── top arch ────┐         ▲ rollover lanes B O N U S          │
   │ │   ◯  ◯  ◯        │         │                                  │
   │ │  pop bumpers     │         │                                  │
   │ │   (triangle)     │      ╔═╗ lock saucer                       │
   │ └──────────────────┘      ╚═╝                                   │
   │       │ spinner ✶                                                │
   │                                                                 │
   │   ▭ ▭ ▭   drop-target bank (3)                                  │
   │                                                                 │
   │ ╲ slingshot               slingshot ╱                            │
   │  ╲                                  ╱                            │
   │   ╲   left flipper          right  ╱                            │
   │    ◣═══════                ═══════◢                              │
   │  outlane │ inlane          inlane │ outlane          [plunger]   │
   └──────────┴────────────────────────┴──────────────────────────────┘
```

### Fixtures (constants in `table.ts`)

| Fixture          | Count | Score                                    | Side effect                               |
|------------------|-------|------------------------------------------|-------------------------------------------|
| Pop bumper       | 3     | 100 pts/hit                              | Kicker impulse (capped, speed-aware)      |
| Slingshot        | 2     | 10 pts/hit                               | Horizontal kick away from rubber          |
| Drop target      | 3     | 500 pts each, 5,000 bank-clear           | Multiplier ramp; bank resets              |
| Spinner          | 1     | 100 pts/rotation while spinning          | —                                         |
| Orbit lane       | 1     | 2,000 pts/orbit                          | Lights LOCK after 3 orbits (then 2)       |
| Rollover lane    | 4     | 500 pts/lane                             | Lights one of B-O-N-U-S; advances bonus   |
| Lock saucer      | 1     | 1,000 pts/lock                           | Captures 1 s, ejects; 2 locks → multiball |
| Inlane           | 2     | 1,000 pts                                | Lights next bonus letter                  |
| Outlane          | 2     | 0                                        | Drain                                     |

Each fixture has a `lit | unlit | flashing` state used by both renderer and rules.

---

## 5. Physics

### Primitives
The ball is a circle. Everything it can hit is one of:
- **Line segment** — walls, lane guides, slingshot edges
- **Circle** — pop bumper bodies, posts, lock-saucer rim
- **Rotating segment** — flipper (segment pivoting around an end-point)

### Integration loop
Per frame:
1. Apply gravity + damping (drag + rolling friction below threshold)
2. Substep `N` times (`N=4` baseline, up to `8` adaptive when `|v| > V_HIGH`)
3. Per substep: swept-circle test against every primitive, take earliest TOI, resolve, advance remaining time
4. Resolve ball-vs-ball collisions (equal-mass elastic) at end of substep

### Continuous collision
Swept-circle / swept-segment (Minkowski-expanded segment) and swept-circle / circle (quadratic in *t*). Earliest valid TOI wins. This eliminates tunneling at flipper-shot speeds (~1500 px/s) past 1-px posts.

### Flipper-vs-ball (live transfer)
At contact point `p`:
- `v_surface = ω × (p − pivot)`
- Decompose `v_ball − v_surface` into normal `n̂` and tangent `t̂`
- Reflect normal component with restitution `e_flip ≈ 0.55`
- Blend tangential component toward `v_surface · t̂` by friction `μ_flip ≈ 0.35`
- Add the surface velocity back

Result: rising flipper hits propel the ball upfield with realistic launch angle; held flipper cradles the ball; falling flipper produces drop-catch behaviour; late flips give backhand shots.

### Bumper / slingshot kicker
On contact:
- Reflect with restitution `e_bump ≈ 0.7`
- Add outward impulse `K(speed) = K_max · clamp(1 − speed/V_REF, 0, 1)`
- For slingshots, clamp the impulse direction so the ball is always pushed roughly upfield (no self-trapping bounces)

### Damping
- Quadratic air drag: `a_drag = −c_d · |v| · v`, with `c_d` tuned so a free flipper shot decelerates ~10 % per traversal
- Rolling friction below `V_ROLL ≈ 30 px/s`: linear deceleration so the ball settles in cradles instead of jittering

### Cradle clamp
While a ball is in sustained contact (≥ 2 substeps) with a held flipper at `|v| < V_CRADLE`, lock the ball's velocity to the flipper's surface velocity at the contact point. Prevents micro-penetration buzz.

### Nudge
Each nudge press:
- Adds an impulse `(±I_x, ±I_y)` to every active ball
- Adds a one-frame visual offset to the playfield render
- Adds `|impulse|` to a rolling 800-ms tilt meter

Tilt meter:
- `> T_WARN` → DMD flashes "DANGER", flippers still live
- `> T_TILT` → "TILT": flippers go dead until ball drains; bonus is forfeited

### Plunger
- Hold `down` to charge over `~1200 ms` toward a randomised ceiling (`90 % – 100 %`)
- Release fires `v_y = −V_PLUNGER · charge`
- Charge `< 25 %` → dribble (ball returns down shooter lane)
- Skill-shot band: charge in `[0.85, 0.95]` routes the ball through the top rollover lanes via the shooter exit angle

---

## 6. Rules

### Game flow
1. Start: 3 balls, score 0, multiplier ×1, all lights unlit
2. Each ball:
   - Ball auto-loaded into shooter lane
   - Player plunges; play continues until drain
   - End-of-ball bonus = (BONUS letters lit + drop-bank-clears this ball) × multiplier × 1,000; counted down on DMD
3. Game over after 3 drains → `services.exit('gameover', score)`; high-score entry handled by host

### Multiplier ramp
Drop-target bank cleared 1× → ×2, 2× → ×3, 3+ → ×5 (capped). Persists across balls.

### Lock & multiball
- 1st lock requires 3 orbits, 2nd lock requires 2 orbits
- LOCK lit → next saucer entry captures the ball for 1 s, then ejects it (counts as a lock)
- After 2 locks: multiball — both locked balls plus a fresh plunged ball spawn on the playfield (3 balls active)
- Jackpot: while multiball is active, drop-bank clear scores 25,000 pts
- Multiball ends when only 1 ball remains

### Tilt
- Rolling 800 ms sum of nudge magnitudes
- `T_WARN` ≈ value of one full nudge press
- `T_TILT` ≈ value of three nudges within the window

### Skill shot
- Charge release in `[0.85, 0.95]` on first ball of the game only → `+5,000 pts` if ball clears all 4 top rollovers without leaving the orbit

---

## 7. Score Event Stream

`rules.ts` emits a flat stream of events:

```ts
type ScoreEvent =
  | { type: 'bumper' | 'slingshot' | 'spinner' | 'drop-target'
       | 'rollover' | 'inlane' | 'orbit' | 'saucer-lock' | 'jackpot'
       | 'skill-shot' | 'bonus-tick';
       points: number; position: Vec2 }
  | { type: 'tilt-warn' | 'tilt' | 'multiball-start' | 'multiball-end'
       | 'ball-lost' | 'game-over' };
```

`render.ts` consumes events to spawn floating score numbers and lamp flashes; `index.ts` routes them to `services.audio.play()`. Rules code never touches audio or rendering.

---

## 8. Audio

Extend `SfxName` in `runtime/GameModule.ts`:
```
'flipper' | 'bumper' | 'slingshot' | 'drop-target' | 'spinner'
| 'lock-saucer' | 'multiball-start' | 'jackpot'
| 'tilt-warning' | 'tilt' | 'plunger-release' | 'bonus-count'
```

Each gets a synthesised waveform in `audio/ChiptuneAudio.ts`:
- Solenoid hits (`bumper`, `slingshot`, `drop-target`): short square pulse + noise burst
- `flipper`: very short low-square thud
- `spinner`: rapid pitched click train
- `multiball-start`: rising arpeggio
- `tilt`: descending detuned-square slide
- `bonus-count`: stepped pitch tick per 1,000 pts

---

## 9. Attract Mode

`attract.ts` exposes the standard `AttractHandle` and runs a deterministic 25-second loop:
1. Plunge with skill-shot strength
2. Hits the pop bumper trio
3. Clears the drop-target bank (multiplier → ×2)
4. Two orbits → first lock
5. Two more orbits → second lock → MULTIBALL
6. Brief multiball, jackpot fires, balls drain
7. DMD shows "INSERT COIN — 1 PLAYER"

Implemented by feeding a pre-recorded input track (`{tMs, action}` pairs) into the same `physics.ts` and `rules.ts` used in real play. Same pattern as `frogger/attract.ts`.

---

## 10. Cabinet Integration

1. `src/shell/App.ts` — add `flipper` module to the registered games list (positioning per existing alphabetical / lineup convention)
2. `src/shell/cabinet/thumbnails.ts` — procedural thumbnail: dark playfield with two angled flipper bars and a glowing ball above
3. No changes needed to carousel, transitions, high-score entry, or persistence

---

## 11. Testing

Unit tests under `tests/games/flipper/`:

- `physics.test.ts`
  - Swept-circle vs segment: head-on, glancing, no-hit cases produce correct TOI
  - No tunneling: ball at `v = 2000 px/s` against a 1-px wall always collides
  - Reflection preserves speed at `e=1`; loses expected fraction at `e<1`
  - Quadratic drag reduces speed monotonically
- `flippers.test.ts`
  - Stationary ball above a swinging flipper exits with `v_y < 0` (upfield)
  - Cradle clamp: ball + held flipper converges to surface velocity within 3 substeps without oscillation
  - Backhand: late flip from cradle reaches a target Y in a fixture-test geometry
- `rules.test.ts`
  - Bank completion advances multiplier through ×2 → ×3 → ×5 (capped)
  - Saucer lock requires N orbits then ejects after exactly 1 s
  - Tilt meter: `n` nudges within window crosses warn then tilt thresholds
  - Bonus countdown emits expected number of `bonus-tick` events totalling expected score
- `index.test.ts`
  - Game-over after 3 drains; high-score path invoked when qualifying
  - Multiball ends when ball count drops to 1
  - Pause / resume / quit lifecycle

Tests operate on pure state (no canvas), seeded RNG for the plunger ceiling.

---

## 12. Risks & Mitigations

| Risk                                        | Mitigation                                                                 |
|---------------------------------------------|----------------------------------------------------------------------------|
| Flipper feel "off" — feels like a 2D ball   | Tangential-transfer model + cradle clamp + tuning pass against test geometry |
| Tunneling on hard shots                     | Swept collisions + adaptive substep count                                  |
| Tilt threshold too strict / lenient         | Expose `T_WARN`/`T_TILT` as constants in `entities.ts`; tune from playtests |
| Multiball physics instability               | Ball-ball collision uses standard equal-mass elastic; max balls = 3        |
| Attract loop diverges over time (FP drift)  | Deterministic fixed-step integration; recorded track replays cleanly       |

---

## 13. Acceptance Criteria

- Flipper game launches from cabinet, plays a full 3-ball game, returns to cabinet on game over.
- Hard flipper shot at any angle never tunnels through walls, posts, or fixtures.
- Live catch, drop catch, and backhand shots are all reproducible by a competent player.
- Drop-target bank clears advance multiplier; multiplier persists across balls.
- 2 saucer locks start a 3-ball multiball; jackpot fires; multiball ends at 1 ball.
- 3 nudges within 800 ms triggers TILT; flippers go dead until drain.
- Skill-shot band on first ball awards 5,000 pts.
- High-score entry triggers when score qualifies.
- Attract loop runs cleanly for ≥ 5 minutes without state divergence.
- All unit tests pass; `npm run typecheck` and `npm run build` succeed.
