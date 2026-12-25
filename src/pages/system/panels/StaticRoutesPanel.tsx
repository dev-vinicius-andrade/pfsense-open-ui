import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, Chip, IconButton, Paper, Skeleton, Tooltip } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import { DataTable } from '@/components/shared/DataTable';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { deleteStaticRoute, fetchStaticRoutes, routingQueryKeys } from '@/api/modules/routing';
import type { StaticRoute } from '@/api/modules/routing';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import type { PanelLayout } from '@/layout/types';
import { RoutingPendingBannerOffPage } from '../routing/RoutingPendingBanner';
import { StaticRouteFormDialog } from '../routing/StaticRouteFormDialog';
import { ROUTING_PANELS } from '../panels';

interface StaticRoutesPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function StaticRoutesPanel({ panelId, layout }: StaticRoutesPanelProps) {
  const definition = ROUTING_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};
  const config = {
    showGateway: (resolved.showGateway as boolean) ?? true,
    showDescription: (resolved.showDescription as boolean) ?? true,
    showStatus: (resolved.showStatus as boolean) ?? true,
    showEditAction: (resolved.showEditAction as boolean) ?? true,
    showDeleteAction: (resolved.showDeleteAction as boolean) ?? true,
    showAddButton: (resolved.showAddButton as boolean) ?? true,
  };
  const queryClient = useQueryClient();
  const [deleteTarget, setDeleteTarget] = useState<StaticRoute | null>(null);
  // `undefined` = dialog closed, `null` = adding, a row = editing.
  const [formTarget, setFormTarget] = useState<StaticRoute | null | undefined>(undefined);
  const { data: routes, isLoading, error, refetch } = useQuery({
    queryKey: routingQueryKeys.staticRoutes,
    queryFn: fetchStaticRoutes,
  });
  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteStaticRoute(id),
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
          Failed to load static routes.
        </Alert>
      </Paper>
    );
  }

  const columns = [
    { key: 'network', header: 'Destination Network', shown: true },
    { key: 'gateway', header: 'Gateway', shown: config.showGateway },
    { key: 'descr', header: 'Description', shown: config.showDescription },
    {
      key: 'disabled',
      header: 'Status',
      shown: config.showStatus,
      render: (row: StaticRoute) => (
        <Chip size="small" label={row.disabled ? 'Disabled' : 'Enabled'} color={row.disabled ? 'default' : 'success'} />
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      shown: config.showEditAction || config.showDeleteAction,
      render: (row: StaticRoute) => (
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
            Add Static Route
          </Button>
        </Box>
      )}

      <DataTable
        columns={columns}
        rows={(routes ?? []) as (StaticRoute & Record<string, unknown>)[]}
        emptyMessage="No static routes configured."
      />

      <StaticRouteFormDialog
        open={formTarget !== undefined}
        initialValues={formTarget ?? null}
        onClose={() => setFormTarget(undefined)}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete Static Route"
        message={`Are you sure you want to delete the route to ${deleteTarget?.network} via ${deleteTarget?.gateway}?`}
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
