import { Checkbox, FormControlLabel, TextField } from '@mui/material';
import { ListSection } from '@/components/shared/ListSection';
import {
  deleteDnsDomainOverride,
  fetchDnsDomainOverrides,
  saveDnsDomainOverride,
  servicesQueryKeys,
  type DnsDomainOverride,
  type DnsDomainOverrideInput,
} from '@/api/modules/services';

/** Domains the resolver asks another DNS server about. */
export function DnsDomainOverrides({ onChanged }: { onChanged: () => void }) {
  return (
    <ListSection<DnsDomainOverride, DnsDomainOverrideInput>
      title="Domain Overrides"
      noun="Domain Override"
      queryKey={servicesQueryKeys.dnsDomainOverrides}
      fetch={fetchDnsDomainOverrides}
      emptyMessage="No domain overrides configured."
      save={saveDnsDomainOverride}
      remove={deleteDnsDomainOverride}
      blank={{ domain: '', ip_address: '', description: '', forward_tls_upstream: false, tls_hostname: '' }}
      columns={[
        ['Domain', (o) => o.domain],
        ['DNS Server', (o) => o.ip_address],
        ['TLS', (o) => (o.forward_tls_upstream ? o.tls_hostname || 'Yes' : '-')],
        ['Description', (o) => o.description || '-'],
      ]}
      form={(value, onChange) => (
        <>
          <TextField
            label="Domain"
            required
            value={value.domain}
            onChange={(e) => onChange('domain', e.target.value)}
            placeholder="corp.example.com"
          />
          <TextField
            label="DNS Server IP"
            required
            value={value.ip_address}
            onChange={(e) => onChange('ip_address', e.target.value)}
            placeholder="10.0.0.53"
            helperText="The server that answers for this domain."
          />
          <FormControlLabel
            control={
              <Checkbox
                checked={value.forward_tls_upstream}
                onChange={(e) => onChange('forward_tls_upstream', e.target.checked)}
              />
            }
            label="Use TLS to that server"
          />
          {value.forward_tls_upstream && (
            <TextField
              label="TLS Hostname"
              value={value.tls_hostname}
              onChange={(e) => onChange('tls_hostname', e.target.value)}
              helperText="The name the server's certificate is checked against."
            />
          )}
          <TextField
            label="Description"
            value={value.description ?? ''}
            onChange={(e) => onChange('description', e.target.value)}
          />
        </>
      )}
      onChanged={onChanged}
    />
  );
}
