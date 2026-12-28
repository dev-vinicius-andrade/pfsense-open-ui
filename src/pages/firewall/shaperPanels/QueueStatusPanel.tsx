import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert, Box, Skeleton, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
} from '@mui/material';
import { isMissingEndpoint, MISSING_COMPANION } from '@/api/companion';
import { fetchQueueStatus, shaperQueryKeys, type QueueStatus } from '@/api/modules/shaper';
import { EmptyState } from '@/components/shared/EmptyState';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import type { PanelLayout } from '@/layout/types';
import { queueRates, formatBits, type QueueSample } from '../queueRates';
import { SHAPER_PANELS } from '../shaperPanels';

export function QueueStatusPanel({ panelId, layout }: { panelId: string; layout?: PanelLayout }) {
  const definition = SHAPER_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout ? resolveComponentConfig(panelId, layout, definition) : {};
  const seconds = Math.max(1, (resolved.refreshSeconds as number) ?? 2);
  const showBorrows = (resolved.showBorrows as boolean) ?? true;
  const queryClient = useQueryClient();

  const status = useQuery({
    queryKey: shaperQueryKeys.status,
    queryFn: async (): Promise<QueueSample> => {
      const rows: QueueStatus[] = await fetchQueueStatus();
      return queueRates(rows, Date.now(), queryClient.getQueryData<QueueSample>(shaperQueryKeys.status));
    },
    refetchInterval: (query) => (query.state.error ? false : seconds * 1000),
    staleTime: 0,
  });

  if (status.isLoading) return <Skeleton height={96} />;
  if (status.isError) {
    return (
      <Alert severity={isMissingEndpoint(status.error) ? 'info' : 'error'}>
        {isMissingEndpoint(status.error) ? MISSING_COMPANION : 'Failed to read the queue status.'}
      </Alert>
    );
  }
  const rows = status.data?.rows ?? [];
  if (rows.length === 0) return <EmptyState message="Traffic shaping is not configured." />;

  return (
    <Box data-panel-id={panelId}>
      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Interface</TableCell>
              <TableCell>Queue</TableCell>
              <TableCell align="right">Packets/s</TableCell>
              <TableCell align="right">Bandwidth</TableCell>
              {showBorrows && <TableCell align="right">Borrows</TableCell>}
              {showBorrows && <TableCell align="right">Suspends</TableCell>}
              <TableCell align="right">Drops</TableCell>
              <TableCell align="right">Length</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={`${row.interface}:${row.name}`}>
                <TableCell>{row.interface}</TableCell>
                <TableCell sx={{ pl: row.parent ? 4 : 2 }}>{row.name}</TableCell>
                <TableCell align="right">{row.pps === null ? '-' : row.pps.toFixed(1)}</TableCell>
                <TableCell align="right">{formatBits(row.bps)}</TableCell>
                {showBorrows && <TableCell align="right">{row.borrows}</TableCell>}
                {showBorrows && <TableCell align="right">{row.suspends}</TableCell>}
                <TableCell align="right">{row.dropped}</TableCell>
                <TableCell align="right">{row.queue_length}/{row.queue_limit}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
}
