import { useQuery } from '@tanstack/react-query';
import {
  Box,
  Alert,
  Button,
  Skeleton,
  Paper,
} from '@mui/material';
import { DataTable } from '@/components/shared/DataTable';
import { fetchVirtualIps } from '@/api/modules/nat';
import type { VirtualIp } from '@/api/modules/nat';
import { resolveComponentConfig } from '@/layout/resolveComponentConfig';
import type { PanelLayout } from '@/layout/types';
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
    showReadOnlyNotice: (resolved.showReadOnlyNotice as boolean) ?? true,
  };
  const { data: vips, isLoading, error, refetch } = useQuery({
    queryKey: ['virtual-ips'],
    queryFn: fetchVirtualIps,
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
  ];

  const hiddenColumns = new Set<string>();
  if (!config.showIpAddress) hiddenColumns.add('subnet');
  if (!config.showSubnetBits) hiddenColumns.add('subnet_bits');
  if (!config.showInterface) hiddenColumns.add('interface');
  if (!config.showType) hiddenColumns.add('mode');
  if (!config.showDescription) hiddenColumns.add('descr');
  const columns = allColumns.filter((c) => !hiddenColumns.has(String(c.key)));

  return (
    <Box data-panel-id={panelId} sx={{ height: '100%' }}>
      {config.showReadOnlyNotice && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Virtual IP management requires pfSense REST API v2 VIP endpoints. This view is read-only.
        </Alert>
      )}

      <DataTable
        columns={columns}
        rows={(vips ?? []) as (VirtualIp & Record<string, unknown>)[]}
        emptyMessage="No Virtual IPs configured."
      />
    </Box>
  );
}