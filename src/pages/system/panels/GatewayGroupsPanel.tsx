import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, IconButton, Paper, Skeleton, Tooltip } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import { DataTable } from '@/components/shared/DataTable';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { deleteGatewayGroup, fetchGatewayGroups, routingQueryKeys } from '@/api/modules/routing';
import type { GatewayGroup } from '@/api/modules/routing';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import type { PanelLayout } from '@/layout/types';
import { GatewayGroupFormDialog } from '../routing/GatewayGroupFormDialog';
import { TRIGGER_LABELS } from '../routing/gatewayGroupForm';
import { RoutingPendingBannerOffPage } from '../routing/RoutingPendingBanner';
import { ROUTING_PANELS } from '../panels';

interface GatewayGroupsPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function GatewayGroupsPanel({ panelId, layout }: GatewayGroupsPanelProps) {
  const definition = ROUTING_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};
  const config = {
    showGateways: (resolved.showGateways as boolean) ?? true,
    showTrigger: (resolved.showTrigger as boolean) ?? true,
    showDescription: (resolved.showDescription as boolean) ?? true,
    showEditAction: (resolved.showEditAction as boolean) ?? true,
    showDeleteAction: (resolved.showDeleteAction as boolean) ?? true,
    showAddButton: (resolved.showAddButton as boolean) ?? true,
  };
  const queryClient = useQueryClient();
  const [deleteTarget, setDeleteTarget] = useState<GatewayGroup | null>(null);
  // `undefined` = dialog closed, `null` = adding, a row = editing.
  const [formTarget, setFormTarget] = useState<GatewayGroup | null | undefined>(undefined);
  const { data: groups, isLoading, error, refetch } = useQuery({
    queryKey: routingQueryKeys.gatewayGroups,
    queryFn: fetchGatewayGroups,
  });
  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteGatewayGroup(id),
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
          Failed to load gateway groups.
        </Alert>
      </Paper>
    );
  }

  const columns = [
    { key: 'name', header: 'Name', shown: true },
    {
      key: 'priorities',
      header: 'Gateways',
      shown: config.showGateways,
      render: (row: GatewayGroup) =>
        [...row.priorities].sort((a, b) => a.tier - b.tier).map((m) => `${m.gateway} (Tier ${m.tier})`).join(', '),
    },
    { key: 'trigger', header: 'Trigger Level', shown: config.showTrigger, render: (row: GatewayGroup) => TRIGGER_LABELS[row.trigger] },
    { key: 'descr', header: 'Description', shown: config.showDescription },
    {
      key: 'actions',
      header: 'Actions',
      shown: config.showEditAction || config.showDeleteAction,
      render: (row: GatewayGroup) => (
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
            Add Gateway Group
          </Button>
        </Box>
      )}

      <DataTable
        columns={columns}
        rows={(groups ?? []) as (GatewayGroup & Record<string, unknown>)[]}
        emptyMessage="No gateway groups configured."
      />

      <GatewayGroupFormDialog
        open={formTarget !== undefined}
        initialValues={formTarget ?? null}
        onClose={() => setFormTarget(undefined)}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete Gateway Group"
        message={`Are you sure you want to delete the gateway group ${deleteTarget?.name}?`}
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
