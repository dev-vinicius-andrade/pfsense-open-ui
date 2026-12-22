import type { SceneId } from '@/config/schema';

/** What each scene looks like behind the app (the hints in `SCENE_OPTIONS` describe the sign-in screen). */
export const BACKDROP_HINTS: Record<SceneId, string> = {
  starfield: 'Stars drifting slowly past faint nebula clouds',
  'purple-door': 'A purple apartment wall: diamond wallpaper above a panelled wainscot',
  pub: 'Wood-panelled walls under warm hanging lamps',
  skyline: 'Tower blocks with lit windows along the bottom of the page',
  'neon-grid': 'A striped sun over a grid floor that rolls towards you',
  rain: 'Slanted rain in front of blurred street lamps',
  aurora: 'Curtains of green and violet light over hills',
  circuit: 'Circuit board traces, a few lighting up in turn',
};
