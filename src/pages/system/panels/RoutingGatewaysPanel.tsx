import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, Chip, IconButton, Paper, Skeleton, Tooltip } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import { DataTable } from '@/components/shared/DataTable';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { deleteRoutingGateway, fetchRoutingGateways, routingQueryKeys } from '@/api/modules/routing';
import type { RoutingGateway } from '@/api/modules/routing';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import type { PanelLayout } from '@/layout/types';
import { GatewayFormDialog } from '../routing/GatewayFormDialog';
import { RoutingPendingBannerOffPage } from '../routing/RoutingPendingBanner';
import { ROUTING_PANELS } from '../panels';

interface RoutingGatewaysPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function RoutingGatewaysPanel({ panelId, layout }: RoutingGatewaysPanelProps) {
  const definition = ROUTING_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};
  const config = {
    showInterface: (resolved.showInterface as boolean) ?? true,
    showGateway: (resolved.showGateway as boolean) ?? true,
    showMonitor: (resolved.showMonitor as boolean) ?? true,
    showDescription: (resolved.showDescription as boolean) ?? true,
    showStatus: (resolved.showStatus as boolean) ?? true,
    showEditAction: (resolved.showEditAction as boolean) ?? true,
    showDeleteAction: (resolved.showDeleteAction as boolean) ?? true,
    showAddButton: (resolved.showAddButton as boolean) ?? true,
  };
  const queryClient = useQueryClient();
  const [deleteTarget, setDeleteTarget] = useState<RoutingGateway | null>(null);
  // `undefined` = dialog closed, `null` = adding, a row = editing.
  const [formTarget, setFormTarget] = useState<RoutingGateway | null | undefined>(undefined);
  const { data: gateways, isLoading, error, refetch } = useQuery({
    queryKey: routingQueryKeys.gateways,
    queryFn: fetchRoutingGateways,
  });
  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteRoutingGateway(id),
    onSuccess: async () => {
      // Ids are positions: keep the list out of reach until it is reloaded.
      await queryClient.invalidateQueries({ queryKey: routingQueryKeys.all });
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
          Failed to load gateways.
        </Alert>
      </Paper>
    );
  }

  const columns = [
    { key: 'name', header: 'Name', shown: true },
    { key: 'interface', header: 'Interface', shown: config.showInterface },
    { key: 'gateway', header: 'Gateway', shown: config.showGateway },
    {
      key: 'monitor',
      header: 'Monitor IP',
      shown: config.showMonitor,
      render: (row: RoutingGateway) => (row.monitor_disable ? 'Not monitored' : row.monitor || row.gateway),
    },
    { key: 'descr', header: 'Description', shown: config.showDescription },
    {
      key: 'disabled',
      header: 'Status',
      shown: config.showStatus,
      render: (row: RoutingGateway) => (
        <Chip size="small" label={row.disabled ? 'Disabled' : 'Enabled'} color={row.disabled ? 'default' : 'success'} />
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      shown: config.showEditAction || config.showDeleteAction,
      render: (row: RoutingGateway) => (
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
  ].filter((c) => c.shown);

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <RoutingPendingBannerOffPage />

      {config.showAddButton && (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setFormTarget(null)}>
            Add Gateway
          </Button>
        </Box>
      )}

      <DataTable
        columns={columns}
        rows={(gateways ?? []) as (RoutingGateway & Record<string, unknown>)[]}
        emptyMessage="No gateways configured. Gateways assigned by DHCP or PPPoE are only shown under Monitoring."
      />

      <GatewayFormDialog
        open={formTarget !== undefined}
        initialValues={formTarget ?? null}
        onClose={() => setFormTarget(undefined)}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete Gateway"
        message={`Are you sure you want to delete the gateway ${deleteTarget?.name} (${deleteTarget?.gateway})?`}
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
