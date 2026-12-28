import { Fragment, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Alert, Box, Button, Skeleton, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { fetchSchedules, firewallQueryKeys } from '@/api/modules/firewall';
import {
  deleteLimiter, deleteLimiterQueue, fetchLimiters, saveLimiter, saveLimiterQueue, shaperQueryKeys,
  type Limiter, type LimiterQueue,
} from '@/api/modules/shaper';
import { EmptyState } from '@/components/shared/EmptyState';
import { RecordDialog } from '@/components/shared/RecordDialog';
import type { RecordValues } from '@/components/shared/recordBody';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import type { PanelLayout } from '@/layout/types';
import { limiterFields, NEW_LIMITER, NEW_LIMITER_QUEUE } from '../shaperFields';
import { SHAPER_PANELS } from '../shaperPanels';
import { Enabled, RowActions } from './shared';
import { useDeletion } from './useDeletion';

const MASKS: Record<string, string> = { none: '-', srcaddress: 'Source', dstaddress: 'Destination' };

export function LimitersPanel({ panelId, layout }: { panelId: string; layout?: PanelLayout }) {
  const definition = SHAPER_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout ? resolveComponentConfig(panelId, layout, definition) : {};
  const showDescription = (resolved.showDescription as boolean) ?? true;
  const showMask = (resolved.showMask as boolean) ?? true;

  const limiters = useQuery({ queryKey: shaperQueryKeys.limiters, queryFn: fetchLimiters });
  const schedules = useQuery({ queryKey: firewallQueryKeys.schedules, queryFn: fetchSchedules });
  const [limiter, setLimiter] = useState<{ row?: Limiter } | null>(null);
  const [queue, setQueue] = useState<{ parent: Limiter; row?: LimiterQueue } | null>(null);
  const deletion = useDeletion(shaperQueryKeys.limiters);

  return (
    <Box data-panel-id={panelId}>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1 }}>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setLimiter({})}>Add limiter</Button>
      </Box>
      {deletion.dialog}
      {limiters.isLoading && <Skeleton height={96} />}
      {limiters.isError && <Alert severity="error">Failed to load the limiters.</Alert>}
      {limiters.data?.length === 0 && <EmptyState message="No limiters." />}
      {!!limiters.data?.length && (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Limiter / Queue</TableCell>
                <TableCell>Bandwidth / Weight</TableCell>
                {showMask && <TableCell>Mask</TableCell>}
                {showDescription && <TableCell>Description</TableCell>}
                <TableCell>State</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {limiters.data.map((l) => (
                <Fragment key={l.id}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600 }}>{l.name}</TableCell>
                    <TableCell>
                      {(l.bandwidth ?? []).map((b) => `${b.bw} ${b.bwscale}${b.bwsched && b.bwsched !== 'none' ? ` (${b.bwsched})` : ''}`).join(', ')}
                    </TableCell>
                    {showMask && <TableCell>{MASKS[l.mask] ?? l.mask}</TableCell>}
                    {showDescription && <TableCell>{l.description || '-'}</TableCell>}
                    <TableCell><Enabled on={l.enabled} /></TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      <Button size="small" aria-label={`Add queue to ${l.name}`} onClick={() => setQueue({ parent: l })}>Add queue</Button>
                      <RowActions
                        name={`limiter ${l.name}`}
                        onEdit={() => setLimiter({ row: l })}
                        onDelete={() => deletion.ask({ name: `limiter ${l.name}`, remove: () => deleteLimiter(l.id) })}
                      />
                    </TableCell>
                  </TableRow>
                  {(l.queue ?? []).map((q) => (
                    <TableRow key={q.id}>
                      <TableCell sx={{ pl: 5 }}>{q.name}</TableCell>
                      <TableCell>{q.weight ?? '-'}</TableCell>
                      {showMask && <TableCell>{MASKS[q.mask] ?? q.mask}</TableCell>}
                      {showDescription && <TableCell>{q.description || '-'}</TableCell>}
                      <TableCell><Enabled on={q.enabled} /></TableCell>
                      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                        <RowActions
                          name={`queue ${q.name}`}
                          onEdit={() => setQueue({ parent: l, row: q })}
                          onDelete={() => deletion.ask({ name: `queue ${q.name}`, remove: () => deleteLimiterQueue(l.id, q.id) })}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </Fragment>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
      {limiter && (
        <RecordDialog
          title={limiter.row ? `Edit limiter ${limiter.row.name}` : 'Add limiter'}
          fields={limiterFields(false, (schedules.data?.data ?? []).map((s) => s.name))}
          initial={(limiter.row ?? NEW_LIMITER) as unknown as RecordValues}
          queryKey={shaperQueryKeys.limiters}
          submit={(body) => saveLimiter(body, limiter.row?.id)}
          onClose={() => setLimiter(null)}
        />
      )}
      {queue && (
        <RecordDialog
          title={queue.row ? `Edit queue ${queue.row.name}` : `Add queue to ${queue.parent.name}`}
          fields={limiterFields(true)}
          initial={(queue.row ?? NEW_LIMITER_QUEUE) as unknown as RecordValues}
          queryKey={shaperQueryKeys.limiters}
          submit={(body) => saveLimiterQueue(queue.parent.id, body, queue.row?.id)}
          onClose={() => setQueue(null)}
        />
      )}
    </Box>
  );
}
