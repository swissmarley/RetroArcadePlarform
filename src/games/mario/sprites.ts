import smallMarioUrl from './assets/SMB_Smallmario.png';
import superMarioUrl from './assets/SMB_Super_Mario_Sprite.png';
import fireMarioUrl from './assets/SMB_Fire_Mario_Sprite.png';
import marioWalkUrl from './assets/SMB_Mario_walking_sprite.png';
import smallMarioJumpUrl from './assets/SMB_Small_Mario_Jumping_Sprite.png';
import superMarioJumpUrl from './assets/SMB_Super_Mario_Jumping.png';
import fireMarioJumpUrl from './assets/SMB_Fire_Mario_Jumping.png';
import fireMarioDuckUrl from './assets/SMB_Fire_Mario_Ducking.png';
import superMarioDuckUrl from './assets/SMB_Super_Mario_Ducking.png';
import marioDeathUrl from './assets/SMB_NES_Mario_Death_Sprite.png';
import smallFireMarioUrl from './assets/SMB_Smallfiremario.png';
import smallFireMarioJumpUrl from './assets/SmallFireMarioJump.png';

import goombaUrl from './assets/Goomba_SMB.png';
import goombaDeadUrl from './assets/SMB_Dead_Goomba.png';
import koopaGreenUrl from './assets/SMB_Green_Koopa_Troopa_Sprite.png';
import shellGreenUrl from './assets/SMB_Greenshell.png';
import shellRedUrl from './assets/SMB_Redshell.png';
import piranhaUrl from './assets/PiranhaPlant_SMB_Sprite.gif';
import bowserUrl from './assets/SMB_Bowser_Sprite.png';
import hammerBroUrl from './assets/SMB_Hammer_Bro_Sprite.png';
import bulletBillUrl from './assets/Bullet_Bill_Super_Mario_Bros.png';
import buzzyBeetleUrl from './assets/Buzzy_Beetle_SMB.png';
import spinyUrl from './assets/SMB_Spiny_Sprite.gif';
import lakituUrl from './assets/SMB_Lakitu_Sprite.png';
import cheepCheepUrl from './assets/GreyCheepCheep.gif';
import blooperUrl from './assets/SMB_Blooper_Sprite.gif';
import bowserFlameUrl from './assets/SMB_Sprite_Bowser\'s_Flame.png';

import mushroomUrl from './assets/SMB_Supermushroom.png';
import oneUpUrl from './assets/SMB_1-up_Mushroom_Sprite.png';
import fireFlowerUrl from './assets/SMB_Sprite_Fire_Flower.png';
import starUrl from './assets/SMB_Sprite_Super_Star.png';
import coinSpriteUrl from './assets/SMB_Sprite_Coin.png';

import brickUrl from './assets/SMB_Brick_Block_Sprite.png';
import qblockUrl from './assets/SMB_Qblock.png';
import hardBlockUrl from './assets/SMB_Hard_Block_Sprite.png';
import emptyBlockUrl from './assets/SMB1_Empty_Block.png';
import groundUrl from './assets/SMB_Ground.png';
import groundUgUrl from './assets/SMB_Ground_Underground.png';
import groundCastleUrl from './assets/SMB_Ground_Castle.png';
import pipeUrl from './assets/Warp_Pipe_SMB.png';
import waterUrl from './assets/SMB_Water.png';
import lavaUrl from './assets/SMB_Sprite_Lava.png';
import platformUrl from './assets/SMBPlatform.png';
import trampolineUrl from './assets/SMB_Trampoline_Sprite.png';

import flagPoleUrl from './assets/17px-SMB_Goal_Pole.png';
import castleUrl from './assets/SMBCastle.png';
import axeUrl from './assets/SMB_Axe.gif';
import bridgeUrl from './assets/SMB_Bridge.png';
import fortressUrl from './assets/SMB_Fortress.png';
import mushroomPlatUrl from './assets/SMB_Mushroom_Platform.png';
import fireBarUrl from './assets/SMB_Sprite_Fire_Bar.png';
import podobooUrl from './assets/Podoboo_Sprite_SMB.png';
import fireballUrl from './assets/SMBFireBall.gif';
import retainerUrl from './assets/SMB_Mushroom_Retainer_Sprite.png';
import toadstoolUrl from './assets/SMB_Princess_Toadstool_Sprite.png';
import logoUrl from './assets/120px-SMB_In-game_Logo.png';
import starmanUrl from './assets/Starman.gif';
import coinAnimUrl from './assets/SMB1_Sprite_Coin.gif';
import billBlasterUrl from './assets/Bill_Blaster_Sprite_SMB.png';
import buzzyShellUrl from './assets/SMB_Buzzy_Shell.png';

export interface SpriteSheets {
  // Mario
  smallMario: HTMLImageElement;
  superMario: HTMLImageElement;
  fireMario: HTMLImageElement;
  marioWalk: HTMLImageElement;
  smallMarioJump: HTMLImageElement;
  superMarioJump: HTMLImageElement;
  fireMarioJump: HTMLImageElement;
  fireMarioDuck: HTMLImageElement;
  superMarioDuck: HTMLImageElement;
  marioDeath: HTMLImageElement;
  smallFireMario: HTMLImageElement;
  smallFireMarioJump: HTMLImageElement;
  // Enemies
  goomba: HTMLImageElement;
  goombaDead: HTMLImageElement;
  koopaGreen: HTMLImageElement;
  shellGreen: HTMLImageElement;
  shellRed: HTMLImageElement;
  piranha: HTMLImageElement;
  bowser: HTMLImageElement;
  hammerBro: HTMLImageElement;
  bulletBill: HTMLImageElement;
  buzzyBeetle: HTMLImageElement;
  spiny: HTMLImageElement;
  lakitu: HTMLImageElement;
  cheepCheep: HTMLImageElement;
  blooper: HTMLImageElement;
  bowserFlame: HTMLImageElement;
  // Items
  mushroom: HTMLImageElement;
  oneUp: HTMLImageElement;
  fireFlower: HTMLImageElement;
  star: HTMLImageElement;
  coinSprite: HTMLImageElement;
  // Blocks
  brick: HTMLImageElement;
  qblock: HTMLImageElement;
  hardBlock: HTMLImageElement;
  emptyBlock: HTMLImageElement;
  ground: HTMLImageElement;
  groundUg: HTMLImageElement;
  groundCastle: HTMLImageElement;
  pipe: HTMLImageElement;
  water: HTMLImageElement;
  lava: HTMLImageElement;
  platform: HTMLImageElement;
  trampoline: HTMLImageElement;
  // Scenery
  flagPole: HTMLImageElement;
  castle: HTMLImageElement;
  axe: HTMLImageElement;
  bridge: HTMLImageElement;
  fortress: HTMLImageElement;
  mushroomPlat: HTMLImageElement;
  fireBar: HTMLImageElement;
  podoboo: HTMLImageElement;
  fireball: HTMLImageElement;
  retainer: HTMLImageElement;
  toadstool: HTMLImageElement;
  logo: HTMLImageElement;
  starman: HTMLImageElement;
  coinAnim: HTMLImageElement;
  billBlaster: HTMLImageElement;
  buzzyShell: HTMLImageElement;
}

let loaded: SpriteSheets | null = null;
let loading: Promise<SpriteSheets> | null = null;

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${url}`));
    img.src = url;
  });
}

export function ensureSheets(): Promise<SpriteSheets> {
  if (loaded) return Promise.resolve(loaded);
  if (loading) return loading;
  loading = Promise.all([
    loadImage(smallMarioUrl), loadImage(superMarioUrl), loadImage(fireMarioUrl),
    loadImage(marioWalkUrl), loadImage(smallMarioJumpUrl), loadImage(superMarioJumpUrl),
    loadImage(fireMarioJumpUrl), loadImage(fireMarioDuckUrl), loadImage(superMarioDuckUrl),
    loadImage(marioDeathUrl), loadImage(smallFireMarioUrl), loadImage(smallFireMarioJumpUrl),
    loadImage(goombaUrl), loadImage(goombaDeadUrl), loadImage(koopaGreenUrl),
    loadImage(shellGreenUrl), loadImage(shellRedUrl), loadImage(piranhaUrl),
    loadImage(bowserUrl), loadImage(hammerBroUrl), loadImage(bulletBillUrl),
    loadImage(buzzyBeetleUrl), loadImage(spinyUrl), loadImage(lakituUrl),
    loadImage(cheepCheepUrl), loadImage(blooperUrl), loadImage(bowserFlameUrl),
    loadImage(mushroomUrl), loadImage(oneUpUrl), loadImage(fireFlowerUrl),
    loadImage(starUrl), loadImage(coinSpriteUrl),
    loadImage(brickUrl), loadImage(qblockUrl), loadImage(hardBlockUrl),
    loadImage(emptyBlockUrl), loadImage(groundUrl), loadImage(groundUgUrl),
    loadImage(groundCastleUrl), loadImage(pipeUrl), loadImage(waterUrl),
    loadImage(lavaUrl), loadImage(platformUrl), loadImage(trampolineUrl),
    loadImage(flagPoleUrl), loadImage(castleUrl), loadImage(axeUrl),
    loadImage(bridgeUrl), loadImage(fortressUrl), loadImage(mushroomPlatUrl),
    loadImage(fireBarUrl), loadImage(podobooUrl), loadImage(fireballUrl),
    loadImage(retainerUrl), loadImage(toadstoolUrl), loadImage(logoUrl),
    loadImage(starmanUrl), loadImage(coinAnimUrl), loadImage(billBlasterUrl),
    loadImage(buzzyShellUrl),
  ]).then((imgs) => {
    loaded = {
      smallMario: imgs[0]!, superMario: imgs[1]!, fireMario: imgs[2]!,
      marioWalk: imgs[3]!, smallMarioJump: imgs[4]!, superMarioJump: imgs[5]!,
      fireMarioJump: imgs[6]!, fireMarioDuck: imgs[7]!, superMarioDuck: imgs[8]!,
      marioDeath: imgs[9]!, smallFireMario: imgs[10]!, smallFireMarioJump: imgs[11]!,
      goomba: imgs[12]!, goombaDead: imgs[13]!, koopaGreen: imgs[14]!,
      shellGreen: imgs[15]!, shellRed: imgs[16]!, piranha: imgs[17]!,
      bowser: imgs[18]!, hammerBro: imgs[19]!, bulletBill: imgs[20]!,
      buzzyBeetle: imgs[21]!, spiny: imgs[22]!, lakitu: imgs[23]!,
      cheepCheep: imgs[24]!, blooper: imgs[25]!, bowserFlame: imgs[26]!,
      mushroom: imgs[27]!, oneUp: imgs[28]!, fireFlower: imgs[29]!,
      star: imgs[30]!, coinSprite: imgs[31]!,
      brick: imgs[32]!, qblock: imgs[33]!, hardBlock: imgs[34]!,
      emptyBlock: imgs[35]!, ground: imgs[36]!, groundUg: imgs[37]!,
      groundCastle: imgs[38]!, pipe: imgs[39]!, water: imgs[40]!,
      lava: imgs[41]!, platform: imgs[42]!, trampoline: imgs[43]!,
      flagPole: imgs[44]!, castle: imgs[45]!, axe: imgs[46]!,
      bridge: imgs[47]!, fortress: imgs[48]!, mushroomPlat: imgs[49]!,
      fireBar: imgs[50]!, podoboo: imgs[51]!, fireball: imgs[52]!,
      retainer: imgs[53]!, toadstool: imgs[54]!, logo: imgs[55]!,
      starman: imgs[56]!, coinAnim: imgs[57]!, billBlaster: imgs[58]!,
      buzzyShell: imgs[59]!,
    };
    return loaded;
  });
  return loading;
}

export function getSheets(): SpriteSheets | null {
  return loaded;
}

export function blitSprite(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  flipH = false,
): void {
  ctx.save();
  if (flipH) {
    ctx.translate(dx + dw, dy);
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0, dw, dh);
  } else {
    ctx.drawImage(img, dx, dy, dw, dh);
  }
  ctx.restore();
}

export function blitCentered(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cx: number,
  cy: number,
  dw: number,
  dh: number,
  flipH = false,
): void {
  blitSprite(ctx, img, Math.floor(cx - dw / 2), Math.floor(cy - dh / 2), dw, dh, flipH);
}
