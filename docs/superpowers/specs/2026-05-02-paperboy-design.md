# Paperboy — Arcade Loop Design Spec

**Date:** 2026-05-02
**Status:** Approved

## Overview

NES-style Paperboy for the RetroArcadePlatform cabinet. An endless scrolling street where the player delivers papers to subscriber houses while dodging obstacles. Progressive difficulty focuses on high-score chasing.

## Controls (NES Style)

- **D-Pad Up/Down:** Speed up / slow down
- **D-Pad Left/Right:** Steer left / right on the street
- **A Button:** Throw paper to the left side
- **B Button:** Throw paper to the right side
- **Start:** Pause/unpause
- **Start + Select:** Exit to floor

## Visual Style

NES pixel art from provided sprite sheets (Paperboy-Kit). 640×480 canvas with pixelated rendering. Top-down isometric-ish view with vertical street scrolling.

## Architecture

```
src/games/paperboy/
├── index.ts      — GameModule export, PaperboyInstance (tick/render/pause/resume/teardown)
├── entities.ts   — Types, constants, collision helpers
├── render.ts     — Drawing: street, houses, obstacles, HUD, paperboy, papers
├── sprites.ts    — Sprite data extracted from NES assets
├── street.ts     — Procedural street generation (houses, obstacles)
└── attract.ts    — Attract mode loop

tests/games/paperboy/
└── index.test.ts — Game instance tests
```

## Game Mechanics

### Scoring
- Subscriber delivery: +250 pts
- Perfect delivery (center of doorstep): +500 pts
- Non-subscriber hit: -250 pts
- Break non-subscriber window: -500 pts
- Extra life: every 10,000 pts

### Lives
- Start with 3 lives
- Crashing into any obstacle costs 1 life
- Extra life at 10,000 pt increments
- 0 lives → game over → exit with final score

### Papers
- 10 papers per bundle
- Auto-refill when bundle exhausted (brief pickup animation at end of block)
- Papers arc through the air when thrown

### Street
- Vertical scrolling (world scrolls downward past paperboy)
- Paperboy sprite fixed near bottom-center of screen
- Houses line both sides of street
- Subscriber houses: green mailbox
- Non-subscriber houses: red mailbox
- Houses enter from top, exit at bottom

### Obstacles
| Obstacle | Unlock Score | Movement |
|----------|-------------|----------|
| Rolling Tire | 0 | Bounces across street |
| Dog | 0 | Runs in straight line |
| RC Car | 2,000 | Zig-zags across street |
| Skateboarder | 5,000 | Swerves unpredictably |
| Cat | 8,000 | Darts across quickly |

- Obstacles scroll with the world
- Frequency increases with score
- Multiple obstacles can be on screen simultaneously at higher difficulty

### Difficulty Progression
- Street scroll speed increases with score
- Obstacle spawn frequency increases
- Non-subscriber to subscriber ratio increases
- New obstacle types unlock at score thresholds

## Game State Machine

```
ready (2s "GO!" overlay)
  → playing (main loop)
    → dying (crash flash, 800ms)
      → playing (respawn, if lives > 0)
      → gameover (2s hold, then exit with score)
```

## Rendering

- Street: gray band filling ~75% of screen height
- Sky at top
- Houses rendered on both sides, scaled to show depth perspective
- Paperboy sprite near bottom-center
- Papers: small white rectangles arcing to doorsteps
- HUD bar at top: score, houses remaining, lives, papers count
- Obstacles rendered as sprites from Enemies.png

## Platform Integration

1. Add `paperboy` to `GAMES` record in `src/shell/App.ts`
2. Change cabinet spec from `locked: true` to `locked: false`
3. Add thumbnail drawer in `src/shell/cabinet/thumbnails.ts`
4. Add SFX names if needed: `paper-throw`, `paper-hit`, `paper-miss`, `bike-crash`
5. Import and register in App.ts

## Sound Effects

- Paper throw: short whoosh
- Paper hit (mailbox/doorstep): satisfying thud
- Paper break window: glass shatter
- Bike crash: crash sound
- Life lost: reuse `life-lost`
- Game over: reuse `gameover`
- Extra life: reuse `highscore`

## Attract Mode

Scripted demo loop showing:
- Paperboy riding up street
- Throwing papers to subscriber houses
- Dodging obstacles
- "PAPERBOY" title card fade-in
- Loop every ~8 seconds
