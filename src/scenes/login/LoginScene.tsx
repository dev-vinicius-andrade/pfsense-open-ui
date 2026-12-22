import { DEFAULT_CRAWL } from '@/scenes/loginText';
import { PlainScene } from './PlainLogin';
import { PubScene } from './pub/PubScene';
import { PurpleDoorScene } from './purpleDoor/PurpleDoorScene';
import { StarfieldScene } from './starfield/StarfieldScene';
import type { LoginSceneProps } from './types';

/**
 * Draws the whole sign-in screen (at least the viewport's height, content centred) and places the
 * form block where the scene wants it. No scene draws the stock page in the app theme.
 */
export function LoginScene({ scene, crawl, children }: LoginSceneProps) {
  switch (scene) {
    case 'starfield':
      return <StarfieldScene crawl={crawl?.trim() ? crawl : DEFAULT_CRAWL}>{children}</StarfieldScene>;
    case 'purple-door':
      return <PurpleDoorScene>{children}</PurpleDoorScene>;
    case 'pub':
      return <PubScene>{children}</PubScene>;
    default:
      return <PlainScene>{children}</PlainScene>;
  }
}
