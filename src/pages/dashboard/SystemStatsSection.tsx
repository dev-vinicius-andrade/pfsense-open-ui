import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Grid,
  LinearProgress,
  Skeleton,
  Typography,
} from '@mui/material';
import { GaugeChart } from '@/components/charts/GaugeChart';
import { fetchSystemStatus } from '@/api/modules/status';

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
  chartType: 'gauge',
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
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Grid container spacing={3}>
          {[1, 2, 3].map((i) => (
            <Grid size={{ xs: 12, sm: 4 }} key={i}>
              <Card>
                <CardContent sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                  <Skeleton variant="circular" width={100} height={100} />
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
        <Grid container spacing={3}>
          {[1, 2].map((i) => (
            <Grid size={{ xs: 12, sm: 6 }} key={i}>
              <Card>
                <CardContent>
                  <Skeleton variant="text" width="40%" />
                  <Skeleton variant="text" width="60%" />
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      </Box>
    );
  }

  const isLinear = config.chartType === 'linear';

  const visibleMetrics = [
    config.showCpu ? { key: 'cpu', value: data.cpu_usage, label: 'CPU Usage' } : null,
    config.showMemory ? { key: 'memory', value: data.memory_usage, label: 'Memory Usage' } : null,
    config.showDisk ? { key: 'disk', value: data.disk_usage, label: 'Disk Usage' } : null,
  ].filter(Boolean) as { key: string; value: number; label: string }[];

  const metricColumns = visibleMetrics.length > 0
    ? Math.max(1, Math.floor(12 / visibleMetrics.length))
    : 0;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Resource Usage Charts */}
      {visibleMetrics.length > 0 && (
        <Grid container spacing={3}>
          {visibleMetrics.map((metric) => (
            <Grid size={{ xs: 12, sm: metricColumns }} key={metric.key}>
              <Card>
                <CardContent sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
                  {isLinear ? (
                    <Box sx={{ width: '100%' }}>
                      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                        {metric.label}
                      </Typography>
                      <LinearProgress
                        variant="determinate"
                        value={Math.min(100, Math.max(0, metric.value))}
                        sx={{ height: 10, borderRadius: 5 }}
                      />
                      <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, display: 'block' }}>
                        {metric.value.toFixed(1)}%
                      </Typography>
                    </Box>
                  ) : (
                    <GaugeChart value={metric.value} label={metric.label} />
                  )}
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      {/* System Info Row */}
      {(config.showUptime || config.showLoadAverage) && (
        <Grid container spacing={3}>
          {config.showUptime && (
            <Grid size={{ xs: 12, sm: config.showLoadAverage ? 6 : 12 }}>
              <Card>
                <CardContent sx={{ py: 2.5 }}>
                  <Typography
                    variant="overline"
                    sx={{
                      fontSize: 11,
                      fontWeight: 600,
                      letterSpacing: 1.2,
                      color: 'text.secondary',
                      mb: 0.5,
                      display: 'block',
                    }}
                  >
                    Uptime
                  </Typography>
                  <Typography
                    variant="h5"
                    sx={{ fontWeight: 700, color: 'text.primary' }}
                  >
                    {formatUptime(data.uptime)}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          )}
          {config.showLoadAverage && (
            <Grid size={{ xs: 12, sm: config.showUptime ? 6 : 12 }}>
              <Card>
                <CardContent sx={{ py: 2.5 }}>
                  <Typography
                    variant="overline"
                    sx={{
                      fontSize: 11,
                      fontWeight: 600,
                      letterSpacing: 1.2,
                      color: 'text.secondary',
                      mb: 0.5,
                      display: 'block',
                    }}
                  >
                    Load Average
                  </Typography>
                  <Typography
                    variant="h5"
                    sx={{ fontWeight: 700, color: 'text.primary' }}
                  >
                    {(data.load_average ?? []).map((v) => v.toFixed(2)).join(' / ') || '—'}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          )}
        </Grid>
      )}
    </Box>
  );
}