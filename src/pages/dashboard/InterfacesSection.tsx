import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Grid,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { StatusChip } from '@/components/shared/StatusChip';
import { fetchInterfaces } from '@/api/modules/status';
import type { InterfaceStatus } from '@/api/modules/status';

const REFRESH_INTERVAL_MS = 30_000;

export interface InterfacesConfig {
  layout: 'cards' | 'table';
  showInOut: boolean;
  showIp: boolean;
  showStatus: boolean;
}

export const INTERFACES_DEFAULT_CONFIG: InterfacesConfig = {
  layout: 'cards',
  showInOut: true,
  showIp: true,
  showStatus: true,
};

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}

function mapInterfaceStatus(status: InterfaceStatus['status']): 'online' | 'offline' | 'warning' | 'unknown' {
  if (status === 'up') return 'online';
  if (status === 'down') return 'offline';
  if (status === 'no carrier') return 'warning';
  return 'unknown';
}

interface InterfacesSectionProps {
  config?: InterfacesConfig;
}

export function InterfacesSection({ config = INTERFACES_DEFAULT_CONFIG }: InterfacesSectionProps) {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['interfaces'],
    queryFn: fetchInterfaces,
    refetchInterval: REFRESH_INTERVAL_MS,
  });

  if (isError) {
    return (
      <Alert severity="error" action={<Button size="small" onClick={() => void refetch()}>Retry</Button>}>
        Failed to load interface status.
      </Alert>
    );
  }

  if (isLoading) {
    return (
      <Grid container spacing={2}>
        {[1, 2, 3].map((i) => (
          <Grid size={{ xs: 12, sm: 6, md: 4 }} key={i}>
            <Card>
              <CardContent>
                <Skeleton variant="text" width="60%" />
                <Skeleton variant="text" width="40%" />
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>
    );
  }

  if (!data || data.length === 0) {
    return (
      <Card>
        <CardContent>
          <Typography color="text.secondary">No interfaces found.</Typography>
        </CardContent>
      </Card>
    );
  }

  if (config.layout === 'table') {
    return (
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell>Name</TableCell>
            {config.showStatus && <TableCell>Status</TableCell>}
            {config.showIp && <TableCell>IP Address</TableCell>}
            {config.showInOut && <TableCell>IN</TableCell>}
            {config.showInOut && <TableCell>OUT</TableCell>}
          </TableRow>
        </TableHead>
        <TableBody>
          {data.map((iface: InterfaceStatus) => (
            <TableRow key={iface.id}>
              <TableCell sx={{ fontWeight: 600 }}>{iface.descr || iface.id}</TableCell>
              {config.showStatus && (
                <TableCell>
                  <StatusChip status={mapInterfaceStatus(iface.status)} />
                </TableCell>
              )}
              {config.showIp && (
                <TableCell>{iface.ipaddr || 'No IP assigned'}</TableCell>
              )}
              {config.showInOut && (
                <TableCell>{formatBytes(iface.in_bytes)}</TableCell>
              )}
              {config.showInOut && (
                <TableCell>{formatBytes(iface.out_bytes)}</TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    );
  }

  return (
    <Grid container spacing={3}>
      {data.map((iface: InterfaceStatus) => (
        <Grid size={{ xs: 12, sm: 6, md: 4 }} key={iface.id}>
          <Card>
            <CardContent sx={{ p: 2.5 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 600, color: 'text.primary' }}>
                  {iface.descr || iface.id}
                </Typography>
                {config.showStatus && <StatusChip status={mapInterfaceStatus(iface.status)} />}
              </Box>
              {config.showIp && (
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                  {iface.ipaddr || 'No IP assigned'}
                </Typography>
              )}
              {config.showInOut && (
                <Box sx={{ display: 'flex', gap: 3 }}>
                  <Box>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontSize: 10, letterSpacing: 0.5 }}>
                      IN
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {formatBytes(iface.in_bytes)}
                    </Typography>
                  </Box>
                  <Box>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontSize: 10, letterSpacing: 0.5 }}>
                      OUT
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {formatBytes(iface.out_bytes)}
                    </Typography>
                  </Box>
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>
      ))}
    </Grid>
  );
}