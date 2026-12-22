import { useMemo, type ComponentType, type ReactNode } from 'react';
import { Box, useTheme } from '@mui/material';
import type { SxProps, Theme } from '@mui/material/styles';
import type { CustomScene, SceneId } from '@/config/schema';
import { AuroraBackdrop, CircuitBackdrop, NeonGridBackdrop, RainBackdrop, SkylineBackdrop } from './backdrop/ArtBackdrops';
import { PubBackdrop } from './backdrop/PubBackdrop';
import { PurpleDoorBackdrop } from './backdrop/PurpleDoorBackdrop';
import { StarfieldBackdrop } from './backdrop/StarfieldBackdrop';
import { resolveScenePalette, signInScenePalette, type SceneDrawerProps } from './backdrop/scenePalette';
import { CustomSceneLayers } from './custom/CustomSceneLayers';
import { paintForApp, paintForSignIn } from './custom/paintScene';
import { sceneRefOf, type SceneSource } from './resolveScene';

const DRAWERS: Record<SceneId, ComponentType<SceneDrawerProps>> = {
  starfield: StarfieldBackdrop,
  'purple-door': PurpleDoorBackdrop,
  pub: PubBackdrop,
  skyline: SkylineBackdrop,
  'neon-grid': NeonGridBackdrop,
  rain: RainBackdrop,
  aurora: AuroraBackdrop,
  circuit: CircuitBackdrop,
};

interface SceneArtProps {
  scene: SceneSource;
  /** `app`: toned to the theme so its text reads on the art. `sign-in`: full strength, the form has its own card. */
  surface: 'app' | 'sign-in';
  /** Sign-in only: `#rrggbb` main colour of a built-in scene (`login.accent`). */
  accent?: string;
  /** Stand still (thumbnails). */
  still?: boolean;
  testId?: string;
  sx?: SxProps<Theme>;
}

/** A scene filling its positioned parent. Never takes clicks and is hidden from assistive tech. */
export function SceneArt({ scene, ...rest }: SceneArtProps) {
  return typeof scene === 'string' ? <BuiltInArt scene={scene} {...rest} /> : <CustomArt scene={scene} {...rest} />;
}

type FrameProps = Pick<SceneArtProps, 'scene' | 'still' | 'testId' | 'sx'> & { background: SxProps<Theme>; children: ReactNode };

function Frame({ scene, still, testId, sx, background, children }: FrameProps) {
  return (
    <Box
      aria-hidden="true"
      data-testid={testId}
      data-scene={sceneRefOf(scene)}
      sx={[
        { position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden', contain: 'strict' },
        ...(Array.isArray(background) ? background : [background]),
        still === true && { '& *': { animation: 'none !important' } },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {children}
    </Box>
  );
}

function BuiltInArt({ scene, surface, accent, still, testId, sx }: Omit<SceneArtProps, 'scene'> & { scene: SceneId }) {
  const { mode, background, text } = useTheme().palette;
  const palette = useMemo(
    () =>
      surface === 'sign-in'
        ? signInScenePalette(scene, accent)
        : resolveScenePalette(scene, mode, { background: background.default, texts: [text.primary, text.secondary] }),
    [scene, surface, accent, mode, background.default, text.primary, text.secondary],
  );
  const Drawer = DRAWERS[scene];
  return (
    <Frame
      scene={scene}
      still={still}
      testId={testId}
      sx={sx}
      background={{
        backgroundColor: palette.base[1],
        backgroundImage: `linear-gradient(180deg, ${palette.base[0]}, ${palette.base[1]})`,
      }}
    >
      <Drawer palette={palette} />
    </Frame>
  );
}

function CustomArt({ scene, surface, still, testId, sx }: Omit<SceneArtProps, 'scene'> & { scene: CustomScene }) {
  const { mode, background, text } = useTheme().palette;
  const painted = useMemo(
    () =>
      surface === 'sign-in'
        ? paintForSignIn(scene)
        : paintForApp(scene, { mode, background: background.default, texts: [text.primary, text.secondary] }),
    [scene, surface, mode, background.default, text.primary, text.secondary],
  );
  return (
    <Frame scene={scene} still={still} testId={testId} sx={sx} background={{ backgroundColor: 'background.default' }}>
      <CustomSceneLayers layers={painted.layers} />
    </Frame>
  );
}
