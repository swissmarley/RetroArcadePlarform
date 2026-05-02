# Frogger — Full Game Design

**Date:** 2026-05-03
**Status:** Approved

## Overview

Full classic Frogger (1981 Konami) arcade game for the Retro Arcade Platform. The frog must cross a busy road and treacherous river to reach one of five home bays, avoiding cars, trucks, snakes, crocodiles, and drowning.

## Architecture

### File Structure

| File | Responsibility |
|------|---------------|
| `src/games/frogger/entities.ts` | Types, constants, factory functions for all game state |
| `src/games/frogger/sprites.ts` | All procedural sprite drawing functions |
| `src/games/frogger/render.ts` | Full scene compositor (background, HUD, lanes, overlays) |
| `src/games/frogger/simulation.ts` | Tick logic — movement, collisions, drowning, hazards |
| `src/games/frogger/attract.ts` | Self-playing attract animation for cabinet floor |
| `src/games/frogger/index.ts` | GameModule export — mounts FroggerInstance, exports attract |
| `tests/games/frogger/index.test.ts` | Unit tests |

### Integration Touchpoints

- `src/shell/App.ts` — Import frogger module, add to GAMES map, unlock FROGGER spec
- `src/shell/cabinet/thumbnails.ts` — Add frogger thumbnail drawer

## Game Mechanics

### State Machine

```
READY → PLAYING → (hit obstacle) → DYING → (lives > 0) → READY
                 → (bay filled) → LEVEL_CLEAR → READY (next level)
                 → (lives = 0) → GAME_OVER
```

### Lane Layout (640×480, bottom to top)

| Row | Zone | Content |
|-----|------|---------|
| Top bar | HUD | Score, level, lives, timer bar (32px) |
| Row 0 | Home bays | 5 slots (empty/filled/fly), lily pads (32px) |
| Row 1 | Arrival grass | Safe landing after crossing river (32px) |
| Rows 2-6 | River | 5 lanes: logs, turtles, crocodiles (L3+) (160px) |
| Row 7 | Middle grass | Snake patrol (L3+) (32px) |
| Rows 8-11 | Road | 4 lanes: cars, trucks, race cars, bulldozers (128px) |
| Row 12 | Start grass | Frog spawn zone (32px) |

### Scoring

- Forward hop (any direction toward home): 10 pts
- Reach home bay: 50 pts
- Fill all 5 bays: 1000 point bonus
- Escort lady frog to bay: 200 pts
- Catch fly in bay: 200 pts
- Remaining time bonus: 10 pts per timer tick at level end

### Lives

- Start with 3 lives
- Extra life awarded at 20,000 points

### Timer

- 60 seconds per level (decreases at higher levels)
- Depletes linearly, shown as color-coded bar (green → yellow → red)
- Skull icon flashes when critical (<20%)
- Timer expiry = death

### Difficulty Progression

| Level | Changes |
|-------|---------|
| 1-2 | Cars, trucks, logs, turtles (no diving) |
| 3+ | Crocodiles appear in 1-2 river lanes |
| 3+ | Snake patrols middle grass strip |
| 5+ | Turtles dive periodically (submerge for 2s) |
| All | Vehicle/log speed increases per level |
| All | Timer duration decreases per level |

## Sprites & Rendering

All sprites are drawn procedurally with detailed pixel-art styling to match DK/Mario/Paperboy quality.

### Frog

- Top-down view (faces upward)
- Green oval body with darker dorsal spots
- Large white bulging eyes with black pupils + white highlights
- Four legs visible (back legs larger, front legs forward)
- Anim frames: idle, hopping (squashed + motion blur), death splat
- Lady frog: identical shape, pink/magenta palette

### Vehicles (side-view)

- **Sedan:** 48px wide, colored body (red/blue per lane), roof, windshield, rear window, bumpers, headlights/taillights, detailed wheels with hubcaps
- **Truck:** 64px wide, orange cargo section + dark cab, 3 axles
- **Race car:** 44px wide, yellow sleek body, dark cockpit, stripe
- **Bulldozer:** 46px wide, yellow body with treads and front blade

### River Objects

- **Log:** Brown with wood grain rings, bark edges. Sizes: short (72px) and long (120px, fits 3 frogs)
- **Turtle:** Top-down shell with scute pattern, head, four legs. Diving variant: only green bumps + bubble
- **Crocodile:** Side-view, 80px body with scutes/spikes, open jaws with upper+lower teeth rows, yellow eye, nostril. Safe zone marked by open mouth area only

### Hazards & Collectibles

- **Snake:** 6-segment body in alternating greens, distinct head with eye, red forked tongue
- **Fly:** Small insect with translucent wings, dark body, red eyes, tiny legs
- **Skull:** White circle with black eyes and teeth — shows on HUD when timer critical

### Home Bays

- Dark interior with green stone border
- Lily pad base with characteristic notch cutout
- Three states: empty, filled (mini frog), filled + fly

### Death Animations

- **Car crush:** Green splat ellipse + red car skidding with skid marks
- **Drowning:** Blue water + concentric splash rings + sinking frog outline

## Attract Mode

Scripted 8-second demo loop:

| Time | Action |
|------|--------|
| 0-2.5s | Frog hops up through road lanes, weaving between demo cars |
| 2.5-5s | Frog rides log → turtle → log across river |
| 5-6.5s | Frog reaches home bay, "HOME" flash, score popup |
| 6.5-8s | Title card fades in: "FROGGER" in yellow pixel font, dimmed bg |

Cycles through different bay slots each loop. After 5 loops all bays fill → brief "LEVEL CLEAR" → reset.

## Testing

Tests follow the Paperboy/DK pattern using Vitest with mock services and host:

- **Meta validation:** id, title, palette
- **Mount lifecycle:** Returns GameInstance, plays start-game sfx
- **Phase transitions:** Ready → Playing, Playing → Dying → Ready/GameOver
- **Movement:** Frog hops correctly in all four directions
- **Collisions:** Car hit, water without platform, snake, crocodile (non-mouth), turtle while diving
- **River riding:** Frog inherits log/turtle velocity
- **Scoring:** Hop points, bay points, level clear bonus, lady frog, fly, extra life
- **Pause/Resume:** Tick blocked while paused
- **Attract mode:** Returns proper handle with tick/render/teardown
