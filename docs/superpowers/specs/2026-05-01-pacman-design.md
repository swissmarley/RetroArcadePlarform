# Pacman Cabinet — Design

**Status:** approved 2026-05-01
**Scope:** Gameplay-faithful arcade Pacman (full canonical AI / speed / cornering / fruit / Elroy / dot-counter release). No intermissions. No 256th-level kill screen.
**Visual style:** Hybrid — neon-vector maze and dots; pixel-faithful character sprites (Pac, ghosts, fruit).

## 1. Architecture & module layout

`src/games/pacman/` follows the established cabinet pattern (single-purpose files, pure helpers separated from the instance).

| File | Purpose |
|------|---------|
| `maze.ts` | Classic 28×31 layout as a text grid. Tile codes (WALL / DOT / PELLET / EMPTY / DOOR / TUNNEL). Intersection lookup, ghost-house geometry, scatter-corner targets, tunnel wrap row. |
| `entities.ts` | Shared types (`Tile`, `Dir`, `Pac`, `Ghost`, `Vec`) and pure helpers (tile↔pixel, distance², dir-vector, rectsOverlap, opposite-dir). |
| `pac.ts` | Pac state, tile-grid movement with sub-tile float position, input-buffered next direction, cornering (pre-turn within ½ tile of intersection). |
| `ghost.ts` | Per-ghost AI: target functions for Blinky / Pinky / Inky / Clyde (including Pinky's up-direction overflow bug and Inky's Blinky-vector trick). Choose-direction-at-intersection rule (no reverse, min Euclidean distance², N>L>D>R tie-break). Mode-driven behavior (scatter / chase / frightened / eaten). House exit + return path. |
| `phase.ts` | Scatter/chase schedule per level. Frightened overlay timer. Mode-change reversal trigger. |
| `level.ts` | Per-level config table: pac speed %, ghost speeds %, frightened ms, frightened-flash count, fruit type+score, Elroy thresholds & speedups, Inky/Clyde release dot counts. |
| `pickups.ts` | Dot/pellet eating, fruit spawn timing (70 / 170 dots), fruit type by level, ghost-chain bonus 200/400/800/1600, extra-life award at 10 000. |
| `sprites.ts` | Pixel sprite frames as small 2D arrays: Pac open/half/closed × 4 dirs, ghost body × 2 frames × 4 dirs, frightened body × 2 frames + flash variant, eyes × 4 dirs, 8 fruit sprites. |
| `render.ts` | Neon-vector maze (rounded double-line walls with glow, pre-baked offscreen), dots & pellets, sprite renderer (nearest-neighbor 2× scaled), HUD, state overlays. |
| `attract.ts` | ~6 s scripted demo: Pac chomps a row of dots, Blinky catches him, "PACMAN" wordmark. Returns an `AttractHandle`. |
| `index.ts` | `PacmanInstance` orchestrating the main loop with a top-level phase machine: `ready` → `playing` → (`pacEaten` → `respawning`) | `levelClear` → `playing(next)` | `over`. Handles 1 s ghost-eat freeze, ~1.6 s death animation, READY hold, level-up reset. |

Estimated ~1800–2400 LOC across these files.

## 2. Gameplay logic

### 2.1 Coordinate system
Tile grid 28×31, tile size = 8 view units, maze view 224×248. All movement uses sub-tile float position; tile = `floor(pos / 8)`. Pac's hitbox for dot pickup is his tile center.

### 2.2 Movement & cornering
Pac and ghosts move at speed = `BASE × pct(level)` view-units/sec.
Pac stores `dir` (current) and `wantDir` (input-buffered). Each frame, if `wantDir` is perpendicular to `dir` and the cell ahead-in-`wantDir` is not a wall, Pac may pre-turn within ±4 view-units of the intersection center (the "cut corner" feel). Ghosts cannot pre-turn.

### 2.3 Ghost decision rule
A ghost picks its next direction *one tile before* an intersection. Considers the 4 dirs minus reverse minus walls. Picks the one whose resulting tile minimizes squared Euclidean distance to its current target tile. Tie-break order: up, left, down, right.
Frightened mode replaces the rule with a deterministic pseudo-random (RNG-seeded) pick among legal non-reverse dirs.

### 2.4 Targeting (canonical)
- **Blinky:** `pacTile`.
- **Pinky:** `pacTile + 4·pacDir`. When `pacDir == up`, also subtract 4 in x (the documented overflow bug).
- **Inky:** let `P = pacTile + 2·pacDir` (with up-bug as Pinky). Vector from Blinky's tile through P, doubled → `B + 2·(P − B)`.
- **Clyde:** if `|pacTile − clydeTile| > 8` tiles, target = pacTile; else target = his scatter corner (bottom-left).
- **Scatter corners:** Blinky top-right, Pinky top-left, Inky bottom-right, Clyde bottom-left (off-map).

### 2.5 Mode schedule
Per-level scatter/chase schedule. Level 1: scatter 7s → chase 20s → scatter 7s → chase 20s → scatter 5s → chase 20s → scatter 5s → chase∞. L2–4: tightened scatters per dossier. L5+: collapsed schedule.
On every scatter↔chase transition, all non-eaten / non-frightened ghosts reverse instantly.

### 2.6 Frightened
Triggered by power pellet. Duration & flash count from level table (L1: 6 s + 5 flashes; tapers to 0 at L19+).
All non-eaten ghosts reverse and switch to frightened (slow + random). Eating one pauses the world ~1 s, freezes everything else, awards 200/400/800/1600 in chain, switches that ghost to `eaten` (eyes-only sprite, fast, targets house door tile). On reaching house, returns to its idle position then re-emerges per current global mode.

### 2.7 House exit logic
Each ghost has a personal dot counter (or uses the global counter post-death). Per-level release thresholds: Pinky=0 always; Inky 30 (L1) / 0 (L2+); Clyde 60 (L1) / 50 (L2) / 0 (L3+). Blinky starts outside.
After Pac death, the per-ghost counters pause and a global counter takes over until released. A 4 s no-dot timer also forces a release.

### 2.8 Elroy
Blinky has two speed tiers triggered by remaining dots. Thresholds and speed bumps come from the level table (L1: tier1 at 20 dots → +5%, tier2 at 10 → +10%; tightens with level). Elroy is suspended while any ghost is in the house; resumes after exit. Targeting unchanged (still chase pac).

### 2.9 Fruit
Spawns when total-dots-eaten hits 70 and 170. Appears at fixed tile in front of house for 9–10 s. Type and score per level table (cherry 100, strawberry 300, peach 500, apple 700, grapes 1000, galaxian 2000, bell 3000, key 5000 cap).

### 2.10 Lives & scoring
Start with 3 lives. Dot=10, pellet=50, fruit per level, ghost chain 200/400/800/1600 (chain resets per power pellet). Extra life at 10 000. Death = freeze 1 s, play death animation ~1.6 s, respawn READY 2 s. All-dots-eaten = level-clear flash (maze blue/white, 2 s) → next level.

### 2.11 Tunnel
Row 14 (0-indexed): leaving tile x=−1 wraps to x=27 and vice versa. Ghosts run at tunnel-speed % while inside it.

### 2.12 Pause / game over
Honors host `paused` flag. Death freeze, ghost-eat freeze, level-clear are top-level phase states (not pause). Game over when `lives == 0` after death; phase = `over` with hold timer, then `services.exit('gameover', score)`.

## 3. Rendering & sprites

### 3.1 Layout
224×248 maze region centered on the canvas via a `fitToCanvas` letterbox helper (matches invaders pattern). HUD strips above (score / high score) and below (lives + fruit history). Pure black background.

### 3.2 Maze
Walls drawn as **neon double-line vector**: outer stroke `#1d1de8`, inner stroke `#3a3aff`, soft outer glow via `shadowBlur`. Pre-baked once into an offscreen canvas at level start; regenerated on level-clear flash where colors swap to white. Wall geometry derived from tile grid: for each WALL tile, draw perimeter segments only where the neighbor is non-wall, with corner rounding for the chunky-arc look. Door tile drawn as a thin pink horizontal line.

### 3.3 Dots & pellets
Dots = 2 px filled squares at tile centers, peach `#ffb897`. Power pellets = 6 px filled circles, same color, blinking on a ~250 ms square wave.

### 3.4 Sprites — pixel-faithful
All character art is small 2D pixel arrays in `sprites.ts`, rendered with `imageSmoothingEnabled = false` at 2× scale (16×16 onscreen for a 14×14 sprite).

- **Pac:** 3 frames (closed circle / half-open wedge / fully open wedge); open frames rotate 0/90/180/270° per direction. Animation cycles open→half→closed→half at ~10 fps when moving; freezes on `closed` when stopped.
- **Ghosts:** body silhouette (2 sub-frames, alternating "skirt" position) × 4 dir variants for the eyes (eye whites + small pupils offset toward facing dir). Body colors: Blinky `#ff0000`, Pinky `#ffb8de`, Inky `#00ffff`, Clyde `#ffb852`.
- **Frightened:** single body in deep blue `#2121de` with white eyes + mouth, 2 sub-frames. Last `flashCount` cycles (250 ms each) alternate with the white-flash variant when timer is near zero.
- **Eaten:** eyes only, no body, 4 dir variants.
- **Death animation:** Pac wedge sweep from full-open → closing into a vertical line over ~1.6 s (10 frames).
- **Fruit:** 8 small pixel sprites (cherry through key) for spawn + HUD strip.

### 3.5 HUD
- Top: `1UP   score   HIGH SCORE   high` in `Press Start 2P`, white text. Score blinks if it just exceeded HIGH.
- Bottom-left: `lives−1` Pac icons (in-reserve convention).
- Bottom-right: rolling fruit history (last 7 levels' fruit sprites).

### 3.6 State overlays
- `READY!` in yellow at center-bottom of maze during `ready` and first beat of `respawning`.
- `GAME OVER` in red on `over`.
- Level-clear: maze re-rendered in white for ~2 s, alternating with normal blue at ~250 ms.

### 3.7 Ghost-eat freeze
During the 1 s freeze, draw score popup (200/400/800/1600 in cyan) at eaten ghost's tile; everything else hidden except Pac (also hidden — classic behavior).

### 3.8 Animation clock
All sprite & overlay animations driven from a `renderClockMs` accumulator advanced in `tick`, so they pause cleanly when the host pauses.

## 4. Testing strategy

### 4.1 Unit tests
- **`maze.test.ts`** — every WALL tile reachable-walled, every DOT/PELLET tile reachable, tunnel row wraps, scatter corners off-map, intersection lookup matches a known set.
- **`pac.test.ts`** — input buffer applies on next legal turn; cornering kicks in within ±4u of intersection; blocked direction held without stutter; tunnel wraps continue facing dir.
- **`ghost.test.ts`** — for fixed game states, each ghost picks the dossier-correct direction at a given intersection; Pinky up-bug applies when pacDir=up; Inky vector math correct; Clyde 8-tile flip works; tie-break order N>L>D>R honored; reverse-on-mode-change occurs once and only once.
- **`phase.test.ts`** — schedule produces correct mode at sample timestamps for L1, L2–4, L5+; frightened overlay does not consume scatter/chase elapsed time; mode-change reversal triggers once per transition.
- **`level.test.ts`** — speed/frightened/fruit tables return canonical values for L1, L2, L5, L9, L19+; Elroy thresholds correct.
- **`pickups.test.ts`** — fruit spawn at 70 and 170, fruit type matches level table; chain bonus 200/400/800/1600 resets per power pellet; extra life awarded once at 10 000.

### 4.2 Integration test (`index.test.ts`)
- Fixed-seed RNG + synthetic input: walk Pac into a power pellet, then into Blinky during frightened. Assert: ghost → `eaten`, score +200, freeze elapses, ghost reaches house then re-emerges.
- Death path: walk Pac into Blinky during chase; assert lives decrement, respawn READY, ghosts return home, dot counter pauses → global counter active.
- Level clear: synthetic state with all dots eaten triggers `levelClear` → `playing` with level=2, fruit table updated.

### 4.3 Hand-checked acceptance
- Cornering feels right (Pac slightly cuts into the turn).
- Ghost trains form correctly when scatter→chase reverses them in tight corridors.
- Fruit history strip rolls past after 7 levels.
- Extra-life jingle plays exactly once at 10 000 and never on level rollover.

## 5. Cabinet integration

- `src/games/pacman/index.ts` exports default `GameModule { meta, mount, attract }`.
- `src/shell/App.ts`: import `pacman` from `../games/pacman/index.js`; add to `GAMES` map; flip `SPECS` entry from `locked: true` to `locked: false`. Spec ordering unchanged (Pacman in slot 6, between Invaders and Frogger).
- `src/shell/cabinet/thumbnails.ts`: add a Pacman thumbnail (small Pac wedge + 4 dots + a Blinky silhouette).
- `src/audio/ChiptuneAudio.ts` and `src/runtime/GameModule.ts`: extend `SfxName` with `'pac-chomp'`, `'pac-eat-ghost'`, `'pac-eat-fruit'`, `'pac-power'`, and add chiptune recipes. `pac-chomp` is cheap (40 ms square blip alternating two pitches as Pac eats consecutive dots).
- **Attract loop:** ~6 s scripted scene reusing the live render — Pac chomps a horizontal row of dots, Blinky catches up and eats Pac, "PACMAN" wordmark fades in.
- **Palette hint:** `['#ffe600', '#ff0000', '#ffb8de']`.

### 5.1 Manual smoke test before claim-of-completion
Run `npm run dev`, navigate to Pacman, confirm attract loop plays in the carousel, press start, play through one death + one power-pellet ghost-eat + one fruit pickup + one level rollover, then quit back to floor.
