import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  Alert,
  Button,
  IconButton,
  Tooltip,
  Skeleton,
  Paper,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import { DataTable } from '@/components/shared/DataTable';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { PendingChangesBanner } from '@/components/shared/PendingChangesBanner';
import { useApplyChanges } from '@/hooks/useApplyChanges';
import { fetchVirtualIps, fetchVirtualIpsPending, deleteVirtualIp } from '@/api/modules/nat';
import type { VirtualIp } from '@/api/modules/nat';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import type { PanelLayout } from '@/layout/types';
import { VirtualIpFormDialog } from '../dialogs/VirtualIpFormDialog';
import { VIRTUAL_IPS_PANELS } from '../panels';

const VIP_MODE_LABELS: Record<VirtualIp['mode'], string> = {
  carp: 'CARP',
  ipalias: 'IP Alias',
  proxyarp: 'Proxy ARP',
  other: 'Other',
};

interface VirtualIpsPanelProps {
  panelId: string;
  layout?: PanelLayout;
}

export function VirtualIpsPanel({ panelId, layout }: VirtualIpsPanelProps) {
  const definition = VIRTUAL_IPS_PANELS.find((p) => p.id === panelId);
  const resolved = definition && layout
    ? resolveComponentConfig(panelId, layout, definition)
    : {};
  const config = {
    showIpAddress: (resolved.showIpAddress as boolean) ?? true,
    showSubnetBits: (resolved.showSubnetBits as boolean) ?? true,
    showInterface: (resolved.showInterface as boolean) ?? true,
    showType: (resolved.showType as boolean) ?? true,
    showDescription: (resolved.showDescription as boolean) ?? true,
    showEditAction: (resolved.showEditAction as boolean) ?? true,
    showDeleteAction: (resolved.showDeleteAction as boolean) ?? true,
    showAddButton: (resolved.showAddButton as boolean) ?? true,
  };
  const queryClient = useQueryClient();
  const [deleteTarget, setDeleteTarget] = useState<VirtualIp | null>(null);
  // `undefined` = dialog closed, `null` = adding, a row = editing.
  const [formTarget, setFormTarget] = useState<VirtualIp | null | undefined>(undefined);
  const deleteMutation = useMutation({
    mutationFn: (id: number) => deleteVirtualIp(id),
    onSuccess: async () => {
      // Ids are positions: keep the list out of reach until it is reloaded.
      await queryClient.invalidateQueries({ queryKey: ['virtual-ips'] });
      setDeleteTarget(null);
    },
  });
  const { data: vips, isLoading, error, refetch } = useQuery({
    queryKey: ['virtual-ips'],
    queryFn: fetchVirtualIps,
  });
  // Under the `virtual-ips` key, so every change that reloads the list asks for this again.
  const { data: hasPendingChanges = false } = useQuery({
    queryKey: ['virtual-ips', 'pending'],
    queryFn: fetchVirtualIpsPending,
  });
  const applyMutation = useApplyChanges({
    endpoint: '/firewall/virtual_ip/apply',
    invalidateKeys: [['virtual-ips']],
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
          Failed to load Virtual IPs.
        </Alert>
      </Paper>
    );
  }

  const allColumns = [
    {
      key: 'subnet',
      header: 'IP Address',
      render: (row: VirtualIp) => `${row.subnet}/${row.subnet_bits}`,
    },
    { key: 'subnet_bits', header: 'Subnet' },
    { key: 'interface', header: 'Interface' },
    {
      key: 'mode',
      header: 'Type',
      render: (row: VirtualIp) => VIP_MODE_LABELS[row.mode] ?? row.mode,
    },
    { key: 'descr', header: 'Description' },
    {
      key: 'actions',
      header: 'Actions',
      render: (row: VirtualIp) => (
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
  if (!config.showIpAddress) hiddenColumns.add('subnet');
  if (!config.showSubnetBits) hiddenColumns.add('subnet_bits');
  if (!config.showInterface) hiddenColumns.add('interface');
  if (!config.showType) hiddenColumns.add('mode');
  if (!config.showDescription) hiddenColumns.add('descr');
  if (!config.showEditAction && !config.showDeleteAction) hiddenColumns.add('actions');
  const columns = allColumns.filter((c) => !hiddenColumns.has(String(c.key)));

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      <PendingChangesBanner
        hasChanges={hasPendingChanges}
        onApply={() => applyMutation.mutate()}
        isApplying={applyMutation.isPending}
        message="Virtual IP changes are saved. Apply them to make them active."
      />

      {config.showAddButton && (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setFormTarget(null)}>
            Add Virtual IP
          </Button>
        </Box>
      )}

      <DataTable
        columns={columns}
        rows={(vips ?? []) as (VirtualIp & Record<string, unknown>)[]}
        emptyMessage="No Virtual IPs configured."
      />

      <VirtualIpFormDialog
        open={formTarget !== undefined}
        initialValues={formTarget ?? null}
        onClose={() => setFormTarget(undefined)}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete Virtual IP"
        message={`Are you sure you want to delete ${deleteTarget?.subnet}/${deleteTarget?.subnet_bits} on ${deleteTarget?.interface}?`}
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