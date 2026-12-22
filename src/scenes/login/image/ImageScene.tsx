import { useState, type ReactNode } from 'react';
import { Box } from '@mui/material';
import { safeLoginImage } from './safeLoginImage';

type LoadState = 'loading' | 'loaded' | 'failed';

// Darkens the picture, more towards the bottom, so the form and any light text stay readable.
const SCRIM = 'linear-gradient(180deg, rgba(0, 0, 0, 0.35) 0%, rgba(0, 0, 0, 0.5) 55%, rgba(0, 0, 0, 0.65) 100%)';

/**
 * The user's own picture behind the sign-in form, covering the page, under a dark scrim. Without a
 * picture, with one that fails the schema or one that fails to load, it is the plain page.
 *
 * The picture is an `<img>` with `object-fit: cover` (same look as a centred `background-size: cover`)
 * so the value never goes into CSS; it is also the load probe.
 */
export function ImageScene({ image, children }: { image?: string; children: ReactNode }) {
  const src = safeLoginImage(image);
  // Keyed by src: a new picture starts as loading again without an effect.
  const [load, setLoad] = useState<{ src: string | undefined; state: LoadState }>({ src, state: 'loading' });
  const state: LoadState = load.src === src ? load.state : 'loading';
  const showPicture = src !== undefined && state !== 'failed';

  return (
    <Box
      data-testid="image-scene"
      data-picture={src === undefined ? 'none' : state}
      sx={{
        position: 'relative',
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        bgcolor: 'background.default',
      }}
    >
      {showPicture && (
        <Box
          component="img"
          src={src}
          alt=""
          aria-hidden
          draggable={false}
          decoding="async"
          referrerPolicy="no-referrer"
          onLoad={() => setLoad({ src, state: 'loaded' })}
          onError={() => setLoad({ src, state: 'failed' })}
          sx={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'center',
            pointerEvents: 'none',
            userSelect: 'none',
            // Hidden until it has loaded, so a broken-image icon never shows.
            visibility: state === 'loaded' ? 'visible' : 'hidden',
          }}
        />
      )}
      {showPicture && state === 'loaded' && (
        <Box data-testid="image-scene-scrim" aria-hidden sx={{ position: 'absolute', inset: 0, backgroundImage: SCRIM, pointerEvents: 'none' }} />
      )}
      <Box sx={{ position: 'relative', zIndex: 1, width: '100%', display: 'flex', justifyContent: 'center', py: 4 }}>
        {children}
      </Box>
    </Box>
  );
}
