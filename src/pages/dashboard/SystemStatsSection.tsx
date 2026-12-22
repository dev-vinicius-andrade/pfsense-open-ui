import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Button,
  LinearProgress,
  Skeleton,
  Typography,
} from '@mui/material';
import { GaugeChart } from '@/components/charts/GaugeChart';
import { fetchSystemStatus } from '@/api/modules/status';
import { Tile } from './Tile';
import { bodySx, labelSx } from './typeScale';

const gridSx = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
  gap: 1,
} as const;

const REFRESH_INTERVAL_MS = 30_000;

export interface SystemStatsConfig {
  chartType: 'gauge' | 'linear';
  showCpu: boolean;
  showMemory: boolean;
  showDisk: boolean;
  showUptime: boolean;
  showLoadAverage: boolean;
}

function formatUptime(seconds: number): string {
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

interface SystemStatsSectionProps {
  config?: SystemStatsConfig;
}

const DEFAULT_CONFIG: SystemStatsConfig = {
  chartType: 'linear',
  showCpu: true,
  showMemory: true,
  showDisk: true,
  showUptime: true,
  showLoadAverage: true,
};

export function SystemStatsSection({ config = DEFAULT_CONFIG }: SystemStatsSectionProps) {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['system-status'],
    queryFn: fetchSystemStatus,
    refetchInterval: REFRESH_INTERVAL_MS,
  });

  if (isError) {
    return (
      <Alert severity="error" action={<Button size="small" onClick={() => void refetch()}>Retry</Button>}>
        Failed to load system status.
      </Alert>
    );
  }

  if (isLoading || !data) {
    return (
      <Box sx={gridSx}>
        {[1, 2, 3, 4, 5].map((i) => (
          <Tile key={i}>
            <Skeleton variant="text" width="50%" />
            <Skeleton variant="text" width="80%" />
          </Tile>
        ))}
      </Box>
    );
  }

  const isLinear = config.chartType === 'linear';

  const visibleMetrics = [
    config.showCpu ? { key: 'cpu', value: data.cpu_usage, label: 'CPU' } : null,
    config.showMemory ? { key: 'memory', value: data.memory_usage, label: 'Memory' } : null,
    config.showDisk ? { key: 'disk', value: data.disk_usage, label: 'Disk' } : null,
  ].filter(Boolean) as { key: string; value: number; label: string }[];

  return (
    <Box sx={gridSx}>
      {visibleMetrics.map((metric) => {
        const pct = Math.min(100, Math.max(0, metric.value));
        return (
          <Tile key={metric.key} sx={isLinear ? undefined : { display: 'flex', justifyContent: 'center' }}>
            {isLinear ? (
              <>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', mb: 0.75 }}>
                  <Typography sx={labelSx}>{metric.label}</Typography>
                  <Typography sx={{ ...bodySx, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
                    {metric.value.toFixed(1)}%
                  </Typography>
                </Box>
                <LinearProgress
                  variant="determinate"
                  value={pct}
                  color={pct >= 90 ? 'error' : pct >= 75 ? 'warning' : 'primary'}
                  sx={{ height: 6, borderRadius: 3 }}
                  aria-label={`${metric.label} usage`}
                />
              </>
            ) : (
              <GaugeChart value={metric.value} label={metric.label} size={72} thickness={6} />
            )}
          </Tile>
        );
      })}
      {config.showUptime && (
        <Tile>
          <Typography sx={labelSx}>Uptime</Typography>
          <Typography sx={{ ...bodySx, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
            {formatUptime(data.uptime)}
          </Typography>
        </Tile>
      )}
      {config.showLoadAverage && (
        <Tile>
          <Typography sx={labelSx}>Load average</Typography>
          <Typography sx={{ ...bodySx, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
            {(data.load_average ?? []).map((v) => v.toFixed(2)).join(' / ') || '—'}
          </Typography>
        </Tile>
      )}
    </Box>
  );
}
