import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Typography } from '@mui/material';
import { readOpenUi, writeOpenUi, type FormValues, type IpsecMobile } from '@/api/modules/openui';
import { PendingChangesBanner } from '@/components/shared/PendingChangesBanner';
import { QueryBoundary } from '@/components/shared/QueryBoundary';
import { SettingsForm } from '@/components/shared/SettingsForm';
import type { Field } from '@/components/shared/SpecForm';
import { useIpsecPending } from './useIpsecPending';
import { IpsecMobileTunnelSection } from './IpsecMobileTunnelSection';

const KEY = ['vpn', 'ipsec', 'mobile'];
const LISTS = ['user_source', 'auth_groups'];

function fields({ auth_servers, groups }: IpsecMobile): Field[] {
  const set = (v: FormValues, key: string) => v[key] === true;
  return [
    { key: 'enable', label: 'Enable IPsec mobile client support', type: 'check' },
    { key: 'user_source', label: 'User authentication', type: 'multi', options: auth_servers.map((s) => [s, s]), required: true },
    { key: 'group_source', label: 'Limit to groups', type: 'check' },
    { key: 'auth_groups', label: 'Groups', type: 'multi', options: groups.map((g) => [g, g]), show: (v) => set(v, 'group_source') },
    { key: 'radiusaccounting', label: 'RADIUS accounting', type: 'check' },
    { key: 'radius_ip_priority_enable', label: 'RADIUS IP takes priority over the pool', type: 'check' },
    { key: 'pool_address', label: 'Virtual address pool network', help: 'Blank: no pool.' },
    { key: 'pool_netbits', label: 'Pool prefix length' },
    { key: 'pool_address_v6', label: 'Virtual IPv6 address pool network' },
    { key: 'pool_netbits_v6', label: 'IPv6 pool prefix length' },
    { key: 'radius_retransmit_base', label: 'RADIUS retransmit base' },
    { key: 'radius_retransmit_timeout', label: 'RADIUS retransmit timeout' },
    { key: 'radius_retransmit_tries', label: 'RADIUS retransmit tries' },
    { key: 'radius_sockets', label: 'RADIUS sockets' },
    { key: 'net_list', label: 'Provide the list of accessible networks to clients', type: 'check' },
    { key: 'save_passwd', label: 'Allow clients to save the password', type: 'check' },
    { key: 'dns_domain', label: 'DNS default domain' },
    { key: 'dns_split', label: 'Split DNS domains', help: 'Separated by spaces.' },
    ...[1, 2, 3, 4].map((n): Field => ({ key: `dns_server${n}`, label: `DNS server ${n}` })),
    { key: 'wins_server1', label: 'WINS server 1' },
    { key: 'wins_server2', label: 'WINS server 2' },
    { key: 'pfs_group', label: 'Phase 2 PFS group', help: 'Blank: as each phase 2 says.' },
    { key: 'login_banner', label: 'Login banner' },
  ];
}

export function IpsecMobileSection() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: KEY, queryFn: () => readOpenUi<IpsecMobile>('ipsec/mobile') });
  const { markPending, banner } = useIpsecPending();
  return (
    <>
      <PendingChangesBanner {...banner} />
      <QueryBoundary query={query} companion>
        {(data) => {
          const initial = { ...data.settings };
          for (const key of LISTS) initial[key] = String(initial[key] ?? '').split(',').filter(Boolean);
          const save = (values: FormValues) => {
            const input: Record<string, unknown> = { ...values };
            for (const key of LISTS) input[key] = (values[key] as string[]).join(',');
            return writeOpenUi('ipsec/mobile', input);
          };
          return (
            <>
              {!data.has_phase1 && <Alert severity="info" sx={{ mb: 1 }}>There is no phase 1 for mobile clients yet. Create one under Mobile tunnel below.</Alert>}
              <SettingsForm
                fields={fields(data)}
                initial={initial}
                save={save}
                onSaved={() => { markPending(); void queryClient.invalidateQueries({ queryKey: KEY }); }}
              />
              <Typography variant="subtitle1" sx={{ mb: 1 }}>Mobile tunnel</Typography>
              <IpsecMobileTunnelSection onSaved={() => { markPending(); void queryClient.invalidateQueries({ queryKey: ['vpn', 'ipsec'] }); }} />
            </>
          );
        }}
      </QueryBoundary>
    </>
  );
}
