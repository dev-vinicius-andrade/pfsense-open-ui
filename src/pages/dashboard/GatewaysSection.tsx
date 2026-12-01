import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Button,
  Card,
  CardContent,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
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

export function GatewaysSection({ config }: GatewaysSectionProps) {
  const resolved = { ...DEFAULT_CONFIG, ...config };
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['gateways'],
    queryFn: fetchGateways,
    refetchInterval: REFRESH_INTERVAL_MS,
  });

  const cellSx = resolved.compactMode
    ? { py: 0.5, fontSize: '0.75rem' }
    : undefined;

  if (isError) {
    return (
      <Alert severity="error" action={<Button size="small" onClick={() => void refetch()}>Retry</Button>}>
        Failed to load gateway status.
      </Alert>
    );
  }

  return (
    <Card>
      <CardContent>
        {isLoading ? (
          <Skeleton variant="rectangular" height={120} />
        ) : !data || data.length === 0 ? (
          <Typography color="text.secondary">No gateways configured.</Typography>
        ) : (
          <TableContainer sx={{ minHeight: 120 }}>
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
      </CardContent>
    </Card>
  );
}