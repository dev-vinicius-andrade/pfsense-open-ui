import { Alert, Paper, Typography } from '@mui/material';
import type { Dhcp6State } from '@/api/modules/dhcp6';
import { Dhcp6Gate } from './Dhcp6Gate';
import type { Field } from './fields';
import { SettingsForm } from './SettingsForm';

function Relay({ state }: { state: Dhcp6State }) {
  const fields: Field[] = [
    { key: 'enable', label: 'Enable DHCPv6 Relay', type: 'bool', disabled: state.server_blocks_relay && !state.relay.enable },
    {
      key: 'interface', label: 'Downstream Interfaces', type: 'multi', help: 'Interfaces without an IPv6 address are not shown',
      options: state.relay_interfaces.map((c) => [c.id, c.label]),
    },
    {
      key: 'carpstatusvip', label: 'CARP Status VIP', type: 'select', help: 'Run only while this virtual IP is master',
      options: [['none', 'None'], ...state.carp_vips.map((c): [string, string] => [c.id, c.label])],
    },
    { key: 'agentoption', label: 'Append circuit ID and agent ID to requests', type: 'bool' },
    { key: 'server', label: 'Upstream Servers', type: 'list', help: 'IPv6 addresses, separated with commas' },
  ];
  return (
    <Paper sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography variant="h6">DHCPv6 Relay</Typography>
      {state.server_blocks_relay && (
        <Alert severity="warning">DHCPv6 Relay cannot be enabled while the DHCPv6 server is enabled on any interface.</Alert>
      )}
      <SettingsForm fields={fields} stored={state.relay} target={{ action: 'save_relay' }} />
    </Paper>
  );
}

export function Dhcp6RelayTab() {
  return <Dhcp6Gate what="the DHCPv6 relay settings">{(state) => <Relay state={state} />}</Dhcp6Gate>;
}
