import { DEFAULT_CRAWL } from '@/scenes/loginText';
import { PlainScene } from './PlainLogin';
import { PubScene } from './pub/PubScene';
import { PurpleDoorScene } from './purpleDoor/PurpleDoorScene';
import { StarfieldScene } from './starfield/StarfieldScene';
import { ImageScene } from './image/ImageScene';
import { ArtScene } from './art/ArtScene';
import { resolveScene } from '../resolveScene';
import type { LoginSceneProps } from './types';

/**
 * Draws the whole sign-in screen (at least the viewport's height, content centred) and places the
 * form block where the scene wants it. No scene draws the stock page in the app theme.
 */
export function LoginScene({ scene, customScenes, accent, image, crawl, children }: LoginSceneProps) {
  switch (scene) {
    case 'starfield':
      return (
        <StarfieldScene crawl={crawl?.trim() ? crawl : DEFAULT_CRAWL} accent={accent}>
          {children}
        </StarfieldScene>
      );
    case 'image':
      return <ImageScene image={image}>{children}</ImageScene>;
    case 'purple-door':
      return <PurpleDoorScene accent={accent}>{children}</PurpleDoorScene>;
    case 'pub':
      return <PubScene>{children}</PubScene>;
    default: {
      const art = resolveScene(scene, customScenes);
      if (!art) return <PlainScene>{children}</PlainScene>;
      return (
        <ArtScene scene={art} accent={accent}>
          {children}
        </ArtScene>
      );
    }
  }
}
