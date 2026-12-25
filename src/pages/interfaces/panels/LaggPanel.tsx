import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  Button,
  IconButton,
  Tooltip,
  Alert,
  Skeleton,
  Chip,
  Paper,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import { DataTable } from '@/components/shared/DataTable';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { fetchLaggs, deleteLagg } from '@/api/modules/interfaces';
import type { Lagg } from '@/api/modules/interfaces';
import { LaggFormDialog } from '../dialogs/LaggFormDialog';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import type { PanelLayout } from '@/layout/types';
import { LAGG_PANELS } from '../panels';

interface LaggPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function LaggPanel({ panelId, layout }: LaggPanelProps) {
  const definition = LAGG_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};
  const config = {
    showId: (resolved.showId as boolean) ?? true,
    showDescription: (resolved.showDescription as boolean) ?? true,
    showMembers: (resolved.showMembers as boolean) ?? true,
    showProtocol: (resolved.showProtocol as boolean) ?? true,
    showEditAction: (resolved.showEditAction as boolean) ?? true,
    showDeleteAction: (resolved.showDeleteAction as boolean) ?? true,
    showAddButton: (resolved.showAddButton as boolean) ?? true,
  };
  const queryClient = useQueryClient();
  const [deleteTarget, setDeleteTarget] = useState<Lagg | null>(null);
  // `undefined` = dialog closed, `null` = adding, a row = editing.
  const [formTarget, setFormTarget] = useState<Lagg | null | undefined>(undefined);

  const { data: laggs, isLoading, error, refetch } = useQuery({
    queryKey: ['laggs'],
    queryFn: fetchLaggs,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteLagg(id),
    onSuccess: async () => {
      void queryClient.invalidateQueries({ queryKey: ['available-interfaces'] });
      // Ids are positions: keep the list out of reach until it is reloaded.
      await queryClient.invalidateQueries({ queryKey: ['laggs'] });
      setDeleteTarget(null);
    },
  });

  if (isLoading) {
    return (
      <Paper sx={{ p: 2, height: '100%', display: 'flex', flexDirection: 'column' }} data-panel-id={panelId}>
        <Skeleton variant="rounded" height={200} />
      </Paper>
    );
  }

  if (error) {
    return (
      <Paper sx={{ p: 4, textAlign: 'center', height: '100%', display: 'flex', flexDirection: 'column' }} data-panel-id={panelId}>
        <Alert severity="error" action={<Button size="small" onClick={() => void refetch()}>Retry</Button>}>
          Failed to load LAGGs.
        </Alert>
      </Paper>
    );
  }

  const allColumns = [
    { key: 'laggif', header: 'Interface' },
    { key: 'descr', header: 'Description' },
    {
      key: 'members',
      header: 'Members',
      render: (row: Lagg) => (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
          {row.members.map((m) => (
            <Chip key={m} size="small" label={m} variant="outlined" />
          ))}
        </Box>
      ),
    },
    {
      key: 'proto',
      header: 'Protocol',
      render: (row: Lagg) => row.proto.toUpperCase(),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row: Lagg) => (
        <Box sx={{ display: 'flex' }}>
          {config.showEditAction && (
            <Tooltip title="Edit">
              <IconButton size="small" onClick={() => setFormTarget(row)}>
                <EditIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          {config.showDeleteAction && (
            <Tooltip title="Delete">
              <IconButton size="small" color="error" onClick={() => setDeleteTarget(row)}>
                <DeleteIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </Box>
      ),
    },
  ];

  const hiddenColumns = new Set<string>();
  if (!config.showId) hiddenColumns.add('laggif');
  if (!config.showDescription) hiddenColumns.add('descr');
  if (!config.showMembers) hiddenColumns.add('members');
  if (!config.showProtocol) hiddenColumns.add('proto');
  if (!config.showDeleteAction && !config.showEditAction) hiddenColumns.add('actions');
  const columns = allColumns.filter((c) => !hiddenColumns.has(String(c.key)));

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      {config.showAddButton && (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setFormTarget(null)}>
            Add LAGG
          </Button>
        </Box>
      )}

      <DataTable
        columns={columns}
        rows={(laggs ?? []) as (Lagg & Record<string, unknown>)[]}
        emptyMessage="No LAGG interfaces configured."
      />

      <LaggFormDialog
        open={formTarget !== undefined}
        initialValues={formTarget ?? null}
        onClose={() => setFormTarget(undefined)}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete LAGG"
        message={`Are you sure you want to delete ${deleteTarget?.laggif} (${deleteTarget?.members.join(', ')})?`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (deleteTarget && !deleteMutation.isPending) deleteMutation.mutate(deleteTarget.id);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </Box>
  );
}
