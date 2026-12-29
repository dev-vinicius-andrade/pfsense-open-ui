import type { ReactNode } from 'react';
import { Box, FormControlLabel, MenuItem, Stack, Switch, TextField, Typography } from '@mui/material';
import type { InterfaceExtra, OptionValue } from '@/api/modules/openuiSystem';

type Values = Record<string, OptionValue>;

interface Props {
  type4: string;
  type6: string;
  values: Values;
  extra?: InterfaceExtra;
  onChange: (key: string, value: OptionValue) => void;
}

const DHCP_TIMING: [string, string][] = [
  ['adv_dhcp_pt_timeout', 'Timeout (s)'], ['adv_dhcp_pt_retry', 'Retry (s)'],
  ['adv_dhcp_pt_select_timeout', 'Select timeout (s)'], ['adv_dhcp_pt_reboot', 'Reboot (s)'],
  ['adv_dhcp_pt_backoff_cutoff', 'Backoff cutoff (s)'], ['adv_dhcp_pt_initial_interval', 'Initial interval (s)'],
];

const DHCP_ADVANCED: [string, string][] = [
  ['adv_dhcp_send_options', 'Send options'], ['adv_dhcp_request_options', 'Request options'],
  ['adv_dhcp_required_options', 'Require options'], ['adv_dhcp_option_modifiers', 'Option modifiers'],
];

const DHCP6_ADVANCED: [string, string][] = [
  ['adv_dhcp6_interface_statement_send_options', 'Interface: send options'],
  ['adv_dhcp6_interface_statement_request_options', 'Interface: request options'],
  ['adv_dhcp6_interface_statement_script', 'Interface: script (path on the firewall)'],
  ['adv_dhcp6_id_assoc_statement_address_id', 'Address (NA) identity association ID'],
  ['adv_dhcp6_id_assoc_statement_address', 'Address'],
  ['adv_dhcp6_id_assoc_statement_address_pltime', 'Address preferred lifetime'],
  ['adv_dhcp6_id_assoc_statement_address_vltime', 'Address valid lifetime'],
  ['adv_dhcp6_id_assoc_statement_prefix_id', 'Prefix (PD) identity association ID'],
  ['adv_dhcp6_id_assoc_statement_prefix', 'Prefix'],
  ['adv_dhcp6_id_assoc_statement_prefix_pltime', 'Prefix preferred lifetime'],
  ['adv_dhcp6_id_assoc_statement_prefix_vltime', 'Prefix valid lifetime'],
  ['adv_dhcp6_prefix_selected_interface', 'Prefix interface'],
  ['adv_dhcp6_prefix_interface_statement_sla_id', 'Prefix interface sla-id'],
  ['adv_dhcp6_prefix_interface_statement_sla_len', 'Prefix interface sla-len'],
  ['adv_dhcp6_authentication_statement_authname', 'Authentication name'],
  ['adv_dhcp6_authentication_statement_protocol', 'Authentication protocol'],
  ['adv_dhcp6_authentication_statement_algorithm', 'Authentication algorithm'],
  ['adv_dhcp6_authentication_statement_rdm', 'Replay detection method'],
  ['adv_dhcp6_key_info_statement_keyname', 'Key name'],
  ['adv_dhcp6_key_info_statement_realm', 'Key realm'],
  ['adv_dhcp6_key_info_statement_keyid', 'Key ID'],
  ['adv_dhcp6_key_info_statement_expire', 'Key expiry'],
];

const SECRET = 'adv_dhcp6_key_info_statement_secret';
const PRIORITIES: [string, string][] = ['0', '1', '2', '3', '4', '5', '6', '7'].map((n) => [n, n]);
const PD_SIZES: [string, string][] = Array.from({ length: 17 }, (_, n) => [String(n), `/${64 - n}`]);

/** The settings of one address type that the REST API cannot write (see `companion/.../PfOpenUIInterfaceOptions`). */
export function InterfaceOptionFields({ type4, type6, values, extra, onChange }: Props) {
  const text = (key: string, label: string, hint?: string, type = 'text') => (
    <TextField
      key={key} label={label} type={type} fullWidth value={String(values[key] ?? '')} helperText={hint}
      onChange={(e) => onChange(key, e.target.value)}
    />
  );
  const flag = (key: string, label: string) => (
    <FormControlLabel
      key={key} label={label}
      control={<Switch checked={Boolean(values[key])} onChange={(e) => onChange(key, e.target.checked)} />}
    />
  );
  const select = (key: string, label: string, value: string, options: [string, string][]) => (
    <TextField
      select label={label} fullWidth value={value} onChange={(e) => onChange(key, e.target.value)}
      slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
    >
      {options.map(([option, name]) => <MenuItem key={option} value={option}>{name}</MenuItem>)}
    </TextField>
  );
  const vlanPriority = (enable: string, priority: string) =>
    extra?.is_vlan && (
      <>
        {flag(enable, 'Tag the client requests with a VLAN priority')}
        {Boolean(values[enable]) && select(priority, 'VLAN priority (802.1p)', String(values[priority] ?? ''), PRIORITIES)}
      </>
    );
  const group = (title: string, children: ReactNode) => (
    <Stack spacing={2}>
      <Typography variant="subtitle2">{title}</Typography>
      {children}
    </Stack>
  );

  return (
    <>
      {type4 === 'dhcp' && group('DHCP client', (
        <>
          {text('dhcphostname', 'DHCP hostname', 'Sent to the DHCP server; some providers need it')}
          <Box sx={{ display: 'flex', gap: 2 }}>
            {text('alias-address', 'Alias IPv4 address')}
            {text('alias-subnet', 'Alias subnet bits', undefined, 'number')}
          </Box>
          {text('dhcprejectfrom', 'Reject leases from', 'DHCP server addresses, separated by commas')}
          {vlanPriority('dhcpvlanenable', 'dhcpcvpt')}
          {flag('adv_dhcp_config_advanced', 'Advanced DHCP client options')}
          {Boolean(values.adv_dhcp_config_advanced) && (
            <>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(180px, 1fr))', gap: 2 }}>
                {DHCP_TIMING.map(([key, label]) => text(key, label, undefined, 'number'))}
              </Box>
              {DHCP_ADVANCED.map(([key, label]) => text(key, label))}
            </>
          )}
          {flag('adv_dhcp_config_file_override', 'Use my own dhclient configuration file')}
          {Boolean(values.adv_dhcp_config_file_override) && text('adv_dhcp_config_file_override_path', 'Configuration file path')}
        </>
      ))}

      {type6 === 'dhcp6' && group('DHCPv6 client', (
        <>
          {select(
            'dhcp6-ia-pd-len', 'DHCPv6 prefix delegation size', String(values['dhcp6-ia-pd-len'] || 'none'),
            [['none', 'None'], ...PD_SIZES],
          )}
          {flag('dhcp6-ia-pd-send-hint', 'Send the prefix size as a hint')}
          {flag('dhcp6prefixonly', 'Request only an IPv6 prefix')}
          {flag('dhcp6usev4iface', 'Use IPv4 connectivity as parent interface')}
          {flag('dhcp6withoutra', 'Do not wait for a router advertisement')}
          {text('dhcp6-duid', 'DHCPv6 DUID', 'Leave empty unless the provider requires a fixed one')}
          {vlanPriority('dhcp6vlanenable', 'dhcp6cvpt')}
          {flag('adv_dhcp6_config_advanced', 'Advanced DHCPv6 client options')}
          {Boolean(values.adv_dhcp6_config_advanced) && (
            <>
              {flag('adv_dhcp6_interface_statement_information_only_enable', 'Request information only')}
              {flag('adv_dhcp6_id_assoc_statement_address_enable', 'Non-temporary address allocation')}
              {flag('adv_dhcp6_id_assoc_statement_prefix_enable', 'Prefix delegation statement')}
              {DHCP6_ADVANCED.map(([key, label]) => text(key, label))}
              {text(SECRET, 'Key secret', extra?.has_secret[SECRET] ? 'Leave empty to keep the stored secret' : undefined, 'password')}
            </>
          )}
          {flag('adv_dhcp6_config_file_override', 'Use my own DHCPv6 configuration file')}
          {Boolean(values.adv_dhcp6_config_file_override) && text('adv_dhcp6_config_file_override_path', 'Configuration file path')}
        </>
      ))}

      {type6 === 'static' && flag('ipv6usev4iface', 'Use IPv4 connectivity as parent interface')}
      {type6 === 'slaac' && flag('slaacusev4iface', 'Use IPv4 connectivity as parent interface')}
      {type6 === 'track6' && text('track6-prefix-id', 'IPv6 Prefix ID (hexadecimal)')}
    </>
  );
}
