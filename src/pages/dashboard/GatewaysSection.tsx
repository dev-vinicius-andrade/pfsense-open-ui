import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Button,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { StatusChip } from '@/components/shared/StatusChip';
import { fetchGateways } from '@/api/modules/status';
import type { Gateway } from '@/api/modules/status';

const REFRESH_INTERVAL_MS = 30_000;

export interface GatewaysSectionConfig {
  showAddress: boolean;
  showLatency: boolean;
  showLoss: boolean;
  compactMode: boolean;
}

interface GatewaysSectionProps {
  config?: Partial<GatewaysSectionConfig>;
}

const DEFAULT_CONFIG: GatewaysSectionConfig = {
  showAddress: true,
  showLatency: true,
  showLoss: true,
  compactMode: false,
};

const formatMetric = (value: number | undefined) => value?.toFixed(1) ?? '—';

/**
 * Phones: one stacked row per gateway (name + status, address, latency/loss) instead of
 * a table that scrolls sideways inside the panel.
 */
function GatewayList({ gateways, config }: { gateways: Gateway[]; config: GatewaysSectionConfig }) {
  const metrics = (gw: Gateway) =>
    [
      config.showLatency ? `Latency ${formatMetric(gw.latency)} ms` : null,
      config.showLoss ? `Loss ${formatMetric(gw.loss)} %` : null,
    ].filter(Boolean).join(' · ');

  return (
    <Box component="ul" aria-label="Gateways" sx={{ listStyle: 'none', m: 0, p: 0 }}>
      {gateways.map((gw) => (
        <Box
          component="li"
          key={gw.name}
          sx={{
            py: config.compactMode ? 0.75 : 1.25,
            borderBottom: '1px solid',
            borderColor: 'divider',
            '&:last-of-type': { borderBottom: 0 },
            minWidth: 0,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
            <Typography variant="body2" sx={{ fontWeight: 500, minWidth: 0, overflowWrap: 'anywhere' }}>
              {gw.description || gw.name}
            </Typography>
            <StatusChip status={gw.status} />
          </Box>
          {config.showAddress && gw.address && (
            <Typography variant="body2" color="text.secondary" sx={{ fontFamily: 'monospace', overflowWrap: 'anywhere' }}>
              {gw.address}
            </Typography>
          )}
          {(config.showLatency || config.showLoss) && (
            <Typography variant="caption" color="text.secondary" component="p" sx={{ m: 0 }}>
              {metrics(gw)}
            </Typography>
          )}
        </Box>
      ))}
    </Box>
  );
}

export function GatewaysSection({ config }: GatewaysSectionProps) {
  const resolved = { ...DEFAULT_CONFIG, ...config };
  const theme = useTheme();
  const isPhone = useMediaQuery(theme.breakpoints.down('sm'));
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['gateways'],
    queryFn: fetchGateways,
    refetchInterval: REFRESH_INTERVAL_MS,
  });

  const cellSx = resolved.compactMode
    ? { py: 0.25, fontSize: '0.75rem' }
    : undefined;

  if (isError) {
    return (
      <Alert severity="error" action={<Button size="small" onClick={() => void refetch()}>Retry</Button>}>
        Failed to load gateway status.
      </Alert>
    );
  }

  return (
    <>
        {isLoading ? (
          <Skeleton variant="rectangular" height={80} />
        ) : !data || data.length === 0 ? (
          <Typography color="text.secondary">No gateways configured.</Typography>
        ) : isPhone ? (
          <GatewayList gateways={data} config={resolved} />
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={cellSx}>Name</TableCell>
                  {resolved.showAddress && <TableCell sx={cellSx}>Address</TableCell>}
                  <TableCell sx={cellSx}>Status</TableCell>
                  {resolved.showLatency && <TableCell align="right" sx={cellSx}>Latency (ms)</TableCell>}
                  {resolved.showLoss && <TableCell align="right" sx={cellSx}>Loss (%)</TableCell>}
                </TableRow>
              </TableHead>
              <TableBody>
                {data.map((gw: Gateway) => (
                  <TableRow
                    key={gw.name}
                    sx={{
                      '&:hover': {
                        bgcolor: 'action.hover',
                      },
                      transition: 'background-color 0.15s ease',
                    }}
                  >
                    <TableCell sx={{ fontWeight: 500, ...cellSx }}>{gw.description || gw.name}</TableCell>
                    {resolved.showAddress && <TableCell sx={cellSx}>{gw.address}</TableCell>}
                    <TableCell sx={cellSx}>
                      <StatusChip status={gw.status} />
                    </TableCell>
                    {resolved.showLatency && <TableCell align="right" sx={cellSx}>{gw.latency?.toFixed(1) ?? '—'}</TableCell>}
                    {resolved.showLoss && <TableCell align="right" sx={cellSx}>{gw.loss?.toFixed(1) ?? '—'}</TableCell>}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
    </>
  );
}