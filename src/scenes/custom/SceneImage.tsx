import { useState } from 'react';
import { Box } from '@mui/material';
import { safeLoginImage } from '../login/image/safeLoginImage';

/**
 * A scene's picture, covering the box. An `<img>`, so the address never goes into CSS; checked again here,
 * and hidden until it has loaded so a broken-image icon never shows.
 */
export function SceneImage({ src, opacity }: { src: string; opacity: number }) {
  const safe = safeLoginImage(src);
  const [loaded, setLoaded] = useState<string | null>(null);
  if (!safe) return null;
  return (
    <Box
      component="img"
      data-scene-layer="image"
      src={safe}
      alt=""
      draggable={false}
      decoding="async"
      referrerPolicy="no-referrer"
      onLoad={() => setLoaded(safe)}
      onError={() => setLoaded(null)}
      style={{ opacity: loaded === safe ? opacity : 0 }}
      sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', userSelect: 'none' }}
    />
  );
}
