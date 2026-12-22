import { Box, Typography } from '@mui/material';
import type { MetricSample } from '@/lib/metricHistory';
import { captionSx } from './typeScale';
import { formatSpan } from './heroMetrics';

interface SparklineProps {
  samples: readonly MetricSample[];
  /** What the line shows, for the accessible name ("CPU"). */
  label: string;
  /** Fixed value domain; percent metrics use 0-100 so a flat 5% line does not look like a spike. */
  min?: number;
  max?: number;
  height: number;
  /** Line colour (a palette path such as 'primary.main' or 'error.main'). */
  color: string;
  unit?: string;
}

const VIEW_W = 100;

/**
 * Tiny dependency-free SVG line for a short metric history. With fewer than two samples it says
 * history is being collected instead of drawing a misleading flat line.
 */
export function Sparkline({ samples, label, min = 0, max = 100, height, color, unit = '%' }: SparklineProps) {
  if (samples.length < 2) {
    return (
      <Box sx={{ height, display: 'flex', alignItems: 'flex-end' }}>
        <Typography sx={{ ...captionSx, color: 'text.secondary' }}>Collecting history…</Typography>
      </Box>
    );
  }

  const values = samples.map((s) => s.v);
  const lo = Math.min(min, ...values);
  const hi = Math.max(max, ...values);
  const range = hi - lo || 1;
  const step = VIEW_W / (samples.length - 1);
  const pad = 1.5; // keep the stroke inside the box at 0 and 100
  const y = (v: number) => pad + (1 - (v - lo) / range) * (height - pad * 2);
  const points = samples.map((s, i) => `${(i * step).toFixed(2)},${y(s.v).toFixed(2)}`).join(' ');
  const area = `0,${height} ${points} ${VIEW_W},${height}`;
  const span = formatSpan(samples[samples.length - 1].t - samples[0].t);
  const low = Math.round(Math.min(...values));
  const high = Math.round(Math.max(...values));
  const name = `${label} over the last ${span}: ${low}${unit} to ${high}${unit}`;

  return (
    <Box
      component="svg"
      role="img"
      aria-label={name}
      viewBox={`0 0 ${VIEW_W} ${height}`}
      preserveAspectRatio="none"
      sx={{ display: 'block', width: '100%', height, color, overflow: 'visible' }}
    >
      <title>{name}</title>
      <polygon points={area} fill="currentColor" opacity={0.12} />
      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </Box>
  );
}
