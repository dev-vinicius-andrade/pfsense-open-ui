import type { ReactNode } from 'react';
import { Box } from '@mui/material';
import { SceneArt } from './SceneArt';
import type { SceneSource } from './resolveScene';

/** The screen a thumbnail shrinks, px: scenes are drawn at this size so their details keep their proportions. */
const STAGE = { width: 1280, height: 800 } as const;

interface SceneThumbProps {
  /** Undefined shows the plain theme background. */
  scene?: SceneSource;
  surface: 'app' | 'sign-in';
  accent?: string;
  /** Drawn width, px; the height follows. */
  width: number;
  /** Let it move (the editor's preview). Pickers stay still. */
  moving?: boolean;
  /** Drawn on top, on the full-size stage. */
  children?: ReactNode;
}

/** A small picture of a scene: the real artwork, scaled down. Decorative, so hidden from assistive tech. */
export function SceneThumb({ scene, surface, accent, width, moving = false, children }: SceneThumbProps) {
  const scale = width / STAGE.width;
  return (
    <Box
      aria-hidden="true"
      sx={{ position: 'relative', width, height: STAGE.height * scale, overflow: 'hidden', bgcolor: 'background.default', flexShrink: 0 }}
    >
      <Box
        sx={{ position: 'absolute', top: 0, left: 0, ...STAGE, transformOrigin: '0 0', pointerEvents: 'none' }}
        style={{ transform: `scale(${scale})` }}
      >
        {scene && <SceneArt scene={scene} surface={surface} accent={accent} still={!moving} />}
        {children}
      </Box>
    </Box>
  );
}
