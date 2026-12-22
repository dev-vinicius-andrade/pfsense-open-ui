import type { SceneId } from '@/config/schema';

/** What each scene looks like behind the app (the hints in `SCENE_OPTIONS` describe the sign-in screen). */
export const BACKDROP_HINTS: Record<SceneId, string> = {
  starfield: 'Stars drifting slowly past faint nebula clouds',
  'purple-door': 'A purple apartment wall: diamond wallpaper above a panelled wainscot',
  pub: 'Wood-panelled walls under warm hanging lamps',
};
