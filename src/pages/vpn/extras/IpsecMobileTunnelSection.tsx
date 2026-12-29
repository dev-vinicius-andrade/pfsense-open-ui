import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, MenuItem, TextField, Tooltip } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import EditIcon from '@mui/icons-material/Edit';
import { readOpenUi, writeOpenUi, type FormValues, type IpsecMobileTunnel } from '@/api/modules/openui';
import type { IpsecEncryption, IpsecHash, IpsecProposal } from '@/api/modules/vpn';
import { PHASE1_SPECS, readSettings, settingsProblem, writeSettings, type Spec } from '@/api/modules/vpnFields';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { QueryBoundary } from '@/components/shared/QueryBoundary';
import { SimpleTable } from '@/components/shared/SimpleTable';
import { SpecForm, type Field } from '@/components/shared/SpecForm';
import { DH_GROUP_OPTIONS, HASH_OPTIONS } from '../ipsecOptions';
import { CipherChoice, ProposalList, RemoveButton } from './ProposalList';
import { DEFAULT_KEYLEN, NEW_PROPOSAL } from './proposals';
import { SettingsGroups } from './SettingsGroups';

const KEY = ['vpn', 'ipsec', 'mobile-tunnel'];

type Phase2 = IpsecMobileTunnel['phase2s'][number];
type Options = [string, string][];

const METHODS: Options = [
  ['eap-mschapv2', 'EAP-MSChapv2'], ['eap-tls', 'EAP-TLS'], ['eap-radius', 'EAP-RADIUS'], ['xauth_cert_server', 'Mutual Certificate + Xauth'],
  ['xauth_psk_server', 'Mutual PSK + Xauth'], ['hybrid_cert_server', 'Hybrid Certificate + Xauth'], ['cert', 'Mutual Certificate'], ['pre_shared_key', 'Mutual PSK'],
];
const NEEDS_CA = ['cert', 'eap-tls', 'xauth_cert_server'];
const usesCert = (method: unknown) => method !== 'pre_shared_key' && method !== 'xauth_psk_server';

/** A mobile tunnel has no remote gateway, so no settings about reaching one. */
const MOBILE_SPECS: Spec[] = PHASE1_SPECS
  .filter((s) => !['startaction', 'ikeport', 'nattport', 'gw_duplicates'].includes(s.key))
  .map((s) => (s.key === 'peerid_type'
    ? { ...s, init: 'any', options: s.options?.filter(([v]) => v !== 'peeraddress' && v !== 'address') }
    : s));

const choices = (list: { value: string; label: string }[]): Options => list.map((o) => [o.value, o.label]);

function Phase1Editor({ data, onDone }: { data: IpsecMobileTunnel; onDone: () => void }) {
  const stored = data.phase1;
  const text = (key: string, fallback: string) => String(stored?.[key] ?? fallback);
  const [main, setMain] = useState<FormValues>(() => ({
    disabled: stored?.disabled === true,
    descr: text('descr', 'Mobile clients'),
    iketype: text('iketype', 'ikev2'),
    mode: text('mode', '') || 'main',
    protocol: text('protocol', 'inet'),
    interface: text('interface', 'wan'),
    authentication_method: text('authentication_method', 'eap-mschapv2'),
    certref: text('certref', ''),
    caref: text('caref', ''),
    pre_shared_key: '',
    lifetime: text('lifetime', '28800'),
  }));
  const [proposals, setProposals] = useState<IpsecProposal[]>(() => {
    const kept = (stored?.proposals ?? []) as Record<string, string>[];
    return kept.length === 0 ? [NEW_PROPOSAL] : kept.map((p) => ({
      encryption_algorithm: p.encryption_algorithm as IpsecEncryption,
      keylen: p.keylen ? Number(p.keylen) : undefined,
      hash_algorithm: p.hash_algorithm as IpsecHash,
      dhgroup: p.dhgroup as IpsecProposal['dhgroup'],
      prf_algorithm: (p.prf_algorithm || p.hash_algorithm) as IpsecHash,
    }));
  });
  const [extra, setExtra] = useState<FormValues>(() => readSettings(MOBILE_SPECS, stored ?? undefined));
  const [problem, setProblem] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: () => writeOpenUi('ipsec/mobile-tunnel', {
      action: 'save_phase1',
      ...main,
      ...writeSettings(MOBILE_SPECS, extra),
      proposals: proposals.map((p) => ({ ...p, keylen: p.keylen ?? '' })),
    }),
    onSuccess: onDone,
  });

  const fields: Field[] = [
    { key: 'disabled', label: 'Disabled', type: 'check' },
    { key: 'descr', label: 'Description' },
    { key: 'iketype', label: 'IKE Version', type: 'select', options: [['ikev2', 'IKEv2'], ['ikev1', 'IKEv1'], ['auto', 'Auto']] },
    { key: 'mode', label: 'Negotiation Mode', type: 'select', options: [['main', 'Main'], ['aggressive', 'Aggressive']], show: (v) => v.iketype !== 'ikev2' },
    { key: 'protocol', label: 'Internet Protocol', type: 'select', options: [['inet', 'IPv4'], ['inet6', 'IPv6'], ['both', 'Both']] },
    { key: 'interface', label: 'Interface', type: 'select', options: choices(data.interfaces) },
    { key: 'authentication_method', label: 'Authentication Method', type: 'select', options: METHODS },
    { key: 'certref', label: 'Server Certificate', type: 'select', options: choices(data.certificates), required: true, show: (v) => usesCert(v.authentication_method) },
    { key: 'caref', label: 'Client Certificate Authority', type: 'select', options: choices(data.authorities), required: true, show: (v) => NEEDS_CA.includes(String(v.authentication_method)) },
    {
      key: 'pre_shared_key', label: 'Pre-Shared Key', type: 'password', show: (v) => v.authentication_method === 'xauth_psk_server',
      help: data.has_psk ? 'Blank: keep the current key' : undefined,
    },
    { key: 'lifetime', label: 'Lifetime (seconds)' },
  ];

  const submit = () => {
    const missing = fields.find((f) => f.required && (!f.show || f.show(main)) && !main[f.key]);
    const found = missing ? `${missing.label} is required` : settingsProblem(MOBILE_SPECS, extra);
    setProblem(found);
    if (!found) save.mutate();
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, maxWidth: 640, mb: 2 }}>
      <SpecForm fields={fields} values={main} onChange={(next) => { save.reset(); setMain(next); }} />
      <ProposalList value={proposals} onChange={setProposals} showPrf={extra.prfselect_enable === true} />
      <SettingsGroups specs={MOBILE_SPECS} values={extra} onChange={setExtra} />
      {problem && <Alert severity="error">{problem}</Alert>}
      <MutationErrorAlert error={save.error} />
      {save.isSuccess && <Alert severity="success">Saved.</Alert>}
      <Button variant="contained" size="small" sx={{ alignSelf: 'flex-start' }} disabled={save.isPending} onClick={submit}>
        {stored ? 'Save phase 1' : 'Create mobile phase 1'}
      </Button>
    </Box>
  );
}

function Phase2Dialog({ phase2, interfaces, onClose, onDone }: {
  phase2: Phase2 | null;
  interfaces: IpsecMobileTunnel['interfaces'];
  onClose: () => void;
  onDone: () => void;
}) {
  const [values, setValues] = useState<FormValues>(() => ({
    disabled: phase2?.disabled ?? false,
    descr: phase2?.descr ?? '',
    mode: phase2?.mode ?? 'tunnel',
    localid_type: phase2?.localid_type || 'network',
    localid_address: phase2?.localid_address ?? '',
    localid_netbits: phase2?.localid_netbits ?? '24',
    protocol: phase2?.protocol ?? 'esp',
    pfsgroup: phase2?.pfsgroup ?? '14',
    lifetime: phase2?.lifetime ?? '3600',
  }));
  const [ciphers, setCiphers] = useState<{ name: IpsecEncryption; keylen?: number }[]>(() =>
    phase2?.ciphers.length
      ? phase2.ciphers.map((c) => ({ name: c.name as IpsecEncryption, keylen: c.keylen ? Number(c.keylen) : undefined }))
      : [{ name: 'aes', keylen: DEFAULT_KEYLEN.aes }],
  );
  const [hashes, setHashes] = useState<string[]>(phase2?.hashes ?? ['hmac_sha256']);
  const save = useMutation({
    mutationFn: () => writeOpenUi('ipsec/mobile-tunnel', {
      action: 'save_phase2',
      uniqid: phase2?.uniqid ?? '',
      ...values,
      ciphers: values.protocol === 'ah' ? [] : ciphers.map((c) => ({ name: c.name, keylen: c.keylen ?? '' })),
      hashes,
    }),
    onSuccess: onDone,
  });

  const routed = (v: FormValues) => v.mode !== 'transport';
  const typed = (v: FormValues) => routed(v) && (v.localid_type === 'network' || v.localid_type === 'address');
  const fields: Field[] = [
    { key: 'disabled', label: 'Disabled', type: 'check' },
    { key: 'descr', label: 'Description' },
    { key: 'mode', label: 'Mode', type: 'select', options: [['tunnel', 'Tunnel IPv4'], ['tunnel6', 'Tunnel IPv6'], ['transport', 'Transport']] },
    {
      key: 'localid_type', label: 'Local Network', type: 'select', show: routed,
      options: [['network', 'Network'], ['address', 'Address'], ...interfaces.filter((i) => /^(wan|lan|opt\d+)$/.test(i.value)).map((i): [string, string] => [i.value, `${i.label} subnet`])],
    },
    { key: 'localid_address', label: 'Local Address', show: typed },
    { key: 'localid_netbits', label: 'Local Prefix Length', show: (v) => typed(v) && v.localid_type === 'network' },
    { key: 'protocol', label: 'Protocol', type: 'select', options: [['esp', 'ESP'], ['ah', 'AH']] },
    { key: 'pfsgroup', label: 'PFS Group', type: 'select', options: [['0', 'Off'], ...DH_GROUP_OPTIONS.map((o): [string, string] => [o.value, o.label])] },
    { key: 'lifetime', label: 'Lifetime (seconds)' },
  ];

  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{phase2 ? 'Edit mobile phase 2' : 'Add mobile phase 2'}</DialogTitle>
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <MutationErrorAlert error={save.error} />
        <SpecForm fields={fields} values={values} onChange={setValues} />
        {values.protocol === 'esp' && ciphers.map((c, i) => (
          <Box key={i} sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
            <CipherChoice
              suffix={i === 0 ? '' : ` ${i + 1}`}
              name={c.name}
              keylen={c.keylen}
              onChange={(name, keylen) => setCiphers(ciphers.map((old, at) => (at === i ? { name, keylen } : old)))}
            />
            {ciphers.length > 1 && <RemoveButton label={`Remove encryption algorithm ${i + 1}`} onClick={() => setCiphers(ciphers.filter((_, at) => at !== i))} />}
          </Box>
        ))}
        {values.protocol === 'esp' && (
          <Button size="small" startIcon={<AddIcon />} sx={{ alignSelf: 'flex-start' }} onClick={() => setCiphers([...ciphers, { name: 'aes256gcm', keylen: 128 }])}>
            Add encryption algorithm
          </Button>
        )}
        <TextField select size="small" label="Hash Algorithms" value={hashes} onChange={(e) => setHashes(e.target.value as unknown as string[])} slotProps={{ select: { multiple: true } }}>
          {HASH_OPTIONS.map((o) => {
            const wire = o.value === 'aesxcbc' ? o.value : `hmac_${o.value}`;
            return <MenuItem key={wire} value={wire}>{o.label}</MenuItem>;
          })}
        </TextField>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={save.isPending || hashes.length === 0} onClick={() => save.mutate()}>Save</Button>
      </DialogActions>
    </Dialog>
  );
}

export function IpsecMobileTunnelSection({ onSaved }: { onSaved: () => void }) {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: KEY, queryFn: () => readOpenUi<IpsecMobileTunnel>('ipsec/mobile-tunnel') });
  const [editing, setEditing] = useState<{ phase2: Phase2 | null } | null>(null);
  const [removing, setRemoving] = useState<{ action: 'delete_phase1' | 'delete_phase2'; uniqid?: string; label: string } | null>(null);
  const done = () => {
    void queryClient.invalidateQueries({ queryKey: KEY });
    setEditing(null);
    setRemoving(null);
    onSaved();
  };
  const remove = useMutation({
    mutationFn: ({ action, uniqid }: NonNullable<typeof removing>) => writeOpenUi('ipsec/mobile-tunnel', { action, uniqid }),
    onSuccess: done,
  });

  return (
    <>
      <MutationErrorAlert error={remove.error} sx={{ mb: 1 }} />
      <QueryBoundary query={query} companion>
        {(data) => (
          <>
            {/* Keyed so a delete or a first save reads the stored values again. */}
            <Phase1Editor key={data.phase1 ? String(data.phase1.ikeid) : 'new'} data={data} onDone={done} />
            {data.phase1 && (
              <>
                <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
                  <Button size="small" variant="contained" startIcon={<AddIcon />} onClick={() => setEditing({ phase2: null })}>Add mobile phase 2</Button>
                  <Button size="small" color="error" onClick={() => setRemoving({ action: 'delete_phase1', label: 'the mobile phase 1 and all of its phase 2 entries' })}>
                    Delete mobile phase 1
                  </Button>
                </Box>
                <SimpleTable
                  empty="No phase 2 for mobile clients."
                  rows={data.phase2s}
                  columns={[
                    ['Description', (p) => p.descr || '-'],
                    ['Local network', (p) => (p.localid_type === 'network' ? `${p.localid_address}/${p.localid_netbits}` : p.localid_address || p.localid_type || '-')],
                    ['Protocol', (p) => p.protocol.toUpperCase()],
                    ['Actions', (p) => (
                      <>
                        <Tooltip title="Edit mobile phase 2"><IconButton size="small" onClick={() => setEditing({ phase2: p })}><EditIcon fontSize="small" /></IconButton></Tooltip>
                        <Tooltip title="Delete mobile phase 2">
                          <IconButton size="small" color="error" onClick={() => setRemoving({ action: 'delete_phase2', uniqid: p.uniqid, label: `the phase 2 ${p.descr || p.uniqid}` })}>
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </>
                    )],
                  ]}
                />
              </>
            )}
            {editing && <Phase2Dialog phase2={editing.phase2} interfaces={data.interfaces} onClose={() => setEditing(null)} onDone={done} />}
          </>
        )}
      </QueryBoundary>
      <ConfirmDialog
        open={removing !== null}
        title="Delete"
        message={`Delete ${removing?.label}?`}
        confirmLabel="Delete"
        destructive
        onConfirm={() => removing && remove.mutate(removing)}
        onCancel={() => setRemoving(null)}
      />
    </>
  );
}
