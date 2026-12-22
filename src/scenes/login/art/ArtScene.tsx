import type { ReactNode } from 'react';
import { Box } from '@mui/material';
import { SceneArt } from '../../SceneArt';
import type { SceneSource } from '../../resolveScene';

/** A scene at full strength around the sign-in form, which sits on its own frosted card. */
export function ArtScene({ scene, accent, children }: { scene: SceneSource; accent?: string; children: ReactNode }) {
  return (
    <Box
      sx={{
        position: 'relative',
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      <SceneArt scene={scene} surface="sign-in" accent={accent} testId="sign-in-art" />
      <Box sx={{ position: 'relative', zIndex: 1, width: '100%', display: 'flex', justifyContent: 'center', py: 4 }}>{children}</Box>
    </Box>
  );
}
