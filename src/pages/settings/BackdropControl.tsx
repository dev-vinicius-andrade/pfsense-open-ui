import { Box, Button, Typography } from '@mui/material';
import { sceneRefSchema } from '@/config/schema';
import { SCENE_OPTIONS } from '@/scenes/scenes';
import { BACKDROP_HINTS } from '@/scenes/backdrop/backdropHints';
import { SceneThumb } from '@/scenes/SceneThumb';
import { customSceneRef, resolveScene } from '@/scenes/resolveScene';
import { useConfigStore } from '@/stores/configStore';
import { ScenePicker, TILE_WIDTH, type ScenePickerOption } from './ScenePicker';

const NONE = 'none';

/** Picks the scene drawn behind the whole app (`layout.backdrop`): a built-in one, one of the user's own, or none. */
export function BackdropControl({ onOpenScenes }: { onOpenScenes?: () => void }) {
  const backdrop = useConfigStore((s) => s.config.layout.backdrop);
  const adminBackdrop = useConfigStore((s) => s.baseConfig?.layout.backdrop);
  const scenes = useConfigStore((s) => s.config.scenes);
  const updateLayout = useConfigStore((s) => s.updateLayout);

  const options: ScenePickerOption[] = [
    { value: NONE, label: 'None', hint: 'The plain theme background', preview: <SceneThumb surface="app" width={TILE_WIDTH} /> },
    ...SCENE_OPTIONS.map(({ id, label }) => ({
      value: id,
      label,
      hint: BACKDROP_HINTS[id],
      preview: <SceneThumb scene={id} surface="app" width={TILE_WIDTH} />,
    })),
    ...(scenes ?? []).map((scene) => ({
      value: customSceneRef(scene.id),
      label: scene.name,
      hint: 'Your own scene, made under Scenes',
      preview: <SceneThumb scene={scene} surface="app" width={TILE_WIDTH} />,
    })),
  ];

  const handleChange = (value: string) => {
    const parsed = sceneRefSchema.safeParse(value);
    updateLayout({ backdrop: parsed.success ? parsed.data : undefined });
  };

  return (
    <Box sx={{ mb: 4 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, mb: 1 }}>
        <Typography variant="h6" sx={{ flex: '1 1 auto' }}>
          Background scene
        </Typography>
        {onOpenScenes && (
          <Button size="small" onClick={onOpenScenes}>
            Make your own
          </Button>
        )}
        <Button size="small" onClick={() => updateLayout({ backdrop: adminBackdrop })} disabled={backdrop === adminBackdrop}>
          Reset to default
        </Button>
      </Box>
      <ScenePicker
        label="Background scene"
        value={resolveScene(backdrop, scenes) ? (backdrop ?? NONE) : NONE}
        options={options}
        onChange={handleChange}
      />
    </Box>
  );
}
