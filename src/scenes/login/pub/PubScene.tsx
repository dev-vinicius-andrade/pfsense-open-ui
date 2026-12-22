import { useId, type ReactNode } from 'react';
import { Box } from '@mui/material';
import { BRASS } from './palette';

// Vertical planks in two tones with dark seams.
const PLANKS = [
  'linear-gradient(180deg, rgba(0, 0, 0, 0.35), rgba(0, 0, 0, 0) 18%)',
  'repeating-linear-gradient(90deg, #3a2316 0 76px, #24150c 76px 79px, #472b1a 79px 155px, #24150c 155px 158px)',
].join(', ');

const LAMP_GLOW = (x: string) =>
  `radial-gradient(ellipse 30% 52% at ${x} 0%, rgba(255, 178, 92, 0.42), rgba(255, 150, 60, 0.12) 55%, transparent 75%)`;

/** A pendant lamp: cord, brass-rimmed green glass shade and a warm bulb. */
function Lamp({ x }: { x: { xs: string; sm: string } }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  return (
    <Box
      aria-hidden
      sx={{
        position: 'absolute',
        top: 0,
        left: x,
        transform: 'translateX(-50%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        width: { xs: 64, sm: 96, md: 124 },
      }}
    >
      <Box sx={{ width: 2, height: { xs: 26, sm: 46, md: 60 }, bgcolor: '#0d0806' }} />
      <Box
        component="svg"
        viewBox="0 0 96 46"
        sx={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible' }}
      >
        <defs>
          <linearGradient id={`${id}-shade`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#0f3a24" />
            <stop offset="0.45" stopColor="#2f7a4f" />
            <stop offset="1" stopColor="#0c2f1d" />
          </linearGradient>
          <radialGradient id={`${id}-bulb`} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#fffbe8" />
            <stop offset="0.5" stopColor="#ffd98a" />
            <stop offset="1" stopColor="#ffb85c" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="48" cy="44" rx="20" ry="9" fill={`url(#${id}-bulb)`} />
        <rect x="42" y="0" width="12" height="7" rx="2" fill={BRASS} />
        <path d="M 40 6 C 22 10, 8 26, 4 40 L 92 40 C 88 26, 74 10, 56 6 Z" fill={`url(#${id}-shade)`} />
        <path d="M 40 6 C 30 9, 20 18, 14 28" fill="none" stroke="rgba(255, 255, 255, 0.25)" strokeWidth="2" />
        <rect x="2" y="38" width="92" height="4" rx="2" fill={BRASS} />
      </Box>
    </Box>
  );
}

/** A corner pub: dark wall, wood wainscot with a chair rail, two pendant lamps and their warm glow. */
export function PubScene({ children }: { children: ReactNode }) {
  return (
    <Box
      sx={{
        position: 'relative',
        minHeight: '100vh',
        overflow: 'hidden',
        bgcolor: '#1c130e',
        colorScheme: 'dark',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        pt: { xs: 12, sm: 14 },
        pb: { xs: 5, sm: 6 },
        px: 2,
      }}
    >
      {/* Wall: dark plaster with a faint vertical texture. */}
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          inset: 0,
          background: [
            'repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.012) 0 3px, transparent 3px 9px)',
            'linear-gradient(180deg, #24180f 0%, #1a110b 60%)',
          ].join(', '),
        }}
      />
      {/* Wainscot and chair rail. */}
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: '40%',
          background: PLANKS,
          '&::before': {
            content: '""',
            position: 'absolute',
            left: 0,
            right: 0,
            top: -12,
            height: 14,
            background: 'linear-gradient(180deg, #6a4128 0%, #4a2b19 45%, #2b180d 100%)',
            boxShadow: '0 4px 8px rgba(0, 0, 0, 0.55)',
          },
        }}
      />
      {/* Warm light from the lamps, over wall and wood. */}
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          background: {
            xs: [LAMP_GLOW('16%'), LAMP_GLOW('84%')].join(', '),
            sm: [LAMP_GLOW('22%'), LAMP_GLOW('78%')].join(', '),
          },
        }}
      />
      <Lamp x={{ xs: '16%', sm: '22%' }} />
      <Lamp x={{ xs: '84%', sm: '78%' }} />
      <Box sx={{ position: 'relative', zIndex: 1, width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        {children}
      </Box>
    </Box>
  );
}
