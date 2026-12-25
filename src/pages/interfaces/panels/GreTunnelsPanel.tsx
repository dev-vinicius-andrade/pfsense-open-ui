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
import { fetchGres, deleteGre } from '@/api/modules/interfaces';
import type { Gre } from '@/api/modules/interfaces';
import { GreFormDialog } from '../dialogs/GreFormDialog';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import type { PanelLayout } from '@/layout/types';
import { GRE_PANELS } from '../panels';

interface GreTunnelsPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

const tunnelAddresses = (row: Gre) =>
  [
    row.tunnel_local_addr && `${row.tunnel_local_addr} → ${row.tunnel_remote_addr}/${row.tunnel_remote_net}`,
    row.tunnel_local_addr6 && `${row.tunnel_local_addr6} → ${row.tunnel_remote_addr6}/${row.tunnel_remote_net6}`,
  ].filter((text): text is string => Boolean(text));

export function GreTunnelsPanel({ panelId, layout }: GreTunnelsPanelProps) {
  const definition = GRE_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};
  const config = {
    showId: (resolved.showId as boolean) ?? true,
    showDescription: (resolved.showDescription as boolean) ?? true,
    showLocalAddress: (resolved.showLocalAddress as boolean) ?? true,
    showRemoteAddress: (resolved.showRemoteAddress as boolean) ?? true,
    showTunnelInterface: (resolved.showTunnelInterface as boolean) ?? true,
    showEditAction: (resolved.showEditAction as boolean) ?? true,
    showDeleteAction: (resolved.showDeleteAction as boolean) ?? true,
    showAddButton: (resolved.showAddButton as boolean) ?? true,
  };
  const queryClient = useQueryClient();
  const [deleteTarget, setDeleteTarget] = useState<Gre | null>(null);
  // `undefined` = dialog closed, `null` = adding, a row = editing.
  const [formTarget, setFormTarget] = useState<Gre | null | undefined>(undefined);

  const { data: gres, isLoading, error, refetch } = useQuery({
    queryKey: ['gres'],
    queryFn: fetchGres,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteGre(id),
    onSuccess: async () => {
      void queryClient.invalidateQueries({ queryKey: ['available-interfaces'] });
      // Ids are positions: keep the list out of reach until it is reloaded.
      await queryClient.invalidateQueries({ queryKey: ['gres'] });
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
            Failed to load GRE tunnels.
          </Alert>
        </Box>
      </Paper>
    );
  }

  const allColumns = [
    { key: 'greif', header: 'Interface' },
    { key: 'descr', header: 'Description' },
    { key: 'if', header: 'Parent Interface' },
    { key: 'remote_addr', header: 'Remote Address' },
    {
      key: 'tunnel',
      header: 'Tunnel Addresses',
      render: (row: Gre) => tunnelAddresses(row).map((text) => <Box key={text}>{text}</Box>),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row: Gre) => (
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
  if (!config.showId) hiddenColumns.add('greif');
  if (!config.showDescription) hiddenColumns.add('descr');
  if (!config.showLocalAddress) hiddenColumns.add('if');
  if (!config.showRemoteAddress) hiddenColumns.add('remote_addr');
  if (!config.showTunnelInterface) hiddenColumns.add('tunnel');
  if (!config.showDeleteAction && !config.showEditAction) hiddenColumns.add('actions');
  const columns = allColumns.filter((c) => !hiddenColumns.has(String(c.key)));

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      {config.showAddButton && (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setFormTarget(null)}>
            Add GRE Tunnel
          </Button>
        </Box>
      )}

      <DataTable
        columns={columns}
        rows={(gres ?? []) as (Gre & Record<string, unknown>)[]}
        emptyMessage="No GRE tunnels configured."
      />

      <GreFormDialog
        open={formTarget !== undefined}
        initialValues={formTarget ?? null}
        onClose={() => setFormTarget(undefined)}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete GRE Tunnel"
        message={`Are you sure you want to delete ${deleteTarget?.greif} (${deleteTarget?.if} → ${deleteTarget?.remote_addr})?`}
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
