import { sceneLayerSchema, type CustomScene, type SceneLayer, type SceneLayerType } from '@/config/schema';

export interface SceneTemplate {
  name: string;
  hint: string;
  layers: SceneLayer[];
}

const layers = (list: unknown[]): SceneLayer[] => list.map((layer) => sceneLayerSchema.parse(layer));

/** Starting points offered by "New scene". Plain recipes: anything here can be made in the editor. */
export const SCENE_TEMPLATES: SceneTemplate[] = [
  {
    name: 'Night hills',
    hint: 'Stars over two rows of hills',
    layers: layers([
      { type: 'gradient', colors: ['#060b1e', '#1b2550'] },
      { type: 'particles', kind: 'stars', color: '#dfe8ff', density: 24 },
      { type: 'pattern', pattern: 'hills', color: '#151d3f', opacity: 0.9, scale: 1.4 },
      { type: 'pattern', pattern: 'hills', color: '#080d20', opacity: 1, scale: 0.8 },
    ]),
  },
  {
    name: 'Snowfall',
    hint: 'Snow on a cold blue evening',
    layers: layers([
      { type: 'gradient', colors: ['#0d1a2b', '#1f3a52'] },
      { type: 'particles', kind: 'snow', color: '#ffffff', density: 26 },
    ]),
  },
  {
    name: 'Grid floor',
    hint: 'A glowing grid rolling towards you',
    layers: layers([
      { type: 'gradient', shape: 'radial', colors: ['#3a1160', '#0a0618'], x: 50, y: 62 },
      { type: 'pattern', pattern: 'floor', color: '#35e0ff', opacity: 0.6, speed: 1 },
      { type: 'particles', kind: 'stars', color: '#ffffff', density: 16, opacity: 0.5 },
    ]),
  },
  {
    name: 'Embers',
    hint: 'Sparks rising in the dark',
    layers: layers([
      { type: 'gradient', shape: 'radial', colors: ['#4a1608', '#0d0605'], x: 50, y: 100 },
      { type: 'particles', kind: 'embers', color: '#ffb066', density: 22 },
    ]),
  },
  {
    name: 'Paper dots',
    hint: 'A light page with a dotted grid',
    layers: layers([
      { type: 'solid', color: '#fbf8f1' },
      { type: 'pattern', pattern: 'dots', color: '#8a7a5c', opacity: 0.4 },
    ]),
  },
];

/** A layer as "Add layer" creates it. A picture starts without a source, which the editor asks for before saving. */
export function newLayer(type: SceneLayerType): SceneLayer {
  switch (type) {
    case 'solid':
      return sceneLayerSchema.parse({ type, color: '#101828', opacity: 0.5 });
    case 'gradient':
      return sceneLayerSchema.parse({ type, colors: ['#101828', '#2b3a67'], opacity: 0.6 });
    case 'pattern':
      return sceneLayerSchema.parse({ type, pattern: 'grid', color: '#7aa2ff' });
    case 'particles':
      return sceneLayerSchema.parse({ type, kind: 'stars', color: '#ffffff' });
    case 'image':
      return { type, src: '', opacity: 1 };
  }
}

/** An id for a new scene: readable, with a random tail so scenes from different people do not replace each other. */
export function newSceneId(name: string, taken: readonly CustomScene[], random: () => number = Math.random): string {
  const slug = name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '') || 'scene';
  for (;;) {
    const id = `${slug}-${Math.floor(random() * 36 ** 4).toString(36).padStart(4, '0')}`;
    if (!taken.some((scene) => scene.id === id)) return id;
  }
}

/** `name`, or `name 2`, `name 3`... when a scene already has it. Stays within the 40 characters a name may have. */
export function freeSceneName(name: string, taken: readonly CustomScene[]): string {
  const used = new Set(taken.map((scene) => scene.name.toLowerCase()));
  if (!used.has(name.toLowerCase())) return name;
  for (let i = 2; ; i++) {
    const candidate = `${name.slice(0, 36).trim()} ${i}`;
    if (!used.has(candidate.toLowerCase())) return candidate;
  }
}
