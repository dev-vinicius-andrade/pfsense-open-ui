import { useMemo } from 'react';
import { Box } from '@mui/material';
import {
  circuitTile,
  curtainTile,
  floorTile,
  hillsTile,
  rainTile,
  skylineTile,
  skylineWindowsTile,
  sunTile,
  flakesTile,
  type SkylineOptions,
} from './art';
import { DriftLayer } from './DriftLayer';
import { FLOOR_HEIGHT, FloorGrid } from './FloorGrid';
import { NO_MOTION, breathe, wander } from './motion';
import { FILL, vignette, type SceneDrawerProps } from './scenePalette';

const BREATHE = breathe(0.6);

const FAR_CITY: SkylineOptions = { seed: 17, width: 1320, height: 340, roofs: [0.3, 0.95], widths: [44, 92] };
const NEAR_CITY: SkylineOptions = { seed: 71, width: 1560, height: 230, roofs: [0.22, 0.9], widths: [62, 134] };

/** A city at night: two rows of tower blocks with lit windows under a few stars. */
export function SkylineBackdrop({ palette }: SceneDrawerProps) {
  const { overlays, lines } = palette;
  const tiles = useMemo(
    () => ({
      stars: flakesTile(lines.star, { seed: 41, count: 18, radius: [0.5, 1.4], side: 340 }),
      far: skylineTile(FAR_CITY, overlays.far),
      farWindows: skylineWindowsTile(FAR_CITY, lines.windowCool, 0),
      near: skylineTile(NEAR_CITY, overlays.near),
      nearA: skylineWindowsTile(NEAR_CITY, lines.windowWarm, 0),
      nearB: skylineWindowsTile(NEAR_CITY, lines.windowWarm, 1),
    }),
    [overlays.far, overlays.near, lines.star, lines.windowCool, lines.windowWarm],
  );
  return (
    <>
      <DriftLayer name="stars" tile={tiles.stars} twinkle={11} />
      <Box sx={{ ...FILL, backgroundImage: `radial-gradient(ellipse 80% 55% at 50% 100%, ${overlays.haze}, transparent 100%)` }} />
      <DriftLayer name="far-city" tile={tiles.far} anchor="bottom" />
      <DriftLayer name="far-windows" tile={tiles.farWindows} anchor="bottom" twinkle={19} />
      <DriftLayer name="near-city" tile={tiles.near} anchor="bottom" />
      <DriftLayer name="near-windows" tile={tiles.nearA} anchor="bottom" />
      <DriftLayer name="near-windows" tile={tiles.nearB} anchor="bottom" twinkle={13} />
      <Box sx={vignette(overlays.vignette)} />
    </>
  );
}

/** A striped sun going down over a grid floor that rolls towards you. */
export function NeonGridBackdrop({ palette }: SceneDrawerProps) {
  const { overlays, lines } = palette;
  const tiles = useMemo(
    () => ({
      stars: flakesTile(lines.star, { seed: 53, count: 16, radius: [0.5, 1.4], side: 320 }),
      sun: sunTile(overlays.sun),
      grid: floorTile(lines.grid),
    }),
    [overlays.sun, lines.star, lines.grid],
  );
  return (
    <>
      <DriftLayer name="stars" tile={tiles.stars} twinkle={12} />
      <Box
        sx={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: FLOOR_HEIGHT,
          height: '50%',
          backgroundImage: tiles.sun.image,
          // Taller than its box: the floor hides the lower part.
          backgroundSize: 'auto 135%',
          backgroundRepeat: 'no-repeat',
          backgroundPosition: 'center top',
        }}
      />
      <Box
        sx={{
          ...FILL,
          backgroundImage: `radial-gradient(ellipse 70% 30% at 50% 62%, ${overlays.glow}, transparent 100%)`,
          animation: `${BREATHE} 10s ease-in-out infinite alternate`,
          ...NO_MOTION,
        }}
      />
      <Box sx={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: FLOOR_HEIGHT, backgroundColor: overlays.floor }} />
      <FloorGrid tile={tiles.grid} seconds={6} />
      <Box
        sx={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: FLOOR_HEIGHT,
          height: 2,
          backgroundImage: `linear-gradient(90deg, transparent, ${lines.horizon} 25%, ${lines.horizon} 75%, transparent)`,
        }}
      />
      <Box sx={vignette(overlays.vignette)} />
    </>
  );
}

const LAMPS: { x: string; y: string; size: string; color: 'lampWarm' | 'lampCool'; seconds: number }[] = [
  { x: '14%', y: '64%', size: '34%', color: 'lampWarm', seconds: 14 },
  { x: '38%', y: '82%', size: '26%', color: 'lampCool', seconds: 19 },
  { x: '66%', y: '70%', size: '30%', color: 'lampWarm', seconds: 23 },
  { x: '88%', y: '58%', size: '38%', color: 'lampCool', seconds: 17 },
];

/** Slanted rain in front of blurred street lamps. */
export function RainBackdrop({ palette }: SceneDrawerProps) {
  const { overlays, lines } = palette;
  const tiles = useMemo(
    () => ({
      far: rainTile(lines.dropFar, { seed: 5, count: 30, size: 0.7, width: 260, height: 420 }),
      near: rainTile(lines.dropNear, { seed: 12, count: 12, size: 1.25, width: 380, height: 620 }),
    }),
    [lines.dropFar, lines.dropNear],
  );
  return (
    <>
      {LAMPS.map((lamp) => (
        <Box
          key={lamp.x}
          sx={{
            ...FILL,
            backgroundImage: `radial-gradient(ellipse ${lamp.size} ${lamp.size} at ${lamp.x} ${lamp.y}, ${overlays[lamp.color]}, transparent 100%)`,
            animation: `${BREATHE} ${lamp.seconds}s ease-in-out infinite alternate`,
            ...NO_MOTION,
          }}
        />
      ))}
      <Box sx={{ ...FILL, top: '55%', backgroundImage: `linear-gradient(180deg, transparent, ${overlays.mist})` }} />
      <Box sx={{ position: 'absolute', inset: '-25%', transform: 'rotate(9deg)' }}>
        <DriftLayer name="rain-far" tile={tiles.far} dy={1} seconds={1.5} />
        <DriftLayer name="rain-near" tile={tiles.near} dy={1} seconds={1.1} />
      </Box>
      <Box sx={vignette(overlays.vignette)} />
    </>
  );
}

/** Two curtains of northern light swaying over dark hills. */
export function AuroraBackdrop({ palette }: SceneDrawerProps) {
  const { overlays, lines } = palette;
  const tiles = useMemo(
    () => ({
      stars: flakesTile(lines.star, { seed: 29, count: 18, radius: [0.5, 1.5], side: 340 }),
      curtainA: curtainTile(overlays.curtainA, { seed: 3 }),
      curtainB: curtainTile(overlays.curtainB, { seed: 8, width: 1764, height: 520 }),
      ridge: hillsTile(overlays.ridge, { width: 1440, height: 170, phase: 1.1 }),
    }),
    [overlays.curtainA, overlays.curtainB, overlays.ridge, lines.star],
  );
  const curtain = (image: string, width: number, top: string, height: string, animation: string) => (
    <Box
      sx={{
        position: 'absolute',
        left: '-10%',
        right: '-10%',
        top,
        height,
        backgroundImage: image,
        backgroundSize: `${width}px 100%`,
        animation,
        ...NO_MOTION,
      }}
    />
  );
  return (
    <>
      <DriftLayer name="stars" tile={tiles.stars} twinkle={12} />
      {curtain(tiles.curtainB.image, tiles.curtainB.width, '-8%', '72%', `${wander} 70s ease-in-out infinite alternate, ${BREATHE} 17s ease-in-out infinite alternate`)}
      {curtain(tiles.curtainA.image, tiles.curtainA.width, '-2%', '80%', `${wander} 48s ease-in-out infinite alternate-reverse, ${BREATHE} 23s ease-in-out infinite alternate`)}
      <DriftLayer name="ridge" tile={tiles.ridge} anchor="bottom" />
      <Box sx={vignette(overlays.vignette)} />
    </>
  );
}

/** A circuit board: faint copper traces with a few that light up in turn. */
export function CircuitBackdrop({ palette }: SceneDrawerProps) {
  const { overlays, lines } = palette;
  const tiles = useMemo(
    () => ({
      traces: circuitTile('traces', lines.trace, lines.pad),
      litA: circuitTile('litA', lines.lit, lines.pad),
      litB: circuitTile('litB', lines.lit, lines.pad),
    }),
    [lines.trace, lines.lit, lines.pad],
  );
  return (
    <>
      <Box sx={{ ...FILL, backgroundImage: `radial-gradient(ellipse 60% 60% at 50% 40%, ${overlays.sheen}, transparent 100%)` }} />
      <DriftLayer name="traces" tile={tiles.traces} />
      <DriftLayer name="lit-a" tile={tiles.litA} twinkle={7} />
      <DriftLayer name="lit-b" tile={tiles.litB} twinkle={11} />
      <Box sx={vignette(overlays.vignette)} />
    </>
  );
}
