import { Fragment, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Alert, Box, Button, Skeleton, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { fetchInterfaces } from '@/api/modules/interfaces';
import {
  deleteShaper, deleteShaperQueue, fetchShapers, saveShaper, saveShaperQueue, shaperQueryKeys,
  type Shaper, type ShaperQueue,
} from '@/api/modules/shaper';
import { EmptyState } from '@/components/shared/EmptyState';
import { RecordDialog } from '@/components/shared/RecordDialog';
import type { RecordValues } from '@/components/shared/recordBody';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import type { PanelLayout } from '@/layout/types';
import { queueFields, shaperFields } from '../shaperFields';
import { SHAPER_PANELS } from '../shaperPanels';
import { Enabled, RowActions } from './shared';
import { useDeletion } from './useDeletion';

const NEW_SHAPER = { enabled: true, scheduler: 'HFSC', bandwidthtype: 'Mb' };
const NEW_QUEUE = { enabled: true, bandwidthtype: 'Mb', qlimit: 50, priority: 1 };

export function ShaperQueuesPanel({ panelId, layout }: { panelId: string; layout?: PanelLayout }) {
  const definition = SHAPER_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout ? resolveComponentConfig(panelId, layout, definition) : {};
  const showDescription = (resolved.showDescription as boolean) ?? true;
  const showQueueLimit = (resolved.showQueueLimit as boolean) ?? true;

  const shapers = useQuery({ queryKey: shaperQueryKeys.shapers, queryFn: fetchShapers });
  const interfaces = useQuery({ queryKey: ['interfaces'], queryFn: fetchInterfaces });
  const [shaper, setShaper] = useState<{ row?: Shaper } | null>(null);
  const [queue, setQueue] = useState<{ parent: Shaper; row?: ShaperQueue } | null>(null);
  const deletion = useDeletion(shaperQueryKeys.shapers);

  const nameOf = (id: string) => interfaces.data?.find((i) => i.id === id)?.descr || id;
  const interfaceOptions = (interfaces.data ?? [])
    .filter((i) => shaper?.row?.interface === i.id || !shapers.data?.some((s) => s.interface === i.id))
    .map((i): [string, string] => [i.id, i.descr || i.id]);

  return (
    <Box data-panel-id={panelId}>
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1 }}>
        <Button variant="contained" startIcon={<AddIcon />} onClick={() => setShaper({})}>Add shaper</Button>
      </Box>
      {deletion.dialog}
      {shapers.isLoading && <Skeleton height={96} />}
      {shapers.isError && <Alert severity="error">Failed to load the traffic shaper.</Alert>}
      {shapers.data?.length === 0 && <EmptyState message="No interface is shaped." />}
      {!!shapers.data?.length && (
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Interface / Queue</TableCell>
                <TableCell>Scheduler / Priority</TableCell>
                <TableCell>Bandwidth</TableCell>
                {showQueueLimit && <TableCell>Queue Limit</TableCell>}
                {showDescription && <TableCell>Description</TableCell>}
                <TableCell>State</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {shapers.data.map((s) => (
                <Fragment key={s.id}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600 }}>{nameOf(s.interface)}</TableCell>
                    <TableCell>{s.scheduler}</TableCell>
                    <TableCell>{s.bandwidth} {s.bandwidthtype}</TableCell>
                    {showQueueLimit && <TableCell>{s.qlimit ?? '-'}</TableCell>}
                    {showDescription && <TableCell />}
                    <TableCell><Enabled on={s.enabled} /></TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      {s.scheduler !== 'CODELQ' && (
                        <Button size="small" aria-label={`Add queue to ${nameOf(s.interface)}`} onClick={() => setQueue({ parent: s })}>Add queue</Button>
                      )}
                      <RowActions
                        name={`shaper on ${nameOf(s.interface)}`}
                        onEdit={() => setShaper({ row: s })}
                        onDelete={() => deletion.ask({ name: `shaper on ${nameOf(s.interface)}`, remove: () => deleteShaper(s.id) })}
                      />
                    </TableCell>
                  </TableRow>
                  {(s.queue ?? []).map((q) => (
                    <TableRow key={q.id}>
                      <TableCell sx={{ pl: 5 }}>{q.name}{q.default ? ' (default)' : ''}</TableCell>
                      <TableCell>{q.priority ?? '-'}</TableCell>
                      <TableCell>{q.bandwidth ? `${q.bandwidth} ${q.bandwidthtype ?? ''}` : '-'}</TableCell>
                      {showQueueLimit && <TableCell>{q.qlimit ?? '-'}</TableCell>}
                      {showDescription && <TableCell>{q.description || '-'}</TableCell>}
                      <TableCell><Enabled on={q.enabled} /></TableCell>
                      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                        <RowActions
                          name={`queue ${q.name}`}
                          onEdit={() => setQueue({ parent: s, row: q })}
                          onDelete={() => deletion.ask({ name: `queue ${q.name}`, remove: () => deleteShaperQueue(s.id, q.id) })}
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
      {shaper && (
        <RecordDialog
          title={shaper.row ? `Edit shaper on ${nameOf(shaper.row.interface)}` : 'Add shaper'}
          intro={shaper.row && (
            <Alert severity="warning">
              Saving a shaper makes the REST API write its queues again. Queues nested inside other queues (the pfSense
              wizard makes them) are not kept.
            </Alert>
          )}
          fields={shaperFields(interfaceOptions, Boolean(shaper.row))}
          initial={(shaper.row ?? NEW_SHAPER) as unknown as RecordValues}
          queryKey={shaperQueryKeys.shapers}
          submit={(body) => saveShaper(body, shaper.row?.id)}
          onClose={() => setShaper(null)}
        />
      )}
      {queue && (
        <RecordDialog
          title={queue.row ? `Edit queue ${queue.row.name}` : `Add queue to ${nameOf(queue.parent.interface)}`}
          fields={queueFields(queue.parent.scheduler)}
          initial={(queue.row ?? NEW_QUEUE) as unknown as RecordValues}
          queryKey={shaperQueryKeys.shapers}
          submit={(body) => saveShaperQueue(queue.parent.id, body, queue.row?.id)}
          onClose={() => setQueue(null)}
        />
      )}
    </Box>
  );
}
