import { useMemo, type ReactNode } from 'react';
import { Box } from '@mui/material';
import { keyframes } from '@mui/material/styles';
import { REDUCED_MOTION } from '../sceneTheme';
import { starfieldColours } from './palette';

interface StarLayer {
  /** Size of the repeating tile, px. The layer slides one tile and loops. */
  tile: number;
  /** Seconds to slide one tile: far layers are slower. */
  seconds: number;
  /** Star radius, px. */
  radius: number;
  stars: [x: number, y: number, color: string][];
}

// Three depths of stars, each a tiled background of dots that slides left on the GPU.
const LAYERS: StarLayer[] = [
  {
    tile: 190,
    seconds: 150,
    radius: 0.6,
    stars: [
      [12, 30, '#ffffffb0'], [48, 150, '#cfe0ffa0'], [90, 72, '#ffffffa0'], [132, 14, '#ffffff90'],
      [166, 112, '#ffe9c8a0'], [30, 98, '#ffffff80'], [112, 168, '#ffffffa0'], [72, 6, '#cfe0ff90'],
      [150, 58, '#ffffff70'], [8, 178, '#ffffff90'],
    ],
  },
  {
    tile: 310,
    seconds: 95,
    radius: 0.9,
    stars: [
      [40, 60, '#ffffffd0'], [214, 32, '#dfe9ffc0'], [152, 196, '#ffffffc0'], [266, 252, '#fff1d6c0'],
      [92, 262, '#ffffffb0'], [286, 124, '#ffffffc0'],
    ],
  },
  {
    tile: 470,
    seconds: 55,
    radius: 1.3,
    stars: [
      [84, 122, '#ffffff'], [338, 64, '#e4edff'], [236, 356, '#ffffff'], [418, 284, '#fff4dc'],
    ],
  },
];

function starImage(layer: StarLayer): string {
  return layer.stars
    .map(([x, y, color]) => `radial-gradient(circle at ${x}px ${y}px, ${color} 0 ${layer.radius}px, transparent ${layer.radius + 0.9}px)`)
    .join(', ');
}

const DRIFT = LAYERS.map((layer) => keyframes`
  from { transform: translate3d(0, 0, 0); }
  to { transform: translate3d(-${layer.tile}px, 0, 0); }
`);

/** Height of the crawl window above the form. */
const CRAWL_HEIGHT = 'clamp(150px, 36vh, 400px)';

// The text starts just under the tilted plane and rolls until it has passed well beyond its far edge.
const ROLL = keyframes`
  from { transform: translate3d(0, 0, 0); }
  to { transform: translate3d(0, calc(-100% - ${CRAWL_HEIGHT} - 180px), 0); }
`;

function Crawl({ text, color }: { text: string; color: string }) {
  return (
    <Box
      sx={{
        position: 'relative',
        width: '100%',
        maxWidth: 860,
        height: CRAWL_HEIGHT,
        mb: { xs: 2, sm: 3 },
        overflow: 'hidden',
        perspective: '340px',
        perspectiveOrigin: '50% 40%',
        // Fades the text out as it recedes, and in as it enters.
        maskImage: 'linear-gradient(to bottom, transparent 0%, #000 42%, #000 86%, transparent 100%)',
        [REDUCED_MOTION]: { height: 'auto', overflow: 'visible', perspective: 'none', maskImage: 'none' },
      }}
    >
      <Box
        sx={{
          position: 'absolute',
          inset: 0,
          transformOrigin: '50% 100%',
          transform: 'rotateX(25deg)',
          [REDUCED_MOTION]: { position: 'relative', transform: 'none' },
        }}
      >
        <Box
          component="p"
          sx={{
            position: 'absolute',
            top: '100%',
            left: 0,
            right: 0,
            m: 0,
            px: { xs: 2, sm: 4 },
            color,
            fontWeight: 700,
            fontSize: { xs: '1.05rem', sm: '1.5rem', md: '1.8rem' },
            lineHeight: 1.5,
            letterSpacing: '0.05em',
            textTransform: 'uppercase',
            textAlign: 'justify',
            textAlignLast: 'center',
            animation: `${ROLL} 45s linear infinite`,
            // Start a few seconds in, so the first lines are already on screen when the page opens.
            animationDelay: '-7s',
            willChange: 'transform',
            [REDUCED_MOTION]: { position: 'static', animation: 'none', fontSize: { xs: '0.95rem', sm: '1.1rem' } },
          }}
        >
          {text}
        </Box>
      </Box>
    </Box>
  );
}

/** Deep space: three layers of drifting stars, a faint nebula, and a text crawl above the form. */
export function StarfieldScene({ crawl, accent, children }: { crawl: string; accent?: string; children: ReactNode }) {
  const crawlColor = useMemo(() => starfieldColours(accent).primary, [accent]);
  return (
    <Box
      sx={{
        position: 'relative',
        minHeight: '100vh',
        overflow: 'hidden',
        bgcolor: '#03040a',
        colorScheme: 'dark',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        py: { xs: 3, sm: 5 },
      }}
    >
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          inset: 0,
          background: [
            'radial-gradient(ellipse 60% 45% at 18% 22%, rgba(110, 54, 160, 0.22), transparent 70%)',
            'radial-gradient(ellipse 50% 40% at 82% 78%, rgba(30, 90, 160, 0.2), transparent 70%)',
            'radial-gradient(ellipse 40% 30% at 70% 18%, rgba(160, 60, 110, 0.1), transparent 70%)',
          ].join(', '),
        }}
      />
      {LAYERS.map((layer, i) => (
        <Box
          key={layer.tile}
          aria-hidden
          sx={{
            position: 'absolute',
            top: 0,
            left: 0,
            height: '100%',
            width: `calc(100% + ${layer.tile}px)`,
            backgroundImage: starImage(layer),
            backgroundSize: `${layer.tile}px ${layer.tile}px`,
            animation: `${DRIFT[i]} ${layer.seconds}s linear infinite`,
            willChange: 'transform',
            [REDUCED_MOTION]: { animation: 'none' },
          }}
        />
      ))}
      <Box sx={{ position: 'relative', zIndex: 1, width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <Crawl text={crawl} color={crawlColor} />
        {children}
      </Box>
    </Box>
  );
}
