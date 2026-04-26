import type { Services, SfxName, AmbientName, ScoreEntry } from './GameModule.js';
import type { ChiptuneAudio } from '../audio/ChiptuneAudio.js';
import type { HighScores } from '../persistence/HighScores.js';

export interface BuildServicesArgs {
  audio: ChiptuneAudio;
  scores: HighScores;
  gameId: string;
  onExit(reason: 'quit' | 'gameover', finalScore?: number): void;
  hasGamepad(): boolean;
}

export function buildServices(args: BuildServicesArgs): Services {
  const services: Services = {
    audio: {
      play: (sfx: SfxName) => args.audio.play(sfx),
      ambient: (name: AmbientName, on: boolean) => args.audio.ambient(name, on),
    },
    scores: {
      get: (): ScoreEntry[] => args.scores.get(args.gameId),
      qualifies: (score: number) => args.scores.qualifies(args.gameId, score),
      submit: (score: number, initials: string) => args.scores.submit(args.gameId, score, initials),
    },
    exit: (reason, finalScore) => args.onExit(reason, finalScore),
  };
  if (args.hasGamepad()) {
    services.vibrate = (pattern) => {
      const pads = navigator.getGamepads?.();
      const pad = pads?.[0];
      const actuator = (pad as Gamepad & { vibrationActuator?: GamepadHapticActuator })?.vibrationActuator;
      if (actuator && 'playEffect' in actuator) {
        (actuator as { playEffect: (type: string, opts: object) => Promise<unknown> })
          .playEffect('dual-rumble', {
            startDelay: 0,
            duration: pattern[0] ?? 100,
            weakMagnitude: 0.5,
            strongMagnitude: 0.5,
          })
          .catch(() => { /* ignore */ });
      }
    };
  }
  return services;
}
