import { Typography } from '@mui/material';
import { MISC_PATHS, type PppoeServer, type PppoeUser } from '@/api/modules/miscServices';
import { useInterfaceOptions } from '@/pages/interfaces/dialogs/useInterfaceOptions';
import { CompanionForm } from './CompanionForm';
import { Check, Entries, Row, Select, Text, type Option } from './fields';

const newServer = (): PppoeServer => ({
  pppoeid: 0, enable: true, interface: '', descr: '', localip: '', remoteip: '', pppoe_subnet: '24',
  n_pppoe_units: '10', n_pppoe_maxlogin: '1', paporchap: 'chap', dns1: '', dns2: '',
  radius_enable: false, radius_server: '', radius_port: '', radius_acctport: '', has_radius_secret: false,
  radius2_enable: false, radius2_server: '', radius2_port: '', radius2_acctport: '', has_radius2_secret: false,
  radius_accounting: false, radius_issue_ips: false, radius_nasip: '', radius_acct_update: '', users: [],
});

function problem({ servers }: { servers: PppoeServer[] }): string | null {
  if (servers.some((s) => !s.interface)) return 'Every server needs an interface.';
  if (servers.some((s) => s.enable && (!s.localip || !s.remoteip))) return 'An enabled server needs a server address and a remote range.';
  if (servers.some((s) => s.users.some((u) => !u.username))) return 'Every user needs a name.';
  return null;
}

const secretHelp = (stored: boolean) => (stored ? 'Set. Leave empty to keep it.' : 'Not set');

function ServerFields({ server, interfaces, edit }: {
  server: PppoeServer;
  interfaces: Option[];
  edit: (changes: Partial<PppoeServer>) => void;
}) {
  const radius = server.radius_enable || server.radius_server !== '';
  return (
    <>
      <Check label="Enable PPPoE Server" checked={server.enable} onChange={(enable) => edit({ enable })} />
      <Row>
        <Select label="Interface" value={server.interface} options={interfaces} onChange={(value) => edit({ interface: value })} />
        <Text label="Description" value={server.descr} onChange={(descr) => edit({ descr })} />
        <Select label="Authentication Type" value={server.paporchap} options={[['chap', 'CHAP'], ['pap', 'PAP']]} onChange={(value) => edit({ paporchap: value as PppoeServer['paporchap'] })} />
      </Row>
      <Row>
        <Text label="Total User Count" value={server.n_pppoe_units} onChange={(n_pppoe_units) => edit({ n_pppoe_units })} helperText="1 to 255" />
        <Text label="User Max Logins" value={server.n_pppoe_maxlogin} onChange={(n_pppoe_maxlogin) => edit({ n_pppoe_maxlogin })} helperText="1 to 255" />
      </Row>
      <Row>
        <Text label="Server Address" value={server.localip} onChange={(localip) => edit({ localip })} />
        <Text label="Remote Address Range" value={server.remoteip} onChange={(remoteip) => edit({ remoteip })} />
        <Text label="Subnet Mask" value={server.pppoe_subnet} onChange={(pppoe_subnet) => edit({ pppoe_subnet })} helperText="0 to 32" />
      </Row>
      <Row>
        <Text label="DNS Server 1" value={server.dns1} onChange={(dns1) => edit({ dns1 })} />
        <Text label="DNS Server 2" value={server.dns2} onChange={(dns2) => edit({ dns2 })} />
      </Row>
      <Typography variant="subtitle2">RADIUS</Typography>
      <Row>
        <Check label="Use RADIUS Authentication" checked={server.radius_enable} onChange={(radius_enable) => edit({ radius_enable })} />
        <Check label="Use a Backup RADIUS Server" checked={server.radius2_enable} onChange={(radius2_enable) => edit({ radius2_enable })} />
      </Row>
      {radius && (
        <>
          <Row>
            <Text label="RADIUS Server" value={server.radius_server} onChange={(radius_server) => edit({ radius_server })} />
            <Text label="Authentication Port" value={server.radius_port} onChange={(radius_port) => edit({ radius_port })} placeholder="1812" />
            <Text label="Accounting Port" value={server.radius_acctport} onChange={(radius_acctport) => edit({ radius_acctport })} placeholder="1813" />
            <Text label="Shared Secret" type="password" value={server.radius_secret ?? ''} onChange={(radius_secret) => edit({ radius_secret })} helperText={secretHelp(server.has_radius_secret)} />
          </Row>
          {(server.radius2_enable || server.radius2_server !== '') && (
            <Row>
              <Text label="Backup RADIUS Server" value={server.radius2_server} onChange={(radius2_server) => edit({ radius2_server })} />
              <Text label="Backup Authentication Port" value={server.radius2_port} onChange={(radius2_port) => edit({ radius2_port })} />
              <Text label="Backup Accounting Port" value={server.radius2_acctport} onChange={(radius2_acctport) => edit({ radius2_acctport })} />
              <Text label="Backup Shared Secret" type="password" value={server.radius2_secret ?? ''} onChange={(radius2_secret) => edit({ radius2_secret })} helperText={secretHelp(server.has_radius2_secret)} />
            </Row>
          )}
          <Row>
            <Text label="NAS IP Address" value={server.radius_nasip} onChange={(radius_nasip) => edit({ radius_nasip })} />
            <Text label="Accounting Update (seconds)" value={server.radius_acct_update} onChange={(radius_acct_update) => edit({ radius_acct_update })} />
          </Row>
          <Row>
            <Check label="Use RADIUS Accounting" checked={server.radius_accounting} onChange={(radius_accounting) => edit({ radius_accounting })} />
            <Check label="Assign IP addresses from RADIUS replies" checked={server.radius_issue_ips} onChange={(radius_issue_ips) => edit({ radius_issue_ips })} />
          </Row>
        </>
      )}
      <Entries<PppoeUser>
        title="Users"
        noun="user"
        items={server.users}
        onChange={(users) => edit({ users })}
        create={() => ({ username: '', password: '', ip: '' })}
      >
        {(user, change) => (
          <Row>
            <Text label="Username" value={user.username} onChange={(username) => change({ username })} />
            <Text label="Password" type="password" value={user.password ?? ''} onChange={(password) => change({ password })} helperText="Empty keeps the stored one" />
            <Text label="Fixed IP Address" value={user.ip} onChange={(ip) => change({ ip })} />
          </Row>
        )}
      </Entries>
    </>
  );
}

export function PppoeServerTab() {
  const { assignedIds, assignedLabels } = useInterfaceOptions(true);
  const interfaces: Option[] = assignedIds.map((id) => [id, assignedLabels[id]]);

  return (
    <CompanionForm<{ servers: PppoeServer[] }>
      path={MISC_PATHS.pppoe}
      title="PPPoE Server"
      intro="Saving applies at once. Changing a server's settings restarts it and drops its sessions; changing only its users does not."
      problem={problem}
    >
      {({ servers }, change) => (
        <Entries<PppoeServer> title="Servers" noun="server" items={servers} onChange={(next) => change({ servers: next })} create={newServer}>
          {(server, edit) => <ServerFields server={server} interfaces={interfaces} edit={edit} />}
        </Entries>
      )}
    </CompanionForm>
  );
}
