/** Edit dialogs of the three Dynamic DNS tabs. Each is mounted only while open, so its values start fresh. */
import { useState, type ReactNode } from 'react';
import {
  Box, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, TextField,
} from '@mui/material';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import type { CheckIpService, Choice, DynamicDnsState, DynDnsClient, Rfc2136Client } from '@/api/modules/dynamicDns';
import { needsUsername, providerFields, providerHints } from './providerFields';

/** What a dialog is editing: an existing row, a copy of one, or nothing (a new one). */
export interface Editing<Row> {
  row?: Row;
  copy?: boolean;
}

interface DialogProps<Row> {
  editing: Editing<Row>;
  state: DynamicDnsState;
  saving: boolean;
  error: unknown;
  onClose: () => void;
  /** `force` updates the record at the provider even when the address did not change. */
  onSave: (entry: Record<string, unknown>, force: boolean) => void;
}

function useValues<T extends object>(initial: T) {
  const [values, setValues] = useState(initial);
  const bind = <K extends keyof T>(key: K) => ({
    value: values[key],
    onChange: (e: { target: { value: string } }) => setValues((v) => ({ ...v, [key]: e.target.value })),
  });
  const check = <K extends keyof T>(key: K) => ({
    checked: values[key] === true,
    onChange: (e: { target: { checked: boolean } }) => setValues((v) => ({ ...v, [key]: e.target.checked })),
  });
  return { values, bind, check };
}

const Check = ({ label, ...props }: { label: string; checked: boolean; onChange: (e: { target: { checked: boolean } }) => void }) => (
  <FormControlLabel label={label} control={<Checkbox {...props} />} />
);

const options = (choices: Choice[]) => choices.map((c) => <MenuItem key={c.value} value={c.value}>{c.label}</MenuItem>);

interface FrameProps {
  title: string;
  saving: boolean;
  error: unknown;
  canForce: boolean;
  onClose: () => void;
  onSave: (force: boolean) => void;
  children: ReactNode;
}

function Frame({ title, saving, error, canForce, onClose, onSave, children }: FrameProps) {
  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <Box component="form" onSubmit={(e) => { e.preventDefault(); onSave(false); }} sx={{ display: 'contents' }}>
        <DialogTitle>{title}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <MutationErrorAlert error={error} />
          {/* The first label would be cut off by the title without this. */}
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>{children}</Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          {canForce && <Button onClick={() => onSave(true)} disabled={saving}>Save &amp; Force Update</Button>}
          <Button type="submit" variant="contained" disabled={saving}>{saving ? 'Saving...' : 'Save'}</Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}

const heading = (editing: Editing<unknown>, what: string) =>
  `${editing.copy ? 'Copy' : editing.row ? 'Edit' : 'Add'} ${what}`;

export function ClientDialog({ editing, state, saving, error, onClose, onSave }: DialogProps<DynDnsClient>) {
  const { row, copy } = editing;
  const firstInterface = state.interfaces[0]?.value ?? 'wan';
  const { values, bind, check } = useValues({
    enabled: row?.enabled ?? true,
    type: row?.type ?? state.providers[0]?.value ?? '',
    interface: row?.interface ?? firstInterface,
    requestif: row?.requestif || firstInterface,
    check_ip_mode: row?.check_ip_mode ?? 'default',
    // pfSense leaves the hostname of a copy empty.
    host: copy ? '' : row?.host ?? '',
    domainname: row?.domainname ?? '',
    username: row?.username ?? '',
    password: '',
    mx: row?.mx ?? '',
    wildcard: row?.wildcard ?? false,
    proxied: row?.proxied ?? false,
    verboselog: row?.verboselog ?? false,
    curl_ipresolve_v4: row?.curl_ipresolve_v4 ?? false,
    curl_ssl_verifypeer: row?.curl_ssl_verifypeer ?? true,
    curl_proxy: row?.curl_proxy ?? false,
    zoneid: row?.zoneid ?? '',
    updateurl: row?.updateurl ?? '',
    resultmatch: row?.resultmatch ?? '',
    ttl: row?.ttl ?? '',
    maxcacheage: row?.maxcacheage ?? '',
    descr: row?.descr ?? '',
  });

  const fields = providerFields(values.type);
  const hints = providerHints(values.type);
  const custom = values.type.startsWith('custom');
  const stored = !!row?.has_password;

  return (
    <Frame
      title={heading(editing, 'Dynamic DNS Client')}
      saving={saving}
      error={error}
      canForce={!!row && !copy}
      onClose={onClose}
      onSave={(force) => onSave({ ...values, ...(copy ? { copy_of: row!.index } : {}) }, force)}
    >
      <Check label="Enabled" {...check('enabled')} />
      <TextField select label="Service Type" {...bind('type')}>{options(state.providers)}</TextField>
      <TextField select label="Interface to Monitor" {...bind('interface')} helperText="A private address is replaced by the public one">
        {options(state.interfaces)}
      </TextField>
      {fields.has('requestif') && (
        <TextField select label="Interface to Send Update From" {...bind('requestif')}>{options(state.interfaces)}</TextField>
      )}
      <TextField select label="Check IP Mode" {...bind('check_ip_mode')}>
        <MenuItem value="default">Automatic (default)</MenuItem>
        <MenuItem value="always">Always use the Check IP service</MenuItem>
        <MenuItem value="never">Never use the Check IP service</MenuItem>
      </TextField>
      {fields.has('host') && (
        <Box sx={{ display: 'flex', gap: 2 }}>
          <TextField label="Hostname" {...bind('host')} required={values.type !== 'dnsomatic'} helperText={hints.host} fullWidth />
          {fields.has('domainname') && <TextField label="Domain Name" {...bind('domainname')} required fullWidth />}
        </Box>
      )}
      {fields.has('mx') && <TextField label="MX" {...bind('mx')} helperText="Only if a special MX record is needed" />}
      {fields.has('wildcard') && <Check label="Enable wildcard" {...check('wildcard')} />}
      {fields.has('proxied') && <Check label="Enable Cloudflare proxy" {...check('proxied')} />}
      <Check label="Enable verbose logging" {...check('verboselog')} />
      {fields.has('curl_ipresolve_v4') && <Check label="Force IPv4 DNS resolution" {...check('curl_ipresolve_v4')} />}
      {fields.has('curl_ssl_verifypeer') && <Check label="Verify SSL/TLS certificate trust" {...check('curl_ssl_verifypeer')} />}
      {fields.has('username') && (
        <TextField
          label="Username"
          {...bind('username')}
          required={needsUsername(values.type)}
          helperText={hints.username}
          autoComplete="off"
        />
      )}
      <TextField
        label="Password"
        type="password"
        {...bind('password')}
        required={!custom && !stored}
        helperText={stored ? 'Leave empty to keep the stored one' : hints.password}
        autoComplete="new-password"
      />
      {fields.has('zoneid') && <TextField label="Zone ID" {...bind('zoneid')} helperText={hints.zoneid} />}
      {fields.has('updateurl') && <TextField label="Update URL" {...bind('updateurl')} required helperText="%IP% is replaced with the new address" />}
      {fields.has('resultmatch') && (
        <TextField
          label="Result Match"
          {...bind('resultmatch')}
          multiline
          minRows={2}
          helperText="What the provider returns on success; separate alternatives with |. Empty skips the check."
        />
      )}
      {fields.has('ttl') && <TextField label="TTL" {...bind('ttl')} />}
      {fields.has('maxcacheage') && (
        <TextField label="Max Cache Age (days)" type="number" {...bind('maxcacheage')} helperText="Update at least this often" />
      )}
      {state.has_proxy && <Check label="Use the proxy for updates" {...check('curl_proxy')} />}
      <TextField label="Description" {...bind('descr')} />
    </Frame>
  );
}

const ALGORITHMS: Choice[] = [
  { value: 'hmac-md5', label: 'HMAC-MD5 (legacy default)' },
  { value: 'hmac-sha1', label: 'HMAC-SHA1' },
  { value: 'hmac-sha224', label: 'HMAC-SHA224' },
  { value: 'hmac-sha256', label: 'HMAC-SHA256 (current bind9 default)' },
  { value: 'hmac-sha384', label: 'HMAC-SHA384' },
  { value: 'hmac-sha512', label: 'HMAC-SHA512 (most secure)' },
];

export function Rfc2136Dialog({ editing, state, saving, error, onClose, onSave }: DialogProps<Rfc2136Client>) {
  const { row, copy } = editing;
  const { values, bind, check } = useValues({
    enabled: row?.enabled ?? true,
    interface: row?.interface ?? state.interfaces[0]?.value ?? 'wan',
    host: copy ? '' : row?.host ?? '',
    zone: row?.zone ?? '',
    ttl: row?.ttl || '60',
    keyname: row?.keyname ?? '',
    keyalgorithm: row?.keyalgorithm || 'hmac-sha256',
    keydata: '',
    server: row?.server ?? '',
    usetcp: row?.usetcp ?? false,
    usepublicip: row?.usepublicip ?? false,
    updatesource: row?.updatesource ?? '',
    updatesourcefamily: row?.updatesourcefamily ?? '',
    recordtype: row?.recordtype ?? 'both',
    descr: row?.descr ?? '',
  });
  const stored = !!row?.has_key;

  return (
    <Frame
      title={heading(editing, 'RFC 2136 Client')}
      saving={saving}
      error={error}
      canForce={!!row && !copy}
      onClose={onClose}
      onSave={(force) => onSave({ ...values, ...(copy ? { copy_of: row!.index } : {}) }, force)}
    >
      <Check label="Enabled" {...check('enabled')} />
      <TextField select label="Interface" {...bind('interface')} helperText="Its address goes into the DNS record">{options(state.interfaces)}</TextField>
      <TextField label="Hostname" {...bind('host')} required helperText="Fully qualified name of the host to update" />
      <TextField label="Zone" {...bind('zone')} helperText="Optional" />
      <TextField label="TTL (seconds)" type="number" {...bind('ttl')} required />
      <TextField label="Key Name" {...bind('keyname')} required helperText="As set on the DNS server" />
      <TextField select label="Key Algorithm" {...bind('keyalgorithm')}>{options(ALGORITHMS)}</TextField>
      <TextField
        label="Key"
        type="password"
        {...bind('keydata')}
        required={!stored}
        helperText={stored ? 'Leave empty to keep the stored one' : 'Secret TSIG domain key'}
        autoComplete="new-password"
      />
      <TextField label="Server" {...bind('server')} />
      <Check label="Use TCP instead of UDP" {...check('usetcp')} />
      <Check label="Use the public IP if the interface address is private" {...check('usepublicip')} />
      <TextField
        select
        label="Update Source"
        {...bind('updatesource')}
        slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
      >
        {options(state.sources)}
      </TextField>
      <TextField
        select
        label="Update Source Family"
        {...bind('updatesourcefamily')}
        slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
      >
        <MenuItem value="">Default</MenuItem>
        <MenuItem value="inet">IPv4</MenuItem>
        <MenuItem value="inet6">IPv6</MenuItem>
      </TextField>
      <TextField select label="Record Type" {...bind('recordtype')}>
        <MenuItem value="A">A (IPv4)</MenuItem>
        <MenuItem value="AAAA">AAAA (IPv6)</MenuItem>
        <MenuItem value="both">Both</MenuItem>
      </TextField>
      <TextField label="Description" {...bind('descr')} />
    </Frame>
  );
}

export function CheckIpDialog({ editing, state, saving, error, onClose, onSave }: DialogProps<CheckIpService>) {
  const { row } = editing;
  const { values, bind, check } = useValues({
    enabled: row?.enabled ?? true,
    name: row?.name ?? '',
    url: row?.url ?? '',
    username: row?.username ?? '',
    password: '',
    verifysslpeer: row?.verifysslpeer ?? true,
    curl_proxy: row?.curl_proxy ?? false,
    descr: row?.descr ?? '',
  });

  return (
    <Frame
      title={heading(editing, 'Check IP Service')}
      saving={saving}
      error={error}
      canForce={false}
      onClose={onClose}
      onSave={() => onSave(values, false)}
    >
      <Check label="Enabled" {...check('enabled')} />
      <TextField label="Name" {...bind('name')} required helperText="Letters, digits and _" />
      <TextField label="URL" {...bind('url')} required helperText="Must answer: Current IP Address: x.x.x.x" />
      <TextField label="Username" {...bind('username')} autoComplete="off" />
      <TextField
        label="Password"
        type="password"
        {...bind('password')}
        helperText={row?.has_password ? 'Leave empty to keep the stored one; clear the username to remove it' : undefined}
        autoComplete="new-password"
      />
      <Check label="Verify SSL/TLS peer" {...check('verifysslpeer')} />
      {state.has_proxy && <Check label="Use the proxy for this service" {...check('curl_proxy')} />}
      <TextField label="Description" {...bind('descr')} />
    </Frame>
  );
}
