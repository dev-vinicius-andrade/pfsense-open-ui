import { useState } from 'react';
import { Alert, Paper, Typography } from '@mui/material';
import type { Dhcp6State } from '@/api/modules/dhcp6';
import { Dhcp6Gate } from './Dhcp6Gate';
import { raFields } from './fields';
import { InterfacePicker } from './InterfacePicker';
import { SettingsForm } from './SettingsForm';

function Advertisements({ state }: { state: Dhcp6State }) {
  const interfaces = state.interfaces.filter((i) => i.ra_available);
  const [chosen, setChosen] = useState('');
  const iface = interfaces.find((i) => i.id === chosen) ?? interfaces.find((i) => i.address_mode !== 'none') ?? interfaces[0];

  return (
    <Paper sx={{ p: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Typography variant="h6">Router Advertisement</Typography>
      {!iface ? (
        <Alert severity="info">Router advertisements need an interface with a static IPv6 address or Track Interface. This firewall has none.</Alert>
      ) : (
        <>
          <InterfacePicker items={interfaces.map((i) => ({ id: i.id, label: i.descr }))} value={iface.id} onChange={setChosen} />
          {iface.address_mode === 'none' && (
            <Alert severity="info">This interface has no IPv6 configuration, so advertisements can only be disabled here.</Alert>
          )}
          <SettingsForm
            key={iface.id}
            fields={raFields(state.nat64_override, iface.ra_interfaces.map((c) => [c.id, c.label]))}
            stored={iface.ra}
            target={{ action: 'save_ra', interface: iface.id }}
          />
        </>
      )}
    </Paper>
  );
}

export function RouterAdvertisementTab() {
  return <Dhcp6Gate what="the router advertisement settings">{(state) => <Advertisements state={state} />}</Dhcp6Gate>;
}
