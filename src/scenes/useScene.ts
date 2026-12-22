import { useMemo } from 'react';
import type { SceneRef } from '@/config/schema';
import { useConfigStore } from '@/stores/configStore';
import { resolveScene, type SceneSource } from './resolveScene';

/** The scene a saved setting names, looked up among the built-in and the user-defined ones. */
export function useScene(ref: SceneRef | 'image' | undefined): SceneSource | undefined {
  const scenes = useConfigStore((s) => s.config.scenes);
  return useMemo(() => resolveScene(ref, scenes), [ref, scenes]);
}
