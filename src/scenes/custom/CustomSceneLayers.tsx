import { useMemo } from 'react';
import { Box } from '@mui/material';
import type { SceneLayer } from '@/config/schema';
import {
  circuitTile,
  diagonalTile,
  diamondsTile,
  dotsTile,
  flakesTile,
  floorTile,
  gridTile,
  hillsTile,
  rainTile,
  skylineTile,
  wavesTile,
  type Tile,
} from '../backdrop/art';
import { DriftLayer } from '../backdrop/DriftLayer';
import { FloorGrid } from '../backdrop/FloorGrid';
import { SceneImage } from './SceneImage';
import type { PaintedLayer } from './paintScene';

type LayerOf<T extends SceneLayer['type']> = Extract<SceneLayer, { type: T }>;

const FILL = { position: 'absolute', inset: 0 } as const;

/** Seconds to cross `distance` px at `pace` px/s; 0 (still) at speed 0. */
const secondsFor = (distance: number, pace: number, speed: number) =>
  speed === 0 ? 0 : Math.round((distance / (pace * speed)) * 10) / 10;

function patternTile({ pattern, color }: LayerOf<'pattern'>): Tile {
  switch (pattern) {
    case 'grid':
      return gridTile(color);
    case 'dots':
      return dotsTile(color);
    case 'diagonal':
      return diagonalTile(color);
    case 'waves':
      return wavesTile(color);
    case 'diamonds':
      return diamondsTile(color);
    case 'circuit':
      return circuitTile('all', color, color);
    case 'floor':
      return floorTile(color);
    case 'hills':
      return hillsTile(color);
    case 'skyline':
      return skylineTile({ seed: 17, width: 1320, height: 280, roofs: [0.25, 0.95], widths: [44, 104] }, color);
  }
}

function PatternLayer({ layer, opacity }: { layer: LayerOf<'pattern'>; opacity: number }) {
  // `layer` is a new object on every slider step; the drawing depends on two of its fields.
  const { pattern, color, scale, speed } = layer;
  const tile = useMemo(() => patternTile({ pattern, color } as LayerOf<'pattern'>), [pattern, color]);
  if (pattern === 'floor') {
    return <FloorGrid tile={tile} scale={scale} seconds={secondsFor(90, 15, speed)} opacity={opacity} />;
  }
  const bottom = pattern === 'hills' || pattern === 'skyline';
  return (
    <DriftLayer
      name={pattern}
      tile={tile}
      scale={scale}
      dx={-1}
      seconds={secondsFor(tile.width * scale, 12, speed)}
      opacity={opacity}
      anchor={bottom ? 'bottom' : 'fill'}
    />
  );
}

function ParticleLayer({ layer, opacity }: { layer: LayerOf<'particles'>; opacity: number }) {
  const { kind, color, density, size, speed } = layer;
  const tiles = useMemo(() => {
    const far = Math.ceil(density / 2);
    const near = density - far;
    if (kind === 'rain') {
      return [
        rainTile(color, { seed: 5, count: far, size: size * 0.8 }),
        rainTile(color, { seed: 12, count: near, size: size * 1.2, width: 340, height: 600 }),
      ];
    }
    const radius = ({ stars: [0.4, 1.3], snow: [1.4, 3.4], embers: [0.9, 2.2] } as Record<typeof kind, [number, number]>)[kind];
    return [
      flakesTile(color, { seed: 9, count: far, size: size * 0.75, radius }),
      flakesTile(color, { seed: 26, count: near, size, radius, side: 420 }),
    ];
  }, [kind, color, density, size]);

  if (kind === 'rain') {
    return (
      <Box sx={{ position: 'absolute', inset: '-25%', transform: 'rotate(9deg)' }}>
        {tiles.map((tile, i) => (
          <DriftLayer key={i} name="rain" tile={tile} dy={1} seconds={secondsFor(tile.height, i === 0 ? 300 : 480, speed)} opacity={opacity} />
        ))}
      </Box>
    );
  }
  const [dx, dy, pace] = ({ stars: [-1, -1, 3], snow: [0, 1, 26], embers: [0, -1, 22] } as const)[kind];
  return tiles.map((tile, i) => (
    <DriftLayer key={i} name={kind} tile={tile} dx={dx} dy={dy} seconds={secondsFor(tile.height, i === 0 ? pace : pace * 1.6, speed)} opacity={opacity} />
  ));
}

function gradientImage({ shape, colors, angle, x, y }: LayerOf<'gradient'>): string {
  const stops = colors.join(', ');
  return shape === 'linear' ? `linear-gradient(${angle}deg, ${stops})` : `radial-gradient(circle farthest-corner at ${x}% ${y}%, ${stops})`;
}

/**
 * Draws the layers of a user-defined scene, back to front. This is the only place where a recipe becomes
 * styles, and only from its colours, numbers and fixed choices; the picture is an `<img>` source.
 */
export function CustomSceneLayers({ layers }: { layers: PaintedLayer[] }) {
  return layers.map(({ layer, opacity }, i) => {
    switch (layer.type) {
      case 'solid':
        return <Box key={i} data-scene-layer="solid" sx={FILL} style={{ backgroundColor: layer.color, opacity }} />;
      case 'gradient':
        return <Box key={i} data-scene-layer="gradient" sx={FILL} style={{ backgroundImage: gradientImage(layer), opacity }} />;
      case 'pattern':
        return <PatternLayer key={i} layer={layer} opacity={opacity} />;
      case 'particles':
        return <ParticleLayer key={i} layer={layer} opacity={opacity} />;
      case 'image':
        return <SceneImage key={i} src={layer.src} opacity={opacity} />;
    }
  });
}
