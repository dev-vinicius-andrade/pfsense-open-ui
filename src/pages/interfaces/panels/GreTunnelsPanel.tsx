import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  Button,
  IconButton,
  Tooltip,
  Alert,
  Skeleton,
  Snackbar,
  Paper,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import { DataTable } from '@/components/shared/DataTable';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { fetchGres, deleteGre } from '@/api/modules/interfaces';
import type { Gre } from '@/api/modules/interfaces';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import type { PanelLayout } from '@/layout/types';
import { GRE_PANELS } from '../panels';

interface GreTunnelsPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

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
    showDeleteAction: (resolved.showDeleteAction as boolean) ?? true,
    showAddButton: (resolved.showAddButton as boolean) ?? true,
  };
  const queryClient = useQueryClient();
  const [deleteTarget, setDeleteTarget] = useState<Gre | null>(null);
  const [snackbarOpen, setSnackbarOpen] = useState(false);

  const { data: gres, isLoading, error, refetch } = useQuery({
    queryKey: ['gres'],
    queryFn: fetchGres,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteGre(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['gres'] });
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
    { key: 'id', header: 'ID' },
    { key: 'descr', header: 'Description' },
    { key: 'localaddr', header: 'Local Address' },
    { key: 'remoteaddr', header: 'Remote Address' },
    { key: 'address', header: 'Tunnel Interface' },
    {
      key: 'actions',
      header: 'Actions',
      render: (row: Gre) => (
        <Tooltip title="Delete">
          <IconButton size="small" color="error" onClick={() => setDeleteTarget(row)}>
            <DeleteIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      ),
    },
  ];

  const hiddenColumns = new Set<string>();
  if (!config.showId) hiddenColumns.add('id');
  if (!config.showDescription) hiddenColumns.add('descr');
  if (!config.showLocalAddress) hiddenColumns.add('localaddr');
  if (!config.showRemoteAddress) hiddenColumns.add('remoteaddr');
  if (!config.showTunnelInterface) hiddenColumns.add('address');
  if (!config.showDeleteAction) hiddenColumns.add('actions');
  const columns = allColumns.filter((c) => !hiddenColumns.has(String(c.key)));

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      {config.showAddButton && (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => setSnackbarOpen(true)}
          >
            Create GRE Tunnel
          </Button>
        </Box>
      )}

      <DataTable
        columns={columns}
        rows={(gres ?? []) as (Gre & Record<string, unknown>)[]}
        emptyMessage="No GRE tunnels configured."
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete GRE Tunnel"
        message={`Are you sure you want to delete GRE tunnel ${deleteTarget?.id} (${deleteTarget?.localaddr} → ${deleteTarget?.remoteaddr})?`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (deleteTarget) {
            void deleteMutation.mutate(deleteTarget.id);
          }
        }}
        onCancel={() => setDeleteTarget(null)}
      />

      <Snackbar
        open={snackbarOpen}
        autoHideDuration={3000}
        onClose={() => setSnackbarOpen(false)}
        message="GRE tunnel creation coming soon"
      />
    </Box>
  );
}