import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  Button,
  Dialog,
  DialogTitle,
  IconButton,
  Paper,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import RefreshIcon from '@mui/icons-material/Refresh';
import QrCode2Icon from '@mui/icons-material/QrCode2';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { useResetMutationsOnOpen } from '@/components/shared/mutationError';
import { EmptyState } from '@/components/shared/EmptyState';
import { StatusChip } from '@/components/shared/StatusChip';
import {
  fetchWireGuardTunnels,
  fetchWireGuardPeers,
  fetchWireGuardTunnelStatus,
  deleteWireGuardTunnel,
  deleteWireGuardPeer,
  createWireGuardPeer,
  updateWireGuardPeer,
  applyWireGuardChanges,
  vpnQueryKeys,
  type WireGuardPeer,
  type WireGuardTunnel,
  type WireGuardTunnelStatus,
} from '@/api/modules/vpn';
import { WireGuardTunnelForm, type WireGuardTunnelFormData } from './WireGuardTunnelForm';
import { WireGuardPeerForm, type WireGuardPeerFormData } from './WireGuardPeerForm';
import { WireGuardClientDialog } from './WireGuardClientDialog';
import {
  createWireGuardTunnel,
  updateWireGuardTunnel,
} from '@/api/modules/vpn';

interface WireGuardTabProps {
  config?: Record<string, unknown>;
}

export function WireGuardTab({ config }: WireGuardTabProps) {
  const queryClient = useQueryClient();
  const showTunnels = (config?.showTunnels as boolean) ?? true;
  const showPeers = (config?.showPeers as boolean) ?? true;
  const showKeys = (config?.showKeys as boolean) ?? false;
  const showEndpoint = (config?.showEndpoint as boolean) ?? true;
  const compactMode = (config?.compactMode as boolean) ?? false;
  const denseCellSx = compactMode ? { '& .MuiTableCell-root': { py: 0.5 } } : undefined;
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTunnel, setEditingTunnel] = useState<WireGuardTunnel | null>(null);
  const [peerDialogOpen, setPeerDialogOpen] = useState(false);
  const [editingPeer, setEditingPeer] = useState<WireGuardPeer | null>(null);
  const [clientTunnel, setClientTunnel] = useState<WireGuardTunnel | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'tunnel' | 'peer'; id: number; label: string } | null>(null);

  const { data: tunnelsData, isLoading: tunnelsLoading, isError: tunnelsError, refetch: refetchTunnels } = useQuery({
    queryKey: vpnQueryKeys.wireguardTunnels,
    queryFn: fetchWireGuardTunnels,
  });

  const { data: peersData, isLoading: peersLoading } = useQuery({
    queryKey: vpnQueryKeys.wireguardPeers,
    queryFn: fetchWireGuardPeers,
  });

  const { data: statusData } = useQuery({
    queryKey: vpnQueryKeys.wireguardStatus,
    queryFn: fetchWireGuardTunnelStatus,
    refetchInterval: 30000,
  });

  const tunnels = tunnelsData?.data ?? [];
  const peers = peersData?.data ?? [];
  const statuses = statusData?.data ?? [];

  const getTunnelStatus = (ifname: string | undefined): WireGuardTunnelStatus | undefined =>
    statuses.find((s) => s.name === ifname);

  const deleteTunnelMutation = useMutation({
    mutationFn: deleteWireGuardTunnel,
    onSuccess: () => {
      void applyWireGuardChanges().catch(() => undefined);
      void queryClient.invalidateQueries({ queryKey: vpnQueryKeys.wireguardTunnels });
      setDeleteTarget(null);
    },
  });

  const deletePeerMutation = useMutation({
    mutationFn: deleteWireGuardPeer,
    onSuccess: () => {
      void applyWireGuardChanges().catch(() => undefined);
      void queryClient.invalidateQueries({ queryKey: vpnQueryKeys.wireguardPeers });
      setDeleteTarget(null);
    },
  });

  const createTunnelMutation = useMutation({
    mutationFn: createWireGuardTunnel,
    onSuccess: () => {
      void applyWireGuardChanges().catch(() => undefined);
      void queryClient.invalidateQueries({ queryKey: vpnQueryKeys.wireguardTunnels });
      setDialogOpen(false);
      setEditingTunnel(null);
    },
  });

  const updateTunnelMutation = useMutation({
    mutationFn: ({ id, input }: { id: number; input: Parameters<typeof updateWireGuardTunnel>[1] }) =>
      updateWireGuardTunnel(id, input),
    onSuccess: () => {
      void applyWireGuardChanges().catch(() => undefined);
      void queryClient.invalidateQueries({ queryKey: vpnQueryKeys.wireguardTunnels });
      setDialogOpen(false);
      setEditingTunnel(null);
    },
  });

  const peerMutation = useMutation({
    mutationFn: async ({ id, data }: { id?: number; data: WireGuardPeerFormData }) => {
      const input = {
        tunnel_id: data.tunnel_id,
        name: data.name,
        enabled: data.enabled,
        public_key: data.public_key,
        preshared_key: data.preshared_key || undefined,
        endpoint_address: data.endpoint_address ?? '',
        endpoint_port: data.endpoint_port,
        allowed_ips: data.allowed_ips.split(',').map((x) => x.trim()).filter(Boolean),
        keepalive_interval: data.keepalive_interval,
        description: data.name,
      };
      const result = id === undefined ? await createWireGuardPeer(input) : await updateWireGuardPeer(id, input);
      await applyWireGuardChanges().catch(() => undefined);
      return result;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: vpnQueryKeys.wireguardPeers });
      setPeerDialogOpen(false);
      setEditingPeer(null);
    },
  });

  useResetMutationsOnOpen(dialogOpen, createTunnelMutation, updateTunnelMutation);
  useResetMutationsOnOpen(peerDialogOpen, peerMutation);

  const handleDelete = () => {
    if (!deleteTarget) return;
    if (deleteTarget.type === 'tunnel') {
      deleteTunnelMutation.mutate(deleteTarget.id);
    } else {
      deletePeerMutation.mutate(deleteTarget.id);
    }
  };

  const handleFormSubmit = (data: WireGuardTunnelFormData) => {
    const apiInput = {
      name: data.name,
      enabled: data.enabled,
      listen_port: data.listen_port,
      private_key: data.private_key,
      addresses: data.addresses.split(',').map((s) => s.trim()).filter(Boolean),
      mtu: data.mtu,
      description: data.description ?? '',
    };
    if (editingTunnel) {
      updateTunnelMutation.mutate({ id: editingTunnel.id, input: apiInput });
    } else {
      createTunnelMutation.mutate(apiInput);
    }
  };

  const isLoading = tunnelsLoading || peersLoading;

  return (
    <Box>
      {/* Tunnels Section */}
      {showTunnels && (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
        <Typography variant="h6">WireGuard Tunnels</Typography>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button startIcon={<RefreshIcon />} onClick={() => refetchTunnels()} size="small">
            Refresh
          </Button>
          <Button
            startIcon={<QrCode2Icon />}
            disabled={tunnels.length === 0}
            onClick={() => setClientTunnel(tunnels[0] ?? null)}
            size="small"
          >
            Add Client (QR)
          </Button>
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={() => { setEditingTunnel(null); setDialogOpen(true); }}
            size="small"
          >
            Add Tunnel
          </Button>
        </Box>
      </Box>
      )}

      {showTunnels && tunnelsLoading && (
        <Paper sx={{ p: 2, mb: 3 }}>
          {[...Array(3)].map((_, i) => <Skeleton key={i} height={48} sx={{ mb: 1 }} />)}
        </Paper>
      )}

      {showTunnels && tunnelsError && (
        <Paper sx={{ p: 4, textAlign: 'center', mb: 3 }}>
          <Typography color="error" sx={{ mb: 2 }}>Failed to load WireGuard tunnels</Typography>
          <Button variant="outlined" onClick={() => refetchTunnels()}>Retry</Button>
        </Paper>
      )}

      {showTunnels && !isLoading && !tunnelsError && tunnels.length === 0 && (
        <Paper sx={{ mb: 3 }}>
          <EmptyState message="No WireGuard tunnels configured." />
        </Paper>
      )}

      {showTunnels && !isLoading && !tunnelsError && tunnels.length > 0 && (
        <TableContainer component={Paper} sx={{ mb: 3, ...(denseCellSx ?? {}) }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Status</TableCell>
                <TableCell>Name</TableCell>
                <TableCell>Listen Port</TableCell>
                {showKeys && <TableCell>Public Key</TableCell>}
                <TableCell>Peers</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {tunnels.map((tunnel) => {
                const status = getTunnelStatus(tunnel.ifname);
                const tunnelPeers = peers.filter((p) => p.tunnel_id === tunnel.id);
                return (
                  <TableRow key={tunnel.id}>
                    <TableCell>
                      <StatusChip
                        status={tunnel.enabled ? (status?.status === 'up' ? 'online' : 'offline') : 'unknown'}
                        label={tunnel.enabled ? (status?.status ?? 'Unknown') : 'Disabled'}
                      />
                    </TableCell>
                    <TableCell>{tunnel.name}</TableCell>
                    <TableCell>{tunnel.listen_port}</TableCell>
                    {showKeys && (
                    <TableCell>
                      <Typography variant="body2" sx={{ fontFamily: 'monospace', maxWidth: 150 }} noWrap>
                        {tunnel.public_key}
                      </Typography>
                    </TableCell>
                    )}
                    <TableCell>{tunnelPeers.length}</TableCell>
                    <TableCell align="right">
                      <Tooltip title="Add client (QR code)">
                        <IconButton size="small" onClick={() => setClientTunnel(tunnel)}>
                          <QrCode2Icon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Edit">
                        <IconButton size="small" onClick={() => { setEditingTunnel(tunnel); setDialogOpen(true); }}>
                          <EditIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete">
                        <IconButton size="small" color="error" onClick={() => setDeleteTarget({ type: 'tunnel', id: tunnel.id, label: tunnel.name })}>
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Peers Section */}
      {showPeers && (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
          <Typography variant="h6">WireGuard Peers</Typography>
          <Button
            variant="contained"
            size="small"
            startIcon={<AddIcon />}
            disabled={tunnels.length === 0}
            onClick={() => { setEditingPeer(null); setPeerDialogOpen(true); }}
          >
            Add Peer
          </Button>
        </Box>
      )}

      {showPeers && !isLoading && !tunnelsError && peers.length === 0 && (
        <Paper sx={{ mb: 3 }}>
          <EmptyState message="No WireGuard peers configured." />
        </Paper>
      )}

      {showPeers && !isLoading && !tunnelsError && peers.length > 0 && (
        <TableContainer component={Paper} sx={{ mb: 3, ...(denseCellSx ?? {}) }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Status</TableCell>
                <TableCell>Name</TableCell>
                <TableCell>Tunnel</TableCell>
                {showEndpoint && <TableCell>Endpoint</TableCell>}
                <TableCell>Allowed IPs</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {peers.map((peer) => {
                const tunnel = tunnels.find((t) => t.id === peer.tunnel_id);
                return (
                  <TableRow key={peer.id}>
                    <TableCell>
                      <StatusChip status={peer.enabled ? 'online' : 'unknown'} label={peer.enabled ? 'Enabled' : 'Disabled'} />
                    </TableCell>
                    <TableCell>{peer.name}</TableCell>
                    <TableCell>{tunnel?.name ?? peer.tunnel_id}</TableCell>
                    {showEndpoint && (
                    <TableCell>
                      {peer.endpoint_address ? `${peer.endpoint_address}:${peer.endpoint_port}` : '-'}
                    </TableCell>
                    )}
                    <TableCell>
                      <Typography variant="body2" noWrap sx={{ maxWidth: 200 }}>
                        {peer.allowed_ips.join(', ')}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Tooltip title="Edit">
                        <IconButton size="small" onClick={() => { setEditingPeer(peer); setPeerDialogOpen(true); }}>
                          <EditIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Delete">
                        <IconButton size="small" color="error" onClick={() => setDeleteTarget({ type: 'peer', id: peer.id, label: peer.name })}>
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Dialogs */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editingTunnel ? 'Edit WireGuard Tunnel' : 'Create WireGuard Tunnel'}</DialogTitle>
        <Box sx={{ px: 3, pb: 3 }}>
          <MutationErrorAlert error={createTunnelMutation.error ?? updateTunnelMutation.error} sx={{ mb: 2 }} />
          <WireGuardTunnelForm
            initialData={editingTunnel}
            onSubmit={handleFormSubmit}
            onCancel={() => setDialogOpen(false)}
            isSubmitting={createTunnelMutation.isPending || updateTunnelMutation.isPending}
          />
        </Box>
      </Dialog>

      <Dialog open={peerDialogOpen} onClose={() => setPeerDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editingPeer ? 'Edit WireGuard Peer' : 'Create WireGuard Peer'}</DialogTitle>
        <Box sx={{ px: 3, pb: 3 }}>
          <MutationErrorAlert error={peerMutation.error} sx={{ mb: 2 }} />
          <WireGuardPeerForm
            tunnels={tunnels}
            initialData={editingPeer}
            onSubmit={(data) => peerMutation.mutate({ id: editingPeer?.id, data })}
            onCancel={() => setPeerDialogOpen(false)}
            isSubmitting={peerMutation.isPending}
          />
        </Box>
      </Dialog>

      <WireGuardClientDialog
        open={clientTunnel !== null}
        tunnel={clientTunnel}
        peers={peers}
        onClose={() => setClientTunnel(null)}
      />

      <ConfirmDialog
        open={deleteTarget !== null}
        title={`Delete WireGuard ${deleteTarget?.type === 'tunnel' ? 'Tunnel' : 'Peer'}`}
        message={`Are you sure you want to delete "${deleteTarget?.label}"?`}
        confirmLabel="Delete"
        destructive
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </Box>
  );
}