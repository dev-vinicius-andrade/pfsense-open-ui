import { useQuery } from '@tanstack/react-query';
import { Box, Checkbox, FormControlLabel, MenuItem, TextField } from '@mui/material';
import { fetchInterfaces } from '@/api/modules/interfaces';
import { fetchCertificates, systemQueryKeys } from '@/api/modules/system';
import type { DnsResolverSettings } from '@/api/modules/services';

const ZONE_TYPES = [
  'deny', 'refuse', 'static', 'transparent', 'typetransparent', 'redirect', 'inform', 'inform_deny', 'nodefault',
];

const FLAGS: [keyof DnsResolverSettings, string][] = [
  ['enable_dnssec', 'DNSSEC'],
  ['forwarding', 'Forwarding Mode'],
  ['regdhcp', 'Register DHCP Leases'],
  ['regdhcpstatic', 'Register DHCP Static Mappings'],
  ['regovpnclients', 'Register OpenVPN Clients'],
  ['strict_interface_binding', 'Strict Outgoing Interface Binding'],
  ['enablessl', 'Respond to DNS over SSL/TLS'],
];

interface Props {
  settings: Partial<DnsResolverSettings>;
  onChange: (field: keyof DnsResolverSettings, value: unknown) => void;
}

/** The resolver settings beyond enable and port. */
export function DnsResolverOptions({ settings, onChange }: Props) {
  const interfacesQuery = useQuery({ queryKey: ['services', 'dnsResolverInterfaces'], queryFn: fetchInterfaces });
  const certificatesQuery = useQuery({
    queryKey: systemQueryKeys.certificates,
    queryFn: fetchCertificates,
    enabled: Boolean(settings.enablessl),
  });

  const interfaces: [string, string][] = [['all', 'All']];
  for (const i of interfacesQuery.data ?? []) interfaces.push([i.id, i.descr || i.id]);
  for (const id of ['wan', 'lan']) {
    const found = interfacesQuery.data?.find((i) => i.id === id);
    if (found) interfaces.push([`_lloc${id}`, `${found.descr || id} IPv6 Link-Local`]);
  }
  interfaces.push(['lo0', 'Localhost']);

  const interfaceSelect = (field: 'network_interfaces' | 'outgoing_network_interfaces', label: string) => {
    const selected = settings[field]?.length ? settings[field] : ['all'];
    // A stored value this list does not know stays selected, so saving does not drop it.
    const known = new Set(interfaces.map(([value]) => value));
    const options = [...interfaces, ...selected.filter((v) => !known.has(v)).map((v): [string, string] => [v, v])];
    return (
      <TextField
        select
        label={label}
        value={selected}
        slotProps={{ select: { multiple: true } }}
        onChange={(e) => {
          const value = e.target.value as unknown as string[];
          onChange(field, value.length ? value : ['all']);
        }}
        sx={{ minWidth: 260, flex: 1 }}
      >
        {options.map(([value, name]) => <MenuItem key={value} value={value}>{name}</MenuItem>)}
      </TextField>
    );
  };

  const certificates = (certificatesQuery.data?.data ?? []).filter((c) => c.type === 'server' || c.refid === settings.sslcertref);

  return (
    <>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
        {interfaceSelect('network_interfaces', 'Network Interfaces')}
        {interfaceSelect('outgoing_network_interfaces', 'Outgoing Network Interfaces')}
      </Box>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
        {FLAGS.map(([field, label]) => (
          <FormControlLabel
            key={field}
            label={label}
            control={<Checkbox checked={Boolean(settings[field])} onChange={(e) => onChange(field, e.target.checked)} />}
          />
        ))}
      </Box>
      {settings.enablessl && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
          <TextField
            select
            label="SSL/TLS Certificate"
            value={certificates.some((c) => c.refid === settings.sslcertref) ? settings.sslcertref : ''}
            onChange={(e) => onChange('sslcertref', e.target.value)}
            helperText="A server certificate"
            sx={{ minWidth: 260 }}
          >
            {certificates.map((c) => <MenuItem key={c.refid} value={c.refid}>{c.descr}</MenuItem>)}
          </TextField>
          <TextField
            label="SSL/TLS Listen Port"
            type="number"
            value={settings.tlsport ?? ''}
            placeholder="853"
            onChange={(e) => onChange('tlsport', e.target.value)}
            sx={{ maxWidth: 200 }}
          />
        </Box>
      )}
      <TextField
        select
        label="System Domain Local Zone Type"
        value={settings.system_domain_local_zone_type ?? 'transparent'}
        onChange={(e) => onChange('system_domain_local_zone_type', e.target.value)}
        sx={{ maxWidth: 320 }}
      >
        {ZONE_TYPES.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
      </TextField>
    </>
  );
}
