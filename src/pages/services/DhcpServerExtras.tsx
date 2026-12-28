import { MenuItem, TextField } from '@mui/material';
import { ListSection } from '@/components/shared/ListSection';
import {
  DHCP_OPTION_TYPES,
  deleteDhcpAddressPool,
  deleteDhcpCustomOption,
  fetchDhcpAddressPools,
  fetchDhcpCustomOptions,
  saveDhcpAddressPool,
  saveDhcpCustomOption,
  servicesQueryKeys,
  type DhcpAddressPool,
  type DhcpAddressPoolInput,
  type DhcpCustomOption,
  type DhcpCustomOptionInput,
} from '@/api/modules/services';
import { AccessFields, ClientOptions, LeaseTimes, Row } from './dhcpFields';
import { dhcpFields } from './dhcpFieldSet';

export function DhcpServerExtras({ iface, onChanged }: { iface: string; onChanged: () => void }) {
  return (
    <>
      <ListSection<DhcpAddressPool, DhcpAddressPoolInput>
        title="Additional Pools"
        noun="Pool"
        queryKey={servicesQueryKeys.dhcpAddressPools}
        fetch={fetchDhcpAddressPools}
        where={(pool) => pool.interface === iface}
        emptyMessage="No additional pools on this interface."
        save={(value, current) => saveDhcpAddressPool(iface, value, current)}
        remove={deleteDhcpAddressPool}
        blank={{ range_from: '', range_to: '' }}
        columns={[
          ['Range', (p) => `${p.range_from} to ${p.range_to}`],
          ['Gateway', (p) => p.gateway || '-'],
          ['DNS Servers', (p) => p.dns_servers?.join(', ') || '-'],
        ]}
        form={(value, onChange) => (
          <>
            <Row>
              {dhcpFields(value, onChange).text('range_from', 'Pool Range From', { required: true })}
              {dhcpFields(value, onChange).text('range_to', 'Pool Range To', { required: true })}
            </Row>
            <ClientOptions value={value} onChange={onChange} />
            <LeaseTimes value={value} onChange={onChange} inherits />
            <AccessFields value={value} onChange={onChange} />
          </>
        )}
        onChanged={onChanged}
      />
      <ListSection<DhcpCustomOption, DhcpCustomOptionInput>
        title="Custom Options"
        noun="Option"
        queryKey={servicesQueryKeys.dhcpCustomOptions}
        fetch={fetchDhcpCustomOptions}
        where={(option) => option.interface === iface}
        emptyMessage="No custom options on this interface."
        save={({ number, type, value }, current) => saveDhcpCustomOption(iface, { number, type, value }, current)}
        remove={deleteDhcpCustomOption}
        blank={{ number: 66, type: 'text', value: '' }}
        columns={[
          ['Number', (o) => o.number],
          ['Type', (o) => o.type],
          ['Value', (o) => o.value],
        ]}
        form={(value, onChange) => (
          <Row>
            <TextField
              label="Number"
              type="number"
              required
              value={value.number || ''}
              onChange={(e) => onChange('number', Number(e.target.value))}
              slotProps={{ htmlInput: { min: 1, max: 254 } }}
              sx={{ width: 120 }}
            />
            <TextField
              select
              label="Type"
              value={value.type}
              onChange={(e) => onChange('type', e.target.value)}
              sx={{ minWidth: 220 }}
            >
              {DHCP_OPTION_TYPES.map((type) => (
                <MenuItem key={type} value={type}>
                  {type}
                </MenuItem>
              ))}
            </TextField>
            {dhcpFields(value, onChange).text('value', 'Value', { required: true })}
          </Row>
        )}
        onChanged={onChanged}
      />
    </>
  );
}
