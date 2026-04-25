import type { Action } from '../runtime/GameModule.js';

export const KEYBOARD_MAP: Record<string, Action> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  KeyA: 'left',
  KeyD: 'right',
  KeyW: 'up',
  KeyS: 'down',
  Space: 'a',
  KeyZ: 'a',
  KeyX: 'b',
  Enter: 'start',
  ShiftLeft: 'select',
  ShiftRight: 'select',
};

// Standard gamepad mapping (per W3C Gamepad spec)
export const GAMEPAD_BUTTON_MAP: Record<number, Action> = {
  0: 'a',     // bottom face button
  1: 'b',     // right face button
  8: 'select',
  9: 'start',
  12: 'up',
  13: 'down',
  14: 'left',
  15: 'right',
};

export const STICK_DEADZONE = 0.15;
