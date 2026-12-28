import { Box, Checkbox, FormControlLabel, MenuItem, TextField } from '@mui/material';
import type { DnsForwarderSettings } from '@/api/modules/services';

const DHCP_FLAGS: [keyof DnsForwarderSettings, string][] = [
  ['regdhcp', 'Register DHCP Leases'],
  ['regdhcpstatic', 'Register DHCP Static Mappings'],
  ['dhcpfirst', 'Resolve DHCP Mappings First'],
];
const FLAGS: [keyof DnsForwarderSettings, string][] = [
  ['no_system_dns', 'Ignore System DNS Servers'],
  ['strict_order', 'Query DNS Servers Sequentially'],
  ['domain_needed', 'Require Domain'],
  ['no_private_reverse', 'Do Not Forward Private Reverse Lookups'],
  ['strictbind', 'Strict Interface Binding'],
];

interface Props {
  settings: Partial<DnsForwarderSettings>;
  onChange: (field: keyof DnsForwarderSettings, value: unknown) => void;
}

export function DnsForwarderSettingsFields({ settings, onChange }: Props) {
  const choices = (settings.available_interfaces ?? []).map((entry) => {
    const [value, ...description] = entry.split('|');
    return [value, description.join('|') || value];
  });
  const selected = settings.interface ?? [];
  const names = new Map(choices.map(([value, name]) => [value, name]));
  const check = ([field, label]: [keyof DnsForwarderSettings, string], disabled = false) => (
    <FormControlLabel
      key={field}
      label={label}
      disabled={disabled}
      control={<Checkbox checked={Boolean(settings[field])} onChange={(e) => onChange(field, e.target.checked)} />}
    />
  );

  return (
    <>
      {check(['enable', 'Enable DNS Forwarder'])}
      <TextField
        label="Listen Port"
        type="number"
        value={settings.port ?? ''}
        placeholder="53"
        onChange={(e) => onChange('port', e.target.value)}
        sx={{ maxWidth: 200 }}
      />
      <TextField
        select
        label="Interfaces"
        value={selected}
        helperText="Nothing selected answers on all interfaces"
        slotProps={{
          select: {
            multiple: true,
            displayEmpty: true,
            renderValue: (value) => (value as string[]).map((v) => names.get(v) ?? v).join(', ') || 'All',
          },
          inputLabel: { shrink: true },
        }}
        onChange={(e) => onChange('interface', e.target.value)}
      >
        {choices.map(([value, name]) => <MenuItem key={value} value={value}>{name}</MenuItem>)}
      </TextField>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
        {DHCP_FLAGS.map((flag) => check(flag, settings.dhcp_registration === false))}
        {FLAGS.map((flag) => check(flag))}
      </Box>
      <TextField
        label="Custom Options"
        value={settings.custom_options ?? ''}
        onChange={(e) => onChange('custom_options', e.target.value)}
        multiline
        minRows={3}
        helperText="dnsmasq options, separated by spaces or new lines"
      />
    </>
  );
}
