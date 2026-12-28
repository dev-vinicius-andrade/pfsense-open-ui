import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, Typography } from '@mui/material';
import {
  disconnectOpenVpnClient, fetchIpsecSas, fetchOpenVpnClientStates, fetchOpenVpnServerStates, fetchWireGuardPeerStatus,
  type WireGuardPeerStatus,
} from '@/api/modules/vpnStatus';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { QueryBoundary } from '@/components/shared/QueryBoundary';
import { SimpleTable, type Column } from '@/components/shared/SimpleTable';
import { formatBytes } from '@/pages/interfaces/interfaceDetails';

const POLL = 10_000;

export function OpenVpnStatus({ showRoutes, dense }: { showRoutes: boolean; dense: boolean }) {
  const queryClient = useQueryClient();
  const servers = useQuery({ queryKey: ['status', 'openvpn', 'servers'], queryFn: fetchOpenVpnServerStates, refetchInterval: POLL });
  const clients = useQuery({ queryKey: ['status', 'openvpn', 'clients'], queryFn: fetchOpenVpnClientStates, refetchInterval: POLL });
  const disconnect = useMutation({
    mutationFn: ([server, connection]: [number, number]) => disconnectOpenVpnClient(server, connection),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['status', 'openvpn'] }),
  });
  return (
    <>
      <MutationErrorAlert error={disconnect.error} sx={{ mb: 1 }} />
      <QueryBoundary query={servers}>
        {(list) => (
          <>
            {list.length === 0 && <Typography sx={{ mb: 1 }}>No OpenVPN servers are running.</Typography>}
            {list.map((server, s) => (
              <div key={server.id ?? s}>
                <Typography variant="subtitle1">{server.name}: connections</Typography>
                <SimpleTable
                  dense={dense}
                  empty="No clients connected."
                  rows={server.conns ?? []}
                  columns={[
                    ['Common name', (c) => c.common_name],
                    ['User', (c) => c.user_name || '-'],
                    ['Real address', (c) => c.remote_host],
                    ['Virtual address', (c) => [c.virtual_addr, c.virtual_addr6].filter(Boolean).join(', ')],
                    ['Connected since', (c) => c.connect_time],
                    ['Sent / received', (c) => `${formatBytes(c.bytes_sent ?? 0)} / ${formatBytes(c.bytes_recv ?? 0)}`],
                    ['Cipher', (c) => c.cipher || '-'],
                    ['Actions', (_, i) => (
                      <Button size="small" color="error" disabled={disconnect.isPending} onClick={() => disconnect.mutate([server.id ?? s, i])}>Disconnect</Button>
                    )],
                  ]}
                />
                {showRoutes && (server.routes?.length ?? 0) > 0 && (
                  <>
                    <Typography variant="subtitle2">Routing table</Typography>
                    <SimpleTable
                      dense={dense}
                      empty=""
                      rows={server.routes ?? []}
                      columns={[
                        ['Common name', (r) => r.common_name],
                        ['Real address', (r) => r.remote_host],
                        ['Target network', (r) => r.virtual_addr],
                        ['Last used', (r) => r.last_time],
                      ]}
                    />
                  </>
                )}
              </div>
            ))}
          </>
        )}
      </QueryBoundary>
      <Typography variant="subtitle1">Clients</Typography>
      <QueryBoundary query={clients}>
        {(list) => (
          <SimpleTable
            dense={dense}
            empty="No OpenVPN clients are running."
            rows={list}
            columns={[
              ['Name', (c) => c.name],
              ['Status', (c) => [c.status, c.state_detail].filter(Boolean).join(': ')],
              ['Connected since', (c) => c.connect_time || '-'],
              ['Remote host', (c) => c.remote_host || '-'],
              ['Virtual address', (c) => c.virtual_addr || '-'],
            ]}
          />
        )}
      </QueryBoundary>
    </>
  );
}

export function IpsecStatus({ showChildren, dense }: { showChildren: boolean; dense: boolean }) {
  const query = useQuery({ queryKey: ['status', 'ipsec', 'sas'], queryFn: fetchIpsecSas, refetchInterval: POLL });
  return (
    <QueryBoundary query={query}>
      {(sas) => (
        <>
          <SimpleTable
            dense={dense}
            empty="No IPsec security associations."
            rows={sas}
            columns={[
              ['Connection', (s) => `${s.con_id} #${s.uniqueid}`],
              ['Local', (s) => `${s.local_id} (${s.local_host})`],
              ['Remote', (s) => `${s.remote_id} (${s.remote_host})`],
              ['IKE', (s) => `v${s.version}`],
              ['State', (s) => s.state],
              ['Established', (s) => (s.established ? `${s.established}s ago` : '-')],
              ['Rekey in', (s) => (s.rekey_time ? `${s.rekey_time}s` : '-')],
            ]}
          />
          {showChildren && (
            <>
              <Typography variant="subtitle1">Child SAs</Typography>
              <SimpleTable
                dense={dense}
                empty="No child SAs."
                rows={sas.flatMap((s) => s.child_sas ?? [])}
                columns={[
                  ['Name', (c) => c.name],
                  ['Local', (c) => (c.local_ts ?? []).join(', ')],
                  ['Remote', (c) => (c.remote_ts ?? []).join(', ')],
                  ['State', (c) => c.state],
                  ['Algorithms', (c) => [c.protocol, c.encr_alg, c.integ_alg].filter(Boolean).join(' / ')],
                  ['In / out', (c) => `${formatBytes(c.bytes_in ?? 0)} / ${formatBytes(c.bytes_out ?? 0)}`],
                  ['Rekey in', (c) => `${c.rekey_time}s`],
                ]}
              />
            </>
          )}
        </>
      )}
    </QueryBoundary>
  );
}

export function WireGuardStatus({ showKeys, dense }: { showKeys: boolean; dense: boolean }) {
  const query = useQuery({ queryKey: ['status', 'wireguard', 'peers'], queryFn: fetchWireGuardPeerStatus, refetchInterval: POLL });
  const handshake = (v: number | string | null) => (!v ? 'never' : typeof v === 'number' ? new Date(v * 1000).toLocaleString() : v);
  return (
    <QueryBoundary query={query}>
      {(peers) => (
        <SimpleTable
          dense={dense}
          empty="No WireGuard peers are active."
          rows={peers}
          columns={[
            ['Tunnel', (p) => p.tunnel_device],
            ['Peer', (p) => p.descr || '-'],
            ...(showKeys ? [['Public key', (p) => p.public_key] as Column<WireGuardPeerStatus>] : []),
            ['Endpoint', (p) => p.endpoint || '-'],
            ['Allowed IPs', (p) => (p.allowed_ips ?? []).join(', ')],
            ['Latest handshake', (p) => handshake(p.latest_handshake)],
            ['Received / sent', (p) => `${formatBytes(p.transfer_rx ?? 0)} / ${formatBytes(p.transfer_tx ?? 0)}`],
          ]}
        />
      )}
    </QueryBoundary>
  );
}
