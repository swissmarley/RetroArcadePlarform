export const TILE = 16;

export const PLAYFIELD_W = 640;
export const PLAYFIELD_H = 432;
export const HUD_H = 48;
export const FULL_W = PLAYFIELD_W;
export const FULL_H = HUD_H + PLAYFIELD_H;

export type Dir = 'left' | 'right';

export type MarioForm = 'small' | 'super' | 'fire';
export type MarioPhase = 'idle' | 'walk' | 'jump' | 'skid' | 'crouch' | 'climb' | 'death' | 'dead' | 'grow' | 'shrink';

export interface MarioState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  dir: Dir;
  form: MarioForm;
  phase: MarioPhase;
  animFrame: number;
  animTimer: number;
  onGround: boolean;
  invincibleMs: number;
  starPowerMs: number;
  fireCooldownMs: number;
  deathTimer: number;
}

export type EnemyKind = 'goomba' | 'koopa-green' | 'koopa-red' | 'paratroopa-green' | 'paratroopa-red' | 'piranha' | 'bowser' | 'hammer-bro' | 'bullet-bill' | 'buzzy-beetle' | 'spiny' | 'lakitu' | 'cheep-cheep' | 'blooper';

export type EnemyPhase = 'alive' | 'dead' | 'stomped' | 'shell' | 'shell-moving' | 'kicked';

export interface EnemyState {
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  dir: Dir;
  phase: EnemyPhase;
  animFrame: number;
  animTimer: number;
  onGround: boolean;
  spawnX: number;
  spawnY: number;
  // piranha plant
  hideTimer: number;
  visible: boolean;
  // paratroopa
  hopTimer: number;
  // hammer bro
  throwTimer: number;
  // lakitu
  moveTimer: number;
  // bowser
  fireTimer: number;
  bossHealth: number;
}

export type ItemKind = 'mushroom' | 'fire-flower' | 'star' | 'one-up' | 'coin';

export interface ItemState {
  kind: ItemKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  onGround: boolean;
  animTimer: number;
  despawnTimer: number;
  collected: boolean;
}

export interface CoinParticle {
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
}

export interface FireballState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  bounceCount: number;
}

export interface ParticleState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export type TileKind =
  | 'air'
  | 'ground'
  | 'brick'
  | 'question-coin'
  | 'question-item'
  | 'hard'
  | 'empty'
  | 'pipe-tl'
  | 'pipe-tr'
  | 'pipe-bl'
  | 'pipe-br'
  | 'flagpole'
  | 'flag-top'
  | 'castle'
  | 'castle-door'
  | 'bridge'
  | 'lava'
  | 'water'
  | 'platform'
  | 'trampoline';

export interface TileDef {
  kind: TileKind;
  solid: boolean;
  breakable: boolean;
  bumpable: boolean;
}

// Physics
export const GRAVITY = 900;
export const MAX_FALL_SPEED = 400;
export const JUMP_VELOCITY = -440;
export const JUMP_HOLD_GRAVITY = 400;
export const JUMP_RUN_BONUS = -30;
export const WALK_SPEED = 110;
export const RUN_SPEED = 175;
export const SKID_THRESHOLD = 60;
export const ENEMY_SPEED = 35;
export const SHELL_SPEED = 200;
export const MARIO_SMALL_W = 12;
export const MARIO_SMALL_H = 16;
export const MARIO_BIG_W = 12;
export const MARIO_BIG_H = 32;
export const FIREBALL_SPEED = 240;
export const FIREBALL_MAX_BOUNCES = 3;

// Timing
export const INVINCIBLE_MS = 2000;
export const STAR_POWER_MS = 10000;
export const FIRE_COOLDOWN_MS = 300;
export const DEATH_BOUNCE_MS = 1200;
export const GROW_SHRINK_MS = 600;
export const LEVEL_TIME = 400; // seconds
export const FLAG_SCORE_TABLE = [5000, 2000, 1000, 500, 200, 100, 50];

export interface LevelDef {
  width: number;
  height: number;
  grid: string[];
  theme: 'overworld' | 'underground' | 'castle' | 'underwater';
  timeLimit: number;
}

export interface LevelMeta {
  world: number;
  level: number;
  def: LevelDef;
}
