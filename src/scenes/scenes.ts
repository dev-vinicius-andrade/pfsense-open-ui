import type { SceneId } from '@/config/schema';

/** The built-in scenes, in picker order. Art is drawn per surface: `login/` for the sign-in screen, `backdrop/` behind the app. */
export const SCENE_OPTIONS: { id: SceneId; label: string; hint: string }[] = [
  { id: 'starfield', label: 'Deep space', hint: 'Stars drifting on black; the sign-in screen opens with a rolling text crawl' },
  { id: 'purple-door', label: 'Purple door', hint: 'A purple apartment door with a golden peephole frame; the sign-in button is the doorbell' },
  { id: 'pub', label: 'Corner pub', hint: 'Dark wood, warm lamps and a neon sign' },
];
