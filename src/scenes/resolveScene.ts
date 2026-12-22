import { customSceneSchema, type CustomScene, type CustomSceneRef, type LoginSceneId, type SceneId } from '@/config/schema';
import { SCENE_OPTIONS } from './scenes';

const PREFIX = 'custom:';

/** A scene ready to draw: a built-in id, or the recipe of a user-defined one. */
export type SceneSource = SceneId | CustomScene;

export const customSceneRef = (id: string): CustomSceneRef => `${PREFIX}${id}`;

export const isCustomSceneRef = (ref: string | undefined): ref is CustomSceneRef => ref?.startsWith(PREFIX) ?? false;

/** How a scene is written in `layout.backdrop` and `login.scene`. */
export const sceneRefOf = (scene: SceneSource) => (typeof scene === 'string' ? scene : customSceneRef(scene.id));

/**
 * The scene `ref` names, or undefined when there is none: nothing set, `image` (not a scene of its own),
 * or a user-defined scene that is missing (deleted, or left out of a pack) or does not pass its schema.
 */
export function resolveScene(ref: string | undefined, scenes: readonly CustomScene[] | undefined): SceneSource | undefined {
  if (!ref) return undefined;
  if (isCustomSceneRef(ref)) {
    const scene = scenes?.find((s) => customSceneRef(s.id) === ref);
    return scene && customSceneSchema.safeParse(scene).success ? scene : undefined;
  }
  return SCENE_OPTIONS.find((option) => option.id === ref)?.id;
}

/** `login.scene`, or undefined (the plain page) when it names a user-defined scene that is not there. */
export function knownLoginScene(ref: LoginSceneId | undefined, scenes: readonly CustomScene[] | undefined): LoginSceneId | undefined {
  return isCustomSceneRef(ref) && !resolveScene(ref, scenes) ? undefined : ref;
}
