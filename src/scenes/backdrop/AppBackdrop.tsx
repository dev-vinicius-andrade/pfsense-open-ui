import { SceneArt } from '../SceneArt';
import type { SceneSource } from '../resolveScene';

/**
 * The scene behind the whole app (`layout.backdrop`), seen in the margins and between panels.
 * Fixed under everything, never takes clicks, hidden from assistive tech. It follows the theme's light or
 * dark mode, toned so the theme's text stays readable on it. Renders nothing when no scene is set.
 */
export function AppBackdrop({ scene }: { scene?: SceneSource }) {
  if (!scene) return null;
  return <SceneArt scene={scene} surface="app" testId="app-backdrop" sx={{ position: 'fixed', zIndex: -1 }} />;
}
