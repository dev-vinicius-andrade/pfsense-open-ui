import { useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import QRCode from 'qrcode';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  TextField,
  Typography,
} from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import DownloadIcon from '@mui/icons-material/Download';
import {
  applyWireGuardChanges,
  createWireGuardPeer,
  vpnQueryKeys,
  type WireGuardPeer,
  type WireGuardTunnel,
} from '@/api/modules/vpn';
import { describeMutationError } from '@/components/shared/mutationError';
import {
  buildClientConfig,
  derivePublicKey,
  generatePresharedKey,
  generatePrivateKey,
  suggestClientAddress,
} from '@/utils/wireguard';

interface Props {
  open: boolean;
  tunnel: WireGuardTunnel | null;
  peers: WireGuardPeer[];
  onClose: () => void;
}

const splitList = (v: string) => v.split(',').map((x) => x.trim()).filter(Boolean);

/**
 * Creates a peer for a mobile/desktop client and shows its config as text and a QR code
 * (pfSense itself offers neither). The client's private key is generated in the browser, shown
 * once and never sent to the firewall; only the public key is stored.
 */
export function WireGuardClientDialog({ open, tunnel, peers, onClose }: Props) {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [endpoint, setEndpoint] = useState('');
  const [dns, setDns] = useState('');
  const [allowedIps, setAllowedIps] = useState('0.0.0.0/0, ::/0');
  const [keepalive, setKeepalive] = useState(25);
  const [usePsk, setUsePsk] = useState(true);
  const [config, setConfig] = useState('');
  const [qr, setQr] = useState('');
  const [error, setError] = useState('');

  // Reset only when the dialog opens for a tunnel. `peers` refetches right after the peer is created
  // and must not wipe the result screen, so it is read through a ref.
  const peersRef = useRef(peers);
  useEffect(() => {
    peersRef.current = peers;
  }, [peers]);

  useEffect(() => {
    if (!open || !tunnel) return;
    setName('');
    setConfig('');
    setQr('');
    setError('');
    setAddress(suggestClientAddress(tunnel.addresses, peersRef.current.filter((p) => p.tunnel_id === tunnel.id).flatMap((p) => p.allowed_ips)));
    setEndpoint(`${window.location.hostname}:${tunnel.listen_port}`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, tunnel?.id]);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!tunnel) throw new Error('No tunnel selected');
      const privateKey = generatePrivateKey();
      const presharedKey = usePsk ? generatePresharedKey() : undefined;
      await createWireGuardPeer({
        tunnel_id: tunnel.id,
        name,
        enabled: true,
        public_key: derivePublicKey(privateKey),
        preshared_key: presharedKey,
        allowed_ips: splitList(address),
        description: name,
      });
      await applyWireGuardChanges().catch(() => undefined);
      const text = buildClientConfig({
        privateKey,
        addresses: splitList(address),
        dns: splitList(dns),
        mtu: tunnel.mtu,
        serverPublicKey: tunnel.public_key,
        presharedKey,
        endpoint: endpoint.trim() || undefined,
        allowedIps: splitList(allowedIps),
        keepalive,
      });
      return { text, qr: await QRCode.toDataURL(text, { margin: 1, width: 280, errorCorrectionLevel: 'M' }) };
    },
    onSuccess: ({ text, qr: dataUrl }) => {
      setConfig(text);
      setQr(dataUrl);
      void queryClient.invalidateQueries({ queryKey: vpnQueryKeys.wireguardPeers });
    },
    onError: (e: unknown) => setError(describeMutationError(e)?.message ?? 'Request failed'),
  });

  const close = () => {
    setConfig('');
    setQr('');
    onClose();
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([config], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${name.replace(/[^\w.-]+/g, '_') || 'wireguard'}.conf`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const valid = name.trim() !== '' && splitList(address).length > 0 && splitList(allowedIps).length > 0;

  return (
    <Dialog open={open} onClose={close} maxWidth="sm" fullWidth>
      <DialogTitle>Add client to {tunnel?.name}</DialogTitle>
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '8px !important' }}>
        {config ? (
          <>
            <Alert severity="warning">
              This config contains the client's private key. It is shown only now and was not sent to the firewall.
            </Alert>
            <Box sx={{ display: 'flex', justifyContent: 'center' }}>
              {qr && <img src={qr} alt="WireGuard client QR code" width={280} height={280} />}
            </Box>
            <Typography variant="caption" color="text.secondary">
              In the WireGuard mobile app choose "Add tunnel" then "Scan from QR code".
            </Typography>
            <TextField value={config} multiline minRows={8} fullWidth slotProps={{ input: { readOnly: true, sx: { fontFamily: 'monospace', fontSize: '0.8rem' } } }} />
          </>
        ) : (
          <>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField label="Client name" value={name} onChange={(e) => setName(e.target.value)} fullWidth autoFocus />
            <TextField label="Client address" value={address} onChange={(e) => setAddress(e.target.value)} fullWidth helperText="Address inside the tunnel subnet, e.g. 10.0.0.2/32" />
            <TextField label="Server endpoint" value={endpoint} onChange={(e) => setEndpoint(e.target.value)} fullWidth helperText="Public host:port the client connects to" />
            <TextField label="Routed networks (AllowedIPs)" value={allowedIps} onChange={(e) => setAllowedIps(e.target.value)} fullWidth helperText="0.0.0.0/0, ::/0 sends all traffic through the VPN" />
            <TextField label="DNS (optional)" value={dns} onChange={(e) => setDns(e.target.value)} fullWidth placeholder="1.1.1.1" />
            <TextField label="Keepalive (seconds)" type="number" value={keepalive} onChange={(e) => setKeepalive(Number(e.target.value))} fullWidth />
            <FormControlLabel control={<Checkbox checked={usePsk} onChange={(e) => setUsePsk(e.target.checked)} />} label="Add a preshared key" />
          </>
        )}
      </DialogContent>
      <DialogActions>
        {config ? (
          <>
            <Button startIcon={<ContentCopyIcon />} onClick={() => void navigator.clipboard?.writeText(config)}>Copy</Button>
            <Button startIcon={<DownloadIcon />} onClick={download}>Download .conf</Button>
            <Button variant="contained" onClick={close}>Done</Button>
          </>
        ) : (
          <>
            <Button onClick={close} disabled={mutation.isPending}>Cancel</Button>
            <Button variant="contained" disabled={!valid || mutation.isPending} onClick={() => mutation.mutate()}>
              {mutation.isPending ? 'Creating...' : 'Create client'}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
}
