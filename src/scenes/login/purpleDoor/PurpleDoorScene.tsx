import { useMemo, type ReactNode } from 'react';
import { Box } from '@mui/material';
import { GOLD_DARK, GOLD_LIGHT, doorColours } from './palette';

const FRAME_WIDTH = 'clamp(16px, 2.4vw, 34px)';

// Only darker lines, so text on the door never loses contrast.
const WOOD_GRAIN = [
  'repeating-linear-gradient(90deg, rgba(0, 0, 0, 0.035) 0 2px, transparent 2px 11px, rgba(0, 0, 0, 0.05) 11px 12px, transparent 12px 27px)',
  'repeating-linear-gradient(90deg, transparent 0 43px, rgba(0, 0, 0, 0.045) 43px 45px, transparent 45px 71px)',
  'repeating-linear-gradient(90deg, transparent 0 117px, rgba(40, 10, 60, 0.06) 117px 121px, transparent 121px 163px)',
].join(', ');

const BRASS = `radial-gradient(circle at 34% 30%, #fff7cf 0%, ${GOLD_LIGHT} 22%, #c9a227 48%, #8a6510 82%, #5e430a 100%)`;

function Hinge({ edge }: { edge: 'top' | 'bottom' }) {
  return (
    <Box
      aria-hidden
      sx={{
        position: 'absolute',
        [edge]: '13%',
        left: `calc(${FRAME_WIDTH} - 7px)`,
        width: 14,
        height: { xs: 48, sm: 68 },
        borderRadius: '3px',
        background: [
          'repeating-linear-gradient(180deg, transparent 0 15px, rgba(60, 40, 0, 0.55) 15px 16px, transparent 16px 17px)',
          `linear-gradient(90deg, #7d5e12 0%, ${GOLD_LIGHT} 45%, #e9c94f 55%, ${GOLD_DARK} 100%)`,
        ].join(', '),
        boxShadow: '1px 2px 3px rgba(0, 0, 0, 0.4)',
      }}
    />
  );
}

function Deadbolt() {
  return (
    <Box
      aria-hidden
      sx={{
        position: 'absolute',
        left: `calc(${FRAME_WIDTH} + clamp(14px, 3.5vw, 56px))`,
        top: { xs: 'auto', sm: '50%' },
        bottom: { xs: 22, sm: 'auto' },
        width: { xs: 36, sm: 46 },
        height: { xs: 36, sm: 46 },
        borderRadius: '50%',
        background: BRASS,
        boxShadow: `0 0 0 3px ${GOLD_DARK}, 0 0 0 4px #5e430a, 2px 4px 8px rgba(0, 0, 0, 0.45)`,
        transform: { sm: 'translateY(-50%)' },
        // The key slot.
        '&::after': {
          content: '""',
          position: 'absolute',
          left: '50%',
          top: '50%',
          width: '16%',
          height: '46%',
          transform: 'translate(-50%, -50%)',
          borderRadius: '3px',
          background: 'linear-gradient(180deg, #2a1d02, #4a3505)',
          boxShadow: 'inset 0 1px 1px rgba(0, 0, 0, 0.6), 0 1px 0 rgba(255, 247, 207, 0.5)',
        },
      }}
    />
  );
}

/** The little glass eye in the door, above the frame. */
function Peephole() {
  return (
    <Box
      aria-hidden
      sx={{
        width: 22,
        height: 22,
        mb: { xs: 2, sm: 3 },
        borderRadius: '50%',
        background: 'radial-gradient(circle at 40% 35%, #6c7a99 0%, #1b1f2c 55%, #07080c 100%)',
        boxShadow: `0 0 0 4px ${GOLD_DARK}, 0 0 0 5px #5e430a, inset 0 0 3px rgba(0, 0, 0, 0.9), 1px 2px 5px rgba(0, 0, 0, 0.45)`,
      }}
    />
  );
}

/**
 * A flat apartment door, purple unless `accent` repaints it: raised panel, wood grain, frame strip
 * with hinges, brass deadbolt and peephole.
 */
export function PurpleDoorScene({ accent, children }: { accent?: string; children: ReactNode }) {
  const colours = useMemo(() => doorColours(accent), [accent]);
  return (
    <Box
      sx={{
        position: 'relative',
        minHeight: '100vh',
        overflow: 'hidden',
        bgcolor: colours.door,
        backgroundImage: WOOD_GRAIN,
        colorScheme: 'dark',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        py: { xs: 5, sm: 6 },
        pl: { xs: `calc(${FRAME_WIDTH} + 8px)`, sm: 4 },
        pr: { xs: 1.5, sm: 4 },
      }}
    >
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          top: { xs: '3%', sm: '6%' },
          bottom: { xs: '3%', sm: '6%' },
          left: { xs: `calc(${FRAME_WIDTH} + 4%)`, sm: `calc(${FRAME_WIDTH} + 9%)` },
          right: { xs: '4%', sm: '9%' },
          bgcolor: colours.panel,
          backgroundImage: WOOD_GRAIN,
          borderRadius: '4px',
          // A raised panel: light on the top and left bevel, shade on the bottom and right.
          boxShadow: [
            'inset 5px 5px 0 rgba(255, 255, 255, 0.07)',
            'inset -5px -5px 0 rgba(30, 10, 50, 0.16)',
            '0 0 0 3px rgba(40, 15, 70, 0.22)',
            '0 0 0 9px rgba(255, 255, 255, 0.035)',
          ].join(', '),
        }}
      />
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: 0,
          width: FRAME_WIDTH,
          background: `linear-gradient(90deg, ${colours.frameEdgeLeft} 0%, ${colours.frame} 55%, ${colours.frameEdgeRight} 100%)`,
          boxShadow: '3px 0 8px rgba(20, 5, 35, 0.4)',
        }}
      />
      <Hinge edge="top" />
      <Hinge edge="bottom" />
      <Deadbolt />
      <Box sx={{ position: 'relative', zIndex: 1, width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        <Peephole />
        {children}
      </Box>
    </Box>
  );
}
