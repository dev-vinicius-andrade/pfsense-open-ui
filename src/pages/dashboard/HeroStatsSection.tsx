import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Button, Skeleton, Tooltip, Typography } from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import ErrorIcon from '@mui/icons-material/Error';
import { fetchStateTableSize, fetchSystemStatus, type StateTableSize } from '@/api/modules/status';
import { useMetricHistory, type MetricSample } from '@/lib/metricHistory';
import { SYSTEM_METRIC_KEYS, useRecordSystemHistory } from '@/health/systemHistory';
import { Sparkline } from './Sparkline';
import {
  BAND_COLOR,
  BAND_LABEL,
  CPU_BANDS,
  DISK_BANDS,
  MEMORY_BANDS,
  STATES_BANDS,
  bandLevel,
  bandsText,
  compactNumber,
  formatSpan,
  splitUptime,
  HERO_STATS_DEFAULT_CONFIG,
  type HeroStatsConfig,
  type HeroTileSize,
  type BandLevel,
  type Bands,
} from './heroMetrics';
import { bodySx, captionSx, labelSx, valueSx } from './typeScale';

const REFRESH_INTERVAL_MS = 30_000;

const BAND_ICON: Record<BandLevel, typeof CheckCircleIcon> = {
  normal: CheckCircleIcon,
  warning: WarningAmberIcon,
  critical: ErrorIcon,
};

function gridSx(size: HeroTileSize) {
  return {
    display: 'grid',
    gridTemplateColumns: `repeat(auto-fit, minmax(${size === 'large' ? 168 : 140}px, 1fr))`,
    gap: 1,
  } as const;
}

/** Status in words and an icon, so the colour is never the only signal. */
function StatusTag({ level }: { level: BandLevel }) {
  const Icon = BAND_ICON[level];
  const color = `${BAND_COLOR[level]}.main`;
  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, color, flexShrink: 0 }}>
      <Icon sx={{ fontSize: 16 }} aria-hidden />
      <Typography component="span" sx={{ ...captionSx, fontWeight: 600, color }}>
        {BAND_LABEL[level]}
      </Typography>
    </Box>
  );
}

interface HeroTileProps {
  label: string;
  value: string;
  unit?: string;
  context: string;
  level?: BandLevel;
  tooltip: string;
  size: HeroTileSize;
  children?: ReactNode;
}

export function HeroTile({ label, value, unit, context, level, tooltip, size, children }: HeroTileProps) {
  return (
    <Tooltip
      title={tooltip}
      describeChild
      arrow
      placement="top"
      enterDelay={300}
      slotProps={{ tooltip: { sx: { ...captionSx, maxWidth: 320 } } }}
    >
      <Box
        role="group"
        aria-label={label}
        tabIndex={0}
        data-level={level}
        sx={{
          bgcolor: 'action.hover',
          borderRadius: 1,
          p: size === 'large' ? 1.5 : 1,
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
          gap: 0.5,
          outline: 'none',
          '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: 2 },
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, minWidth: 0 }}>
          <Typography noWrap sx={labelSx}>{label}</Typography>
          {level && <StatusTag level={level} />}
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.5, minWidth: 0 }}>
          <Typography component="span" sx={valueSx(size)}>{value}</Typography>
          {unit && (
            <Typography component="span" sx={{ ...bodySx, color: 'text.secondary', fontWeight: 600 }}>
              {unit}
            </Typography>
          )}
        </Box>
        <Typography noWrap sx={{ ...captionSx, color: 'text.secondary' }} title={context}>
          {context}
        </Typography>
        {children}
      </Box>
    </Tooltip>
  );
}

function percentTooltip(what: string, bands: Bands, extra: string) {
  return `${what}. ${bandsText(bands)} ${extra}`.trim();
}

function peakContext(samples: readonly MetricSample[], fallback: string): string {
  if (samples.length < 2) return fallback;
  const peak = Math.round(Math.max(...samples.map((s) => s.v)));
  return `Peak ${peak}% in the last ${formatSpan(samples[samples.length - 1].t - samples[0].t)}`;
}

function StatesTile({ size, data, isError }: { size: HeroTileSize; data?: StateTableSize; isError: boolean }) {
  if (!data) {
    return (
      <HeroTile
        label="States"
        value="—"
        context={isError ? 'State table unavailable' : 'Loading…'}
        tooltip="Firewall state table entries in use."
        size={size}
      />
    );
  }
  const pct = data.usage_percent;
  return (
    <HeroTile
      label="States"
      value={compactNumber(data.count)}
      context={`of ${compactNumber(data.max)} max (${pct.toFixed(pct < 10 ? 1 : 0)}%)`}
      level={bandLevel(pct, STATES_BANDS)}
      tooltip={percentTooltip(
        `Firewall state table: ${data.count.toLocaleString()} of ${data.max.toLocaleString()} entries`,
        STATES_BANDS,
        'A full table drops new connections.',
      )}
      size={size}
    />
  );
}

interface HeroStatsSectionProps {
  config?: HeroStatsConfig;
}

/** One big number per tile: states, uptime, CPU, memory, disk (and optionally load), with history. */
export function HeroStatsSection({ config = HERO_STATS_DEFAULT_CONFIG }: HeroStatsSectionProps) {
  const system = useQuery({ queryKey: ['system-status'], queryFn: fetchSystemStatus, refetchInterval: REFRESH_INTERVAL_MS });
  const states = useQuery({
    queryKey: ['state-table-size'],
    queryFn: fetchStateTableSize,
    refetchInterval: REFRESH_INTERVAL_MS,
    enabled: config.showStates,
  });
  useRecordSystemHistory(system.data, system.dataUpdatedAt);
  const cpuHistory = useMetricHistory(SYSTEM_METRIC_KEYS.cpu);
  const memoryHistory = useMetricHistory(SYSTEM_METRIC_KEYS.memory);

  const size = config.tileSize;
  const sparkHeight = size === 'large' ? 28 : 20;
  const anyTile =
    config.showStates || config.showUptime || config.showCpu || config.showMemory || config.showDisk || config.showLoad;

  if (!anyTile) {
    return (
      <Typography sx={{ ...captionSx, color: 'text.secondary' }}>
        No tiles selected. Turn some on in this panel&apos;s settings.
      </Typography>
    );
  }

  if (system.isError) {
    return (
      <Alert severity="error" action={<Button size="small" onClick={() => void system.refetch()}>Retry</Button>}>
        Failed to load system status.
      </Alert>
    );
  }

  const data = system.data;
  if (system.isLoading || !data) {
    const count = [config.showStates, config.showUptime, config.showCpu, config.showMemory, config.showDisk, config.showLoad]
      .filter(Boolean).length;
    return (
      <Box sx={gridSx(size)} aria-busy="true">
        {Array.from({ length: count }, (_, i) => (
          <Box key={i} sx={{ bgcolor: 'action.hover', borderRadius: 1, p: size === 'large' ? 1.5 : 1 }}>
            <Skeleton variant="text" width="40%" />
            <Skeleton variant="text" width="60%" height={size === 'large' ? 40 : 34} />
            <Skeleton variant="text" width="80%" />
          </Box>
        ))}
      </Box>
    );
  }

  const spark = (samples: readonly MetricSample[], label: string, level: BandLevel) =>
    config.showSparklines ? (
      <Sparkline
        samples={samples}
        label={label}
        height={sparkHeight}
        color={level === 'normal' ? 'primary.main' : `${BAND_COLOR[level]}.main`}
      />
    ) : null;

  const [load1, load5, load15] = data.load_average;
  const cpuLevel = bandLevel(data.cpu_usage, CPU_BANDS);
  const memoryLevel = bandLevel(data.memory_usage, MEMORY_BANDS);
  const diskLevel = bandLevel(data.disk_usage, DISK_BANDS);
  const uptime = splitUptime(data.uptime);
  const upSince = new Date(system.dataUpdatedAt - data.uptime * 1000).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <Box sx={gridSx(size)}>
      {config.showStates && <StatesTile size={size} data={states.data} isError={states.isError} />}
      {config.showUptime && (
        <HeroTile
          label="Uptime"
          value={uptime.value}
          unit={uptime.unit}
          context={uptime.rest ? `${uptime.rest} · since ${upSince}` : `Up since ${upSince}`}
          tooltip={`Time since the firewall last booted (up since ${upSince}).`}
          size={size}
        />
      )}
      {config.showCpu && (
        <HeroTile
          label="CPU"
          value={String(Math.round(data.cpu_usage))}
          unit="%"
          context={`1-min load ${load1.toFixed(2)}${data.cpu_count ? ` on ${data.cpu_count} ${data.cpu_count === 1 ? 'core' : 'cores'}` : ''}`}
          level={cpuLevel}
          tooltip={percentTooltip(
            'CPU, estimated from the 1-minute load average divided by the number of cores',
            CPU_BANDS,
            'Short spikes are normal; CPU is not judged by Health.',
          )}
          size={size}
        >
          {spark(cpuHistory, 'CPU', cpuLevel)}
        </HeroTile>
      )}
      {config.showMemory && (
        <HeroTile
          label="Memory"
          value={String(Math.round(data.memory_usage))}
          unit="%"
          context={peakContext(memoryHistory, 'RAM in use')}
          level={memoryLevel}
          tooltip={percentTooltip('Memory in use', MEMORY_BANDS, 'Same thresholds as the Health verdict.')}
          size={size}
        >
          {spark(memoryHistory, 'Memory', memoryLevel)}
        </HeroTile>
      )}
      {config.showDisk && (
        <HeroTile
          label="Disk"
          value={String(Math.round(data.disk_usage))}
          unit="%"
          context={`Health warns at ${DISK_BANDS.warn}%`}
          level={diskLevel}
          tooltip={percentTooltip('Disk space in use', DISK_BANDS, 'Same thresholds as the Health verdict.')}
          size={size}
        />
      )}
      {config.showLoad && (
        <HeroTile
          label="Load"
          value={load1.toFixed(2)}
          context={`5 min ${load5.toFixed(2)} · 15 min ${load15.toFixed(2)}`}
          tooltip="Load average: processes running or waiting for a CPU, averaged over 1, 5 and 15 minutes. Compare it with the number of cores."
          size={size}
        />
      )}
    </Box>
  );
}
