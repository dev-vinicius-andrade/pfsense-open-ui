import { useQuery } from '@tanstack/react-query';
import {
  Alert,
  Box,
  Button,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { Tile } from './Tile';
import { StatusChip } from '@/components/shared/StatusChip';
import { fetchInterfaces } from '@/api/modules/status';
import type { InterfaceStatus } from '@/api/modules/status';

import { INTERFACES_DEFAULT_CONFIG, type InterfacesConfig } from './interfacesConfig';
import { bodySx, captionSx, chipCaptionSx, labelSx } from './typeScale';

const REFRESH_INTERVAL_MS = 30_000;

const cardGridSx = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))',
  gap: 1,
  ...chipCaptionSx,
} as const;

/** Body-size cells, uppercase label-style headers (dashboard type scale). */
const tableSx = {
  ...chipCaptionSx,
  '& .MuiTableCell-root': { ...bodySx, fontVariantNumeric: 'tabular-nums' },
  '& .MuiTableCell-head': labelSx,
} as const;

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

/**
 * Phones: one stacked row per interface (name + status, address, in/out) instead of
 * a table that scrolls sideways inside the panel.
 */
function InterfaceList({ interfaces, config }: { interfaces: InterfaceStatus[]; config: InterfacesConfig }) {
  return (
    <Box component="ul" aria-label="Interfaces" sx={{ listStyle: 'none', m: 0, p: 0, ...chipCaptionSx }}>
      {interfaces.map((iface) => (
        <Box
          component="li"
          key={iface.id}
          sx={{
            py: 1.25,
            borderBottom: '1px solid',
            borderColor: 'divider',
            '&:last-of-type': { borderBottom: 0 },
            minWidth: 0,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
            <Typography sx={{ ...bodySx, fontWeight: 600, minWidth: 0, overflowWrap: 'anywhere' }}>
              {iface.descr || iface.id}
            </Typography>
            {config.showStatus && (
              <Box sx={{ flexShrink: 0 }}>
                <StatusChip status={mapInterfaceStatus(iface.status)} />
              </Box>
            )}
          </Box>
          {config.showIp && (
            <Typography
              sx={{ ...captionSx, color: 'text.secondary', overflowWrap: 'anywhere', fontVariantNumeric: 'tabular-nums' }}
            >
              {iface.ipaddr || 'No IP assigned'}
            </Typography>
          )}
          {config.showInOut && (
            <Typography
              component="p"
              sx={{ ...captionSx, color: 'text.secondary', m: 0, fontVariantNumeric: 'tabular-nums' }}
            >
              In {formatBytes(iface.in_bytes)} · Out {formatBytes(iface.out_bytes)}
            </Typography>
          )}
        </Box>
      ))}
    </Box>
  );
}

export function InterfacesSection({ config = INTERFACES_DEFAULT_CONFIG }: InterfacesSectionProps) {
  const theme = useTheme();
  const isPhone = useMediaQuery(theme.breakpoints.down('sm'));
  const { data, isLoading, isError, refetch } = useQuery({
    // Distinct from the ['interfaces'] key: this is the status shape (id = index), the others use the config shape (id = 'wan').
    queryKey: ['status', 'interfaces'],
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
      <Box sx={cardGridSx}>
        {[1, 2, 3].map((i) => (
          <Tile key={i}>
            <Skeleton variant="text" width="60%" />
            <Skeleton variant="text" width="40%" />
          </Tile>
        ))}
      </Box>
    );
  }

  if (!data || data.length === 0) {
    return <Typography sx={{ ...bodySx, color: 'text.secondary' }}>No interfaces found.</Typography>;
  }

  if (config.layout === 'table' && isPhone) {
    return <InterfaceList interfaces={data} config={config} />;
  }

  if (config.layout === 'table') {
    return (
      <Table size="small" sx={tableSx}>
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
    <Box sx={cardGridSx}>
      {data.map((iface: InterfaceStatus) => (
        <Tile key={iface.id}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, mb: 0.5 }}>
            <Typography noWrap sx={{ ...bodySx, fontWeight: 600, minWidth: 0 }}>
              {iface.descr || iface.id}
            </Typography>
            {config.showStatus && (
              <Box sx={{ flexShrink: 0 }}>
                <StatusChip status={mapInterfaceStatus(iface.status)} />
              </Box>
            )}
          </Box>
          {config.showIp && (
            <Typography noWrap sx={{ ...captionSx, color: 'text.secondary', mb: 0.75, fontVariantNumeric: 'tabular-nums' }}>
              {iface.ipaddr || 'No IP assigned'}
            </Typography>
          )}
          {config.showInOut && (
            <Box sx={{ ...captionSx, display: 'flex', gap: 2, fontVariantNumeric: 'tabular-nums' }}>
              <Box component="span" sx={{ color: 'text.secondary' }}>
                In <Box component="span" sx={{ color: 'text.primary', fontWeight: 600 }}>{formatBytes(iface.in_bytes)}</Box>
              </Box>
              <Box component="span" sx={{ color: 'text.secondary' }}>
                Out <Box component="span" sx={{ color: 'text.primary', fontWeight: 600 }}>{formatBytes(iface.out_bytes)}</Box>
              </Box>
            </Box>
          )}
        </Tile>
      ))}
    </Box>
  );
}
