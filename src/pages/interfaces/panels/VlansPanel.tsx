import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  Button,
  IconButton,
  Tooltip,
  Alert,
  Skeleton,
  Paper,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import { DataTable } from '@/components/shared/DataTable';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { fetchVlans, deleteVlan } from '@/api/modules/interfaces';
import type { Vlan } from '@/api/modules/interfaces';
import { VlanFormDialog } from '../dialogs/VlanFormDialog';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import type { PanelLayout } from '@/layout/types';
import { VLANS_PANELS } from '../panels';

interface VlansPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function VlansPanel({ panelId, layout }: VlansPanelProps) {
  const definition = VLANS_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};
  const config = {
    showParentInterface: (resolved.showParentInterface as boolean) ?? true,
    showTag: (resolved.showTag as boolean) ?? true,
    showPriority: (resolved.showPriority as boolean) ?? true,
    showDescription: (resolved.showDescription as boolean) ?? true,
    showEditAction: (resolved.showEditAction as boolean) ?? true,
    showDeleteAction: (resolved.showDeleteAction as boolean) ?? true,
    showAddButton: (resolved.showAddButton as boolean) ?? true,
  };
  const queryClient = useQueryClient();
  const [deleteTarget, setDeleteTarget] = useState<Vlan | null>(null);
  // `undefined` = dialog closed, `null` = adding, a row = editing.
  const [formTarget, setFormTarget] = useState<Vlan | null | undefined>(undefined);

  const { data: vlans, isLoading, error, refetch } = useQuery({
    queryKey: ['vlans'],
    queryFn: fetchVlans,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteVlan(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['vlans'] });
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
          Failed to load VLANs.
        </Alert>
      </Paper>
    );
  }

  const allColumns = [
    { key: 'if', header: 'Parent Interface' },
    { key: 'tag', header: 'Tag' },
    { key: 'pcp', header: 'Priority' },
    { key: 'descr', header: 'Description' },
    {
      key: 'actions',
      header: 'Actions',
      render: (row: Vlan) => (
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
  if (!config.showParentInterface) hiddenColumns.add('if');
  if (!config.showTag) hiddenColumns.add('tag');
  if (!config.showPriority) hiddenColumns.add('pcp');
  if (!config.showDescription) hiddenColumns.add('descr');
  if (!config.showDeleteAction && !config.showEditAction) hiddenColumns.add('actions');
  const columns = allColumns.filter((c) => !hiddenColumns.has(String(c.key)));

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      {config.showAddButton && (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setFormTarget(null)}>
            Add VLAN
          </Button>
        </Box>
      )}

      <DataTable
        columns={columns}
        rows={(vlans ?? []) as (Vlan & Record<string, unknown>)[]}
        emptyMessage="No VLANs configured."
      />

      <VlanFormDialog
        open={formTarget !== undefined}
        initialValues={formTarget ?? null}
        onClose={() => setFormTarget(undefined)}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete VLAN"
        message={`Are you sure you want to delete VLAN ${deleteTarget?.tag} on ${deleteTarget?.if}?`}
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