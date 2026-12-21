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
import { fetchBridges, deleteBridge } from '@/api/modules/interfaces';
import type { Bridge } from '@/api/modules/interfaces';
import { BridgeFormDialog } from '../dialogs/BridgeFormDialog';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import type { PanelLayout } from '@/layout/types';
import { BRIDGES_PANELS } from '../panels';

interface BridgesPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function BridgesPanel({ panelId, layout }: BridgesPanelProps) {
  const definition = BRIDGES_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};
  const config = {
    showMembers: (resolved.showMembers as boolean) ?? true,
    showDescription: (resolved.showDescription as boolean) ?? true,
    showStp: (resolved.showStp as boolean) ?? true,
    showEditAction: (resolved.showEditAction as boolean) ?? true,
    showDeleteAction: (resolved.showDeleteAction as boolean) ?? true,
    showAddButton: (resolved.showAddButton as boolean) ?? true,
  };
  const queryClient = useQueryClient();
  const [deleteTarget, setDeleteTarget] = useState<Bridge | null>(null);
  // `undefined` = dialog closed, `null` = adding, a row = editing.
  const [formTarget, setFormTarget] = useState<Bridge | null | undefined>(undefined);

  const { data: bridges, isLoading, error, refetch } = useQuery({
    queryKey: ['bridges'],
    queryFn: fetchBridges,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteBridge(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['bridges'] });
      setDeleteTarget(null);
    },
  });

  if (isLoading) {
    return (
      <Paper sx={{ p: 2, height: '100%', display: 'flex', flexDirection: 'column' }} data-panel-id={panelId}>
        <Box sx={{ flexGrow: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Skeleton variant="rounded" height={200} sx={{ width: '100%' }} />
        </Box>
      </Paper>
    );
  }

  if (error) {
    return (
      <Paper sx={{ p: 4, textAlign: 'center', height: '100%', display: 'flex', flexDirection: 'column' }} data-panel-id={panelId}>
        <Box sx={{ flexGrow: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Alert severity="error" action={<Button size="small" onClick={() => void refetch()}>Retry</Button>}>
            Failed to load bridges.
          </Alert>
        </Box>
      </Paper>
    );
  }

  const allColumns = [
    {
      key: 'members',
      header: 'Member Interfaces',
      render: (row: Bridge) => (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
          {row.members.map((m) => (
            <Chip key={m} size="small" label={m} variant="outlined" />
          ))}
        </Box>
      ),
    },
    { key: 'descr', header: 'Description' },
    {
      key: 'stp',
      header: 'STP',
      render: (row: Bridge) => (row.stp ? 'Enabled' : 'Disabled'),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row: Bridge) => (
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
  if (!config.showMembers) hiddenColumns.add('members');
  if (!config.showDescription) hiddenColumns.add('descr');
  if (!config.showStp) hiddenColumns.add('stp');
  if (!config.showDeleteAction && !config.showEditAction) hiddenColumns.add('actions');
  const columns = allColumns.filter((c) => !hiddenColumns.has(String(c.key)));

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      {config.showAddButton && (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setFormTarget(null)}>
            Add Bridge
          </Button>
        </Box>
      )}

      <DataTable
        columns={columns}
        rows={(bridges ?? []) as (Bridge & Record<string, unknown>)[]}
        emptyMessage="No bridge groups configured."
      />

      <BridgeFormDialog
        open={formTarget !== undefined}
        initialValues={formTarget ?? null}
        onClose={() => setFormTarget(undefined)}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete Bridge"
        message={`Are you sure you want to delete this bridge group with members: ${deleteTarget?.members.join(', ')}?`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (deleteTarget) {
            void deleteMutation.mutate(deleteTarget.id);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </Box>
  );
}