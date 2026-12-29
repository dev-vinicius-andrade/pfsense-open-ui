import { useState } from 'react';
import { useForm, useWatch, Controller, type Control, type FieldPath } from 'react-hook-form';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, Box, Button, FormControlLabel, MenuItem, Switch, TextField } from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import { fetchInterfaces } from '@/api/modules/interfaces';
import type { IpsecEncryption, IpsecHash, IpsecPhase1, IpsecPhase2 } from '@/api/modules/vpn';
import type { FormValues } from '@/api/modules/openui';
import { phase2Specs, readSettings, settingsProblem, writeSettings } from '@/api/modules/vpnFields';
import { CipherChoice, RemoveButton } from './extras/ProposalList';
import { DEFAULT_KEYLEN } from './extras/proposals';
import { SettingsGroups } from './extras/SettingsGroups';
import { parseNumberInput } from '@/utils/numberInput';
import { DH_GROUP_OPTIONS, HASH_OPTIONS } from './ipsecOptions';

const DH_GROUPS = ['0', '1', '2', '5', '14', '15', '16', '17', '18', '19', '20', '21', '22', '23', '24', '25', '26', '27', '28', '29', '30', '31', '32'] as const;

const fields = z.object({
  ikeid: z.number(),
  description: z.string().max(255),
  enabled: z.boolean(),
  mode: z.enum(['tunnel', 'tunnel_ipv6', 'transport', 'vti']),
  localid_type: z.string().min(1, 'Local type is required'),
  localid_address: z.string().trim(),
  remoteid_type: z.enum(['network', 'address'], 'Choose network or address'),
  remoteid_address: z.string().trim(),
  protocol: z.enum(['esp', 'ah']),
  dhgroup: z.enum(DH_GROUPS),
  lifetime: z.number('Enter a number').int().min(60),
});

type Mode = z.infer<typeof fields>['mode'];

/** What is wrong with an address, or undefined. Tunnel modes take one address family, VTI takes both. */
function addressProblem(mode: Mode, type: string, value: string): string | undefined {
  const isNetwork = type === 'network';
  const v4 = isNetwork ? z.cidrv4() : z.ipv4();
  const v6 = isNetwork ? z.cidrv6() : z.ipv6();
  const what = isNetwork ? 'network with its prefix length' : 'address';
  if (mode === 'tunnel') return v4.safeParse(value).success ? undefined : `Enter an IPv4 ${what}`;
  if (mode === 'tunnel_ipv6') return v6.safeParse(value).success ? undefined : `Enter an IPv6 ${what}`;
  return v4.safeParse(value).success || v6.safeParse(value).success ? undefined : `Enter an IP ${what}`;
}

const isInterface = (type: string) => type !== 'network' && type !== 'address';

const schema = fields.superRefine((d, ctx) => {
  if (d.mode === 'transport') return;
  const issue = (path: string, message: string | undefined) => message && ctx.addIssue({ code: 'custom', path: [path], message });
  if (!isInterface(d.localid_type)) issue('localid_address', addressProblem(d.mode, d.localid_type, d.localid_address));
  else if (d.mode === 'vti') issue('localid_type', 'Routed mode needs a network or an address');
  issue('remoteid_address', addressProblem(d.mode, d.remoteid_type, d.remoteid_address));
});

export type IpsecPhase2FormData = z.infer<typeof schema> & {
  /** The first algorithm of each list, and the whole lists. */
  encryption_algorithm: IpsecEncryption;
  hash_algorithm: IpsecHash;
  ciphers?: { name: IpsecEncryption; keylen?: number }[];
  hashes?: IpsecHash[];
  /** The other settings, in wire form. */
  extra?: Record<string, unknown>;
};

interface IpsecPhase2FormProps {
  phase1s: IpsecPhase1[];
  initialData?: IpsecPhase2 | null;
  onSubmit: (data: IpsecPhase2FormData) => void;
  onCancel: () => void;
  isSubmitting: boolean;
}

interface Option<T = string> {
  value: T;
  label: string;
}

const MODE_OPTIONS: Option[] = [
  { value: 'tunnel', label: 'Tunnel IPv4' },
  { value: 'tunnel_ipv6', label: 'Tunnel IPv6' },
  { value: 'transport', label: 'Transport' },
  { value: 'vti', label: 'Routed (VTI)' },
];

const TYPE_OPTIONS: Option[] = [
  { value: 'network', label: 'Network' },
  { value: 'address', label: 'Address' },
];

const PROTOCOL_OPTIONS: Option[] = [
  { value: 'esp', label: 'ESP' },
  { value: 'ah', label: 'AH' },
];

const PFS_OPTIONS: Option[] = [{ value: '0', label: 'Off' }, ...DH_GROUP_OPTIONS];

interface FieldProps {
  control: Control<z.infer<typeof schema>>;
  name: FieldPath<z.infer<typeof schema>>;
  label: string;
  helperText?: string;
}

function SelectField({ control, name, label, options, helperText }: FieldProps & { options: Option<string | number>[] }) {
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <TextField {...field} select label={label} fullWidth error={!!fieldState.error} helperText={fieldState.error?.message ?? helperText}>
          {options.map((opt) => (
            <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
          ))}
        </TextField>
      )}
    />
  );
}

function AddressField({ type, mode, ...props }: FieldProps & { type: string; mode: Mode }) {
  const address = mode === 'tunnel_ipv6' ? '2001:db8:1::' : '192.0.2.0';
  return (
    <Controller
      name={props.name}
      control={props.control}
      render={({ field, fieldState }) => (
        <TextField
          {...field}
          label={props.label}
          fullWidth
          error={!!fieldState.error}
          helperText={fieldState.error?.message}
          placeholder={`e.g., ${type === 'network' ? `${address}/${mode === 'tunnel_ipv6' ? 64 : 24}` : address}`}
        />
      )}
    />
  );
}

export function IpsecPhase2Form({ phase1s, initialData, onSubmit, onCancel, isSubmitting }: IpsecPhase2FormProps) {
  const { control, handleSubmit } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: {
      ikeid: initialData?.ikeid ?? phase1s[0]?.ikeid,
      description: initialData?.description ?? '',
      enabled: initialData?.enabled ?? true,
      mode: initialData?.mode ?? 'tunnel',
      localid_type: initialData?.localid_type ?? 'network',
      localid_address: initialData?.localid_address ?? '',
      remoteid_type: initialData?.remoteid_type ?? 'network',
      remoteid_address: initialData?.remoteid_address ?? '',
      protocol: initialData?.protocol ?? 'esp',
      dhgroup: initialData?.dhgroup ?? '14',
      lifetime: initialData?.lifetime ?? 3600,
    },
  });
  const { data: interfaces = [] } = useQuery({ queryKey: ['interfaces'], queryFn: fetchInterfaces });

  const mode = useWatch({ control, name: 'mode' });
  const localType = useWatch({ control, name: 'localid_type' });
  const remoteType = useWatch({ control, name: 'remoteid_type' });
  const protocol = useWatch({ control, name: 'protocol' });
  const [ciphers, setCiphers] = useState<{ name: IpsecEncryption; keylen?: number }[]>(() => {
    const kept = (initialData?.encryption_options ?? []).map((o) => ({
      name: String(o.name) as IpsecEncryption,
      keylen: o.keylen == null || o.keylen === '' ? undefined : Number(o.keylen),
    }));
    const first = initialData?.encryption_algorithm ?? 'aes';
    return kept.length > 0 ? kept : [{ name: first, keylen: DEFAULT_KEYLEN[first] }];
  });
  const [hashes, setHashes] = useState<IpsecHash[]>(() => {
    const kept = (initialData?.hash_options ?? []).map((h) => h.replace(/^hmac_/, '') as IpsecHash);
    return kept.length > 0 ? kept : [initialData?.hash_algorithm ?? 'sha256'];
  });
  const [extra, setExtra] = useState<FormValues>(() => ({ ...readSettings(phase2Specs([])), ...initialData?.settings }));
  const [problem, setProblem] = useState<string | null>(null);
  const encrypts = protocol === 'esp';

  const interfaceOptions = interfaces.map((i) => ({ value: i.id, label: `${i.descr || i.id} subnet` }));
  // The chosen interface has to be on the list before the interfaces are loaded, too.
  if (isInterface(localType) && !interfaceOptions.some((o) => o.value === localType)) {
    interfaceOptions.push({ value: localType, label: `${localType} subnet` });
  }

  const specs = phase2Specs(interfaces.map((i) => [i.id, `${i.descr || i.id} subnet`]));

  const submit = (data: z.infer<typeof schema>) => {
    const found = hashes.length === 0 ? 'Choose a hash algorithm' : settingsProblem(specs, extra, { mode: data.mode });
    setProblem(found);
    if (found) return;
    onSubmit({
      ...data,
      encryption_algorithm: ciphers[0].name,
      hash_algorithm: hashes[0],
      ciphers,
      hashes,
      extra: writeSettings(specs, extra, { mode: data.mode }),
    });
  };

  return (
    <Box component="form" onSubmit={handleSubmit(submit)} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <FormControlLabel
        control={
          <Controller name="enabled" control={control} render={({ field }) => <Switch checked={field.value} onChange={field.onChange} />} />
        }
        label="Enabled"
      />

      <Controller
        name="description"
        control={control}
        render={({ field, fieldState }) => (
          <TextField {...field} label="Description" fullWidth error={!!fieldState.error} helperText={fieldState.error?.message} />
        )}
      />

      <SelectField
        control={control}
        name="ikeid"
        label="Phase 1"
        options={phase1s.map((p1) => ({ value: p1.ikeid, label: p1.description || `Phase 1 ${p1.ikeid}` }))}
      />

      <SelectField control={control} name="mode" label="Mode" options={MODE_OPTIONS} />

      {mode !== 'transport' && (
        <>
          <SelectField control={control} name="localid_type" label="Local Type" options={[...TYPE_OPTIONS, ...interfaceOptions]} />
          {!isInterface(localType) && (
            <AddressField control={control} name="localid_address" label={localType === 'network' ? 'Local Network' : 'Local Address'} type={localType} mode={mode} />
          )}
          <SelectField control={control} name="remoteid_type" label="Remote Type" options={TYPE_OPTIONS} />
          <AddressField control={control} name="remoteid_address" label={remoteType === 'address' ? 'Remote Address' : 'Remote Network'} type={remoteType} mode={mode} />
        </>
      )}

      <SelectField control={control} name="protocol" label="Protocol" options={PROTOCOL_OPTIONS} />
      {encrypts && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {ciphers.map((c, i) => (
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
          <Button size="small" startIcon={<AddIcon />} sx={{ alignSelf: 'flex-start' }} onClick={() => setCiphers([...ciphers, { name: 'aes256gcm', keylen: 128 }])}>
            Add encryption algorithm
          </Button>
        </Box>
      )}
      <TextField
        select
        fullWidth
        label="Hash Algorithms"
        value={hashes}
        onChange={(e) => setHashes(e.target.value as unknown as IpsecHash[])}
        slotProps={{ select: { multiple: true } }}
        error={hashes.length === 0}
        helperText={hashes.length === 0 ? 'Choose at least one' : encrypts && ciphers.every((c) => c.name !== 'aes') ? 'Not used by AEAD encryption algorithms' : undefined}
      >
        {HASH_OPTIONS.map((o) => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
      </TextField>
      <SelectField control={control} name="dhgroup" label="PFS Group" options={PFS_OPTIONS} />

      <Controller
        name="lifetime"
        control={control}
        render={({ field, fieldState }) => (
          <TextField
            {...field}
            value={field.value ?? ''}
            onChange={(e) => field.onChange(parseNumberInput(e.target.value))}
            type="number"
            label="Lifetime (seconds)"
            fullWidth
            error={!!fieldState.error}
            helperText={fieldState.error?.message ?? 'Default: 3600'}
          />
        )}
      />

      <SettingsGroups specs={specs} values={extra} context={{ mode }} onChange={setExtra} />
      {problem && <Alert severity="error">{problem}</Alert>}

      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, mt: 2 }}>
        <Button onClick={onCancel} disabled={isSubmitting}>Cancel</Button>
        <Button type="submit" variant="contained" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : 'Save Phase 2'}
        </Button>
      </Box>
    </Box>
  );
}
