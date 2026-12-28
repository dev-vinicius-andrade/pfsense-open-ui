import type { ReactNode } from 'react';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Chip,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import { dhcpFields, type DhcpValues } from './dhcpFieldSet';

export function Row({ children }: { children: ReactNode }) {
  return <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'flex-start' }}>{children}</Box>;
}

/** A closed group still says how many of its settings are in use. */
export function Group({ title, inUse, gap, children }: { title: string; inUse: number; gap: number; children: ReactNode }) {
  return (
    <Accordion disableGutters variant="outlined">
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Typography sx={{ mr: 1 }}>{title}</Typography>
        {inUse > 0 && <Chip size="small" label={`${inUse} set`} />}
      </AccordionSummary>
      <AccordionDetails sx={{ display: 'flex', flexDirection: 'column', gap }}>{children}</AccordionDetails>
    </Accordion>
  );
}

interface FieldsProps {
  value: object;
  onChange: (field: string, next: unknown) => void;
}

/** What clients are told: the same for a server, a pool and a single device. */
export function ClientOptions({ value, onChange, gatewayHint }: FieldsProps & { gatewayHint?: string }) {
  const f = dhcpFields(value, onChange);
  return (
    <>
      <Row>
        {f.text('gateway', 'Gateway', { placeholder: gatewayHint, helperText: 'Empty: this interface. "none": no gateway.' })}
        {f.list('dns_servers', 'DNS Servers', "Up to 4. Empty: the firewall's defaults.")}
      </Row>
      <Row>
        {f.text('domain_name', 'Domain Name', { helperText: "Empty: the firewall's domain." })}
        {f.list('domainsearchlist', 'Domain Search List', 'Separate with commas.')}
      </Row>
      <Row>
        {f.list('ntpserver', 'NTP Servers', 'Separate with commas.')}
        {f.list('winsserver', 'WINS Servers', 'Up to 2.')}
      </Row>
    </>
  );
}

/** `inherits`: a pool or a single device, whose blank times are filled from the server's when saved. */
export function LeaseTimes({ value, onChange, inherits }: FieldsProps & { inherits?: boolean }) {
  const f = dhcpFields(value, onChange);
  return (
    <>
      <Row>
        {f.seconds('default_lease_time', 'Default Lease Time (seconds)', '7200')}
        {f.seconds('max_lease_time', 'Max Lease Time (seconds)', '86400')}
      </Row>
      {inherits && (
        <Typography variant="caption" color="text.secondary">
          Blank: the server's times as they are now. Changing the server later does not change these.
        </Typography>
      )}
    </>
  );
}

export function AccessFields({ value, onChange }: FieldsProps) {
  const f = dhcpFields(value, onChange);
  return (
    <>
      <Row>
        <TextField
          select
          label="Unknown clients"
          value={(value as DhcpValues).deny_unknown ?? ''}
          onChange={(e) => onChange('deny_unknown', e.target.value)}
          sx={{ flex: 1, minWidth: 240 }}
          slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
        >
          <MenuItem value="">Serve any client</MenuItem>
          <MenuItem value="enabled">Only clients with a static mapping on any interface</MenuItem>
          <MenuItem value="class">Only clients with a static mapping on this interface</MenuItem>
        </TextField>
      </Row>
      <Row>
        {f.list('mac_allow', 'Allowed MAC Addresses', 'Full address or vendor prefix.')}
        {f.list('mac_deny', 'Denied MAC Addresses', 'Full address or vendor prefix.')}
      </Row>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2 }}>
        {f.flag('ignore_bootp', 'Ignore BOOTP')}
        {f.flag('ignoreclientuids', 'Ignore client UIDs')}
      </Box>
    </>
  );
}
