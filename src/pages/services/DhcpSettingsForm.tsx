import { Box, Typography } from '@mui/material';
import type { DhcpServerConfig } from '@/api/modules/services';
import type { InterfaceConfig } from '@/api/modules/interfaces';
import { AccessFields, ClientOptions, Group, LeaseTimes, Row } from './dhcpFields';
import { dhcpFields, inUse } from './dhcpFieldSet';

interface DhcpSettingsFormProps {
  value: Partial<DhcpServerConfig>;
  iface?: InterfaceConfig;
  gap: number;
  onChange: (field: keyof DhcpServerConfig, next: unknown) => void;
}

export function DhcpSettingsForm({ value, iface, gap, onChange }: DhcpSettingsFormProps) {
  const change = (field: string, next: unknown) => onChange(field as keyof DhcpServerConfig, next);
  const f = dhcpFields(value, change);
  const address = iface?.ipv4_address;

  return (
    <>
      {f.flag('enable', 'Enable DHCP Server')}

      <Typography variant="subtitle2">Address pool</Typography>
      {address && (
        <Typography variant="body2" color="text.secondary">
          This interface is {address}/{iface?.ipv4_subnet}. The range has to be inside that subnet.
        </Typography>
      )}
      <Row>
        {f.text('range_from', 'Range From', { placeholder: '192.168.1.100' })}
        {f.text('range_to', 'Range To', { placeholder: '192.168.1.199' })}
      </Row>

      <Typography variant="subtitle2">Handed to clients</Typography>
      <ClientOptions value={value} onChange={change} gatewayHint={address} />

      <Typography variant="subtitle2">Lease times</Typography>
      <LeaseTimes value={value} onChange={change} />

      <Box>
        <Group
          title="Access control"
          gap={gap}
          inUse={inUse(value, 'deny_unknown', 'mac_allow', 'mac_deny', 'staticarp', 'ignore_bootp', 'ignoreclientuids', 'nonak')}
        >
          <AccessFields value={value} onChange={change} />
          <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2 }}>
            {f.flag('staticarp', 'Static ARP for leases')}
            {f.flag('nonak', 'Ignore denied clients instead of rejecting them')}
          </Box>
        </Group>

        <Group
          title="Advanced"
          gap={gap}
          inUse={inUse(value, 'failover_peerip', 'disablepingcheck', 'dhcpleaseinlocaltime', 'statsgraph')}
        >
          <Row>{f.text('failover_peerip', 'Failover Peer IP', { helperText: 'Empty: no failover.' })}</Row>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2 }}>
            {f.flag('disablepingcheck', 'Skip the ping check before leasing')}
            {f.flag('dhcpleaseinlocaltime', 'Show lease times in local time')}
            {f.flag('statsgraph', 'Graph lease statistics')}
          </Box>
        </Group>

        <Group title="Network boot" gap={gap} inUse={inUse(value, 'netboot')}>
          {f.flag('netboot', 'Enable network booting')}
          {value.netboot && (
            <>
              <Row>
                {f.text('nextserver', 'Next Server')}
                {f.text('filename', 'BIOS Boot File')}
              </Row>
              <Row>
                {f.text('filename32', 'UEFI 32-bit Boot File')}
                {f.text('filename64', 'UEFI 64-bit Boot File')}
              </Row>
              <Row>
                {f.text('filename32arm', 'ARM 32-bit Boot File')}
                {f.text('filename64arm', 'ARM 64-bit Boot File')}
              </Row>
              <Row>
                {f.text('uefihttpboot', 'UEFI HTTP Boot URL')}
                {f.text('rootpath', 'Root Path')}
              </Row>
            </>
          )}
        </Group>
      </Box>
    </>
  );
}
