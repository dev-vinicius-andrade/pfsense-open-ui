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
import { fetchInterfaceGroups, deleteInterfaceGroup } from '@/api/modules/interfaces';
import type { InterfaceGroup } from '@/api/modules/interfaces';
import { InterfaceGroupFormDialog } from '../dialogs/InterfaceGroupFormDialog';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import type { PanelLayout } from '@/layout/types';
import { INTERFACE_GROUPS_PANELS } from '../panels';

interface InterfaceGroupsPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function InterfaceGroupsPanel({ panelId, layout }: InterfaceGroupsPanelProps) {
  const definition = INTERFACE_GROUPS_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};
  const config = {
    showName: (resolved.showName as boolean) ?? true,
    showDescription: (resolved.showDescription as boolean) ?? true,
    showMembers: (resolved.showMembers as boolean) ?? true,
    showEditAction: (resolved.showEditAction as boolean) ?? true,
    showDeleteAction: (resolved.showDeleteAction as boolean) ?? true,
    showAddButton: (resolved.showAddButton as boolean) ?? true,
  };
  const queryClient = useQueryClient();
  const [deleteTarget, setDeleteTarget] = useState<InterfaceGroup | null>(null);
  // `undefined` = dialog closed, `null` = adding, a row = editing.
  const [formTarget, setFormTarget] = useState<InterfaceGroup | null | undefined>(undefined);

  const { data: groups, isLoading, error, refetch } = useQuery({
    queryKey: ['interface-groups'],
    queryFn: fetchInterfaceGroups,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteInterfaceGroup(id),
    onSuccess: async () => {
      // Ids are positions: keep the list out of reach until it is reloaded.
      await queryClient.invalidateQueries({ queryKey: ['interface-groups'] });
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
            Failed to load interface groups.
          </Alert>
        </Box>
      </Paper>
    );
  }

  const allColumns = [
    { key: 'ifname', header: 'Name' },
    { key: 'descr', header: 'Description' },
    {
      key: 'members',
      header: 'Member Interfaces',
      render: (row: InterfaceGroup) => (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
          {row.members.map((m) => (
            <Chip key={m} size="small" label={m} variant="outlined" />
          ))}
        </Box>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row: InterfaceGroup) => (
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
  if (!config.showName) hiddenColumns.add('ifname');
  if (!config.showDescription) hiddenColumns.add('descr');
  if (!config.showMembers) hiddenColumns.add('members');
  if (!config.showDeleteAction && !config.showEditAction) hiddenColumns.add('actions');
  const columns = allColumns.filter((c) => !hiddenColumns.has(String(c.key)));

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      {config.showAddButton && (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setFormTarget(null)}>
            Add Group
          </Button>
        </Box>
      )}

      <DataTable
        columns={columns}
        rows={(groups ?? []) as (InterfaceGroup & Record<string, unknown>)[]}
        emptyMessage="No interface groups configured."
      />

      <InterfaceGroupFormDialog
        open={formTarget !== undefined}
        initialValues={formTarget ?? null}
        onClose={() => setFormTarget(undefined)}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete Interface Group"
        message={`Are you sure you want to delete interface group "${deleteTarget?.ifname}"?`}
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
