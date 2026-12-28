import { useQuery } from '@tanstack/react-query';
import { fetchAuthorities, fetchRevocationLists, certificateQueryKeys } from '@/api/modules/certificates';
import { fetchRows } from '@/api/modules/bindRadius';
import { PackageList } from '../packages/PackageList';
import { PackageSettings } from '../packages/PackageSettings';
import { PackageTabs } from '../packages/PackageTabs';
import { clientGroups, eapGroups, interfaceGroups, ldapGroups, macGroups, userGroups, type Options } from './fields';

export interface FreeRadiusConfig {
  showInterfaces?: boolean;
  showEap?: boolean;
  showLdap?: boolean;
  compactMode?: boolean;
}

const BASE = '/services/freeradius';

const toOptions = (rows: { refid?: unknown; descr?: unknown }[] | undefined): Options =>
  (rows ?? []).map((r) => [String(r.refid), String(r.descr || r.refid)]);

/** Certificate choices. Only the reference and the name are kept. */
function useCertificateOptions() {
  const authorities = useQuery({ queryKey: certificateQueryKeys.authorities, queryFn: fetchAuthorities });
  const lists = useQuery({ queryKey: certificateQueryKeys.revocationLists, queryFn: fetchRevocationLists });
  const certificates = useQuery({
    queryKey: ['services', 'certificateNames'],
    queryFn: async () => toOptions(await fetchRows('/system/certificates')),
  });
  return { authorities: toOptions(authorities.data), lists: toOptions(lists.data), certificates: certificates.data ?? [] };
}

function Eap() {
  const { authorities, lists, certificates } = useCertificateOptions();
  return <PackageSettings title="EAP" path={`${BASE}/eap`} groups={eapGroups(authorities, lists, certificates)} />;
}

function Ldap() {
  const { authorities, certificates } = useCertificateOptions();
  return <PackageSettings title="LDAP" path={`${BASE}/ldap`} groups={ldapGroups(authorities, certificates)} />;
}

export function FreeRadiusTab({ config = {} }: { config?: FreeRadiusConfig }) {
  const { showInterfaces = true, showEap = true, showLdap = true, compactMode = false } = config;
  return (
    <PackageTabs
      tabs={[
        {
          id: 'users',
          label: 'Users',
          content: (
            <PackageList
              title="Users" noun="User" many={`${BASE}/users`} one={`${BASE}/user`} nameKey="username" compact={compactMode}
              groups={userGroups}
              columns={[
                ['Username', (r) => String(r.username)],
                ['Sign-in', (r) => (r.motp_enable ? 'One-time password' : 'Password')],
                ['IP Address', (r) => String(r.framed_ip_address || '-')],
                ['VLAN', (r) => String(r.vlan_id || '-')],
                ['Description', (r) => String(r.description ?? '')],
              ]}
            />
          ),
        },
        {
          id: 'macs',
          label: 'MACs',
          content: (
            <PackageList
              title="MACs" noun="MAC" many={`${BASE}/macs`} one={`${BASE}/mac`} nameKey="mac" compact={compactMode}
              groups={macGroups}
              columns={[
                ['MAC Address', (r) => String(r.mac)],
                ['IP Address', (r) => String(r.framed_ip_address || '-')],
                ['VLAN', (r) => String(r.vlan_id || '-')],
                ['Description', (r) => String(r.description ?? '')],
              ]}
            />
          ),
        },
        {
          id: 'clients',
          label: 'NAS / Clients',
          content: (
            <PackageList
              title="Clients" noun="Client" many={`${BASE}/clients`} one={`${BASE}/client`} nameKey="shortname" compact={compactMode}
              groups={clientGroups}
              columns={[
                ['Address', (r) => String(r.addr)],
                ['Short Name', (r) => String(r.shortname)],
                ['NAS Type', (r) => String(r.nastype || '-')],
                ['Protocol', (r) => String(r.proto)],
                ['Description', (r) => String(r.description ?? '')],
              ]}
            />
          ),
        },
        {
          id: 'interfaces',
          label: 'Interfaces',
          hidden: !showInterfaces,
          content: (
            <PackageList
              title="Interfaces" noun="Interface" many={`${BASE}/interfaces`} one={`${BASE}/interface`} nameKey="addr" compact={compactMode}
              groups={interfaceGroups}
              columns={[
                ['Address', (r) => String(r.addr)],
                ['Port', (r) => String(r.port)],
                ['Type', (r) => String(r.type)],
                ['Description', (r) => String(r.description ?? '')],
              ]}
            />
          ),
        },
        { id: 'eap', label: 'EAP', hidden: !showEap, content: <Eap /> },
        { id: 'ldap', label: 'LDAP', hidden: !showLdap, content: <Ldap /> },
      ]}
    />
  );
}
