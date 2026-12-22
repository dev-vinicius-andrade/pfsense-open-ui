import { MAX_CUSTOM_SCENES, customSceneSchema, customScenesSchema, type CustomScene } from '@/config/schema';
import { useConfigStore } from '@/stores/configStore';

const STORAGE_ERROR = 'Your browser has no room left to save this scene. Use a smaller picture, or an image address.';

/** What is wrong with a scene, in words for its author; null when it can be saved. */
export function sceneProblem(scene: CustomScene): string | null {
  if (scene.name.trim() === '') return 'Give the scene a name.';
  const picture = scene.layers.findIndex((l) => l.type === 'image' && l.src === '');
  if (picture >= 0) return `Layer ${picture + 1}: choose a picture or remove the layer.`;
  const parsed = customSceneSchema.safeParse(scene);
  return parsed.success ? null : (parsed.error.issues[0]?.message ?? 'This scene is not valid.');
}

/**
 * Saves a scene, or says why it cannot be. When the browser refuses to store it, everything is put back,
 * so what is on screen is what a reload shows.
 */
export function trySaveScene(scene: CustomScene): string | null {
  const problem = sceneProblem(scene);
  if (problem) return problem;

  const { config, saveScene, setConfig } = useConfigStore.getState();
  const others = (config.scenes ?? []).filter((s) => s.id !== scene.id);
  if (others.length >= MAX_CUSTOM_SCENES) return `You can keep ${MAX_CUSTOM_SCENES} scenes. Delete one first.`;
  if (!customScenesSchema.safeParse([...others, scene]).success) {
    return 'The pictures of all your scenes together are too large. Remove one, or use an image address.';
  }
  try {
    saveScene({ ...scene, name: scene.name.trim() });
    return null;
  } catch {
    try {
      setConfig(config);
    } catch {
      // Storage refuses even the old value; the in-memory value is still restored.
    }
    return STORAGE_ERROR;
  }
}
