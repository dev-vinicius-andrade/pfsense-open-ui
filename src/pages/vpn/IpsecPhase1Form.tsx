import { useEffect, useState } from 'react';
import { useForm, useWatch, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { parseNumberInput } from '@/utils/numberInput';
import {
  Alert,
  Box,
  Button,
  FormControl,
  FormControlLabel,
  FormHelperText,
  InputLabel,
  MenuItem,
  Select,
  Switch,
  TextField,
} from '@mui/material';
import { CertificateAuthoritySelector } from '@/components/shared/CertificateAuthoritySelector';
import { CertificateSelector } from '@/components/shared/CertificateSelector';
import type { IpsecPhase1 } from '@/api/modules/vpn';
import { readProposals, type IpsecProposal } from '@/api/modules/vpn';
import type { FormValues } from '@/api/modules/openui';
import { PHASE1_SPECS, readSettings, settingsProblem, writeSettings } from '@/api/modules/vpnFields';
import { ProposalList } from './extras/ProposalList';
import { NEW_PROPOSAL } from './extras/proposals';
import { SettingsGroups } from './extras/SettingsGroups';

const ipsecPhase1Fields = z.object({
  iketype: z.enum(['auto', 'ikev1', 'ikev2']),
  mode: z.enum(['main', 'aggressive']),
  protocol: z.enum(['inet', 'inet6', 'both']),
  interface: z.string().min(1, 'Interface is required'),
  remotegw: z.string().min(1, 'Remote gateway is required'),
  authentication_method: z.enum(['pre_shared_key', 'rsa_signature']),
  lifetime: z.number('Enter a number').int().min(60),
  pre_shared_key: z.string().optional(),
  certref: z.string().optional(),
  caref: z.string().optional(),
  description: z.string().max(255).optional(),
  enabled: z.boolean(),
});

const ipsecPhase1Schema = ipsecPhase1Fields.superRefine((d, ctx) => {
  if (d.authentication_method !== 'rsa_signature') return;
  if (!d.certref) ctx.addIssue({ code: 'custom', path: ['certref'], message: 'Certificate is required' });
  if (!d.caref) ctx.addIssue({ code: 'custom', path: ['caref'], message: 'Certificate authority is required' });
});

const ipsecPhase1WithKeySchema = ipsecPhase1Schema.refine(
  (d) => d.authentication_method !== 'pre_shared_key' || !!d.pre_shared_key,
  { path: ['pre_shared_key'], message: 'Pre-shared key is required' },
);

export type IpsecPhase1FormData = z.infer<typeof ipsecPhase1Schema> & {
  /** The first proposal, and the whole list. */
  encryption_algorithm: IpsecProposal['encryption_algorithm'];
  hash_algorithm: IpsecProposal['hash_algorithm'];
  dhgroup: IpsecProposal['dhgroup'];
  proposals?: IpsecProposal[];
  /** The other settings, in wire form. */
  extra?: Record<string, unknown>;
};

interface IpsecPhase1FormProps {
  initialData?: IpsecPhase1 | null;
  onSubmit: (data: IpsecPhase1FormData) => void;
  onCancel: () => void;
  isSubmitting: boolean;
}

const IKE_TYPE_OPTIONS = [
  { value: 'auto', label: 'Auto' },
  { value: 'ikev1', label: 'IKEv1' },
  { value: 'ikev2', label: 'IKEv2' },
];

const NEGOTIATION_MODE_OPTIONS = [
  { value: 'main', label: 'Main' },
  { value: 'aggressive', label: 'Aggressive' },
];

const PROTOCOL_OPTIONS = [
  { value: 'inet', label: 'IPv4' },
  { value: 'inet6', label: 'IPv6' },
  { value: 'both', label: 'Both (Dual Stack)' },
];

const AUTH_METHOD_OPTIONS = [
  { value: 'pre_shared_key', label: 'Pre-Shared Key' },
  { value: 'rsa_signature', label: 'Certificate' },
];

export function IpsecPhase1Form({
  initialData,
  onSubmit,
  onCancel,
  isSubmitting,
}: IpsecPhase1FormProps) {
  // The API never returns the key, so an edit leaves the field blank to keep it.
  const hasStoredKey = initialData?.authentication_method === 'pre_shared_key';
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<z.infer<typeof ipsecPhase1Schema>>({
    resolver: zodResolver(hasStoredKey ? ipsecPhase1Schema : ipsecPhase1WithKeySchema),
    defaultValues: {
      iketype: 'auto',
      mode: 'main',
      protocol: 'inet',
      interface: '',
      remotegw: '',
      authentication_method: 'pre_shared_key',
      lifetime: 28800,
      pre_shared_key: '',
      certref: '',
      caref: '',
      description: '',
      enabled: true,
    },
  });

  const [proposals, setProposals] = useState<IpsecProposal[]>(() => {
    const kept = readProposals(initialData?.encryption ?? []);
    return kept.length > 0 ? kept : [NEW_PROPOSAL];
  });
  const [extra, setExtra] = useState<FormValues>(() => ({ ...readSettings(PHASE1_SPECS), ...initialData?.settings }));
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (initialData) {
      reset({
        iketype: initialData.iketype,
        mode: initialData.mode ?? 'main',
        protocol: initialData.protocol,
        interface: initialData.interface,
        remotegw: initialData.remotegw,
        authentication_method: initialData.authentication_method,
        lifetime: initialData.lifetime,
        pre_shared_key: '',
        certref: initialData.certref ?? '',
        caref: initialData.caref ?? '',
        description: initialData.description ?? '',
        enabled: initialData.enabled,
      });
    }
  }, [initialData, reset]);

  const authMethod = useWatch({ control, name: 'authentication_method' });
  const ikeType = useWatch({ control, name: 'iketype' });
  const showPsk = authMethod === 'pre_shared_key';
  const showCert = authMethod === 'rsa_signature';

  const submit = (data: z.infer<typeof ipsecPhase1Schema>) => {
    const found = settingsProblem(PHASE1_SPECS, extra);
    setProblem(found);
    if (found) return;
    const [first] = proposals;
    onSubmit({
      ...data,
      encryption_algorithm: first.encryption_algorithm,
      hash_algorithm: first.hash_algorithm,
      dhgroup: first.dhgroup,
      proposals,
      extra: writeSettings(PHASE1_SPECS, extra),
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
        render={({ field }) => (
          <TextField {...field} label="Description" fullWidth error={!!errors.description} helperText={errors.description?.message} />
        )}
      />

      <Controller
        name="iketype"
        control={control}
        render={({ field }) => (
          <FormControl fullWidth>
            <InputLabel>IKE Version</InputLabel>
            <Select {...field} label="IKE Version">
              {IKE_TYPE_OPTIONS.map((opt) => (
                <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
              ))}
            </Select>
          </FormControl>
        )}
      />

      {ikeType !== 'ikev2' && (
        <Controller
          name="mode"
          control={control}
          render={({ field }) => (
            <FormControl fullWidth>
              <InputLabel>Negotiation Mode</InputLabel>
              <Select {...field} label="Negotiation Mode">
                {NEGOTIATION_MODE_OPTIONS.map((opt) => (
                  <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
                ))}
              </Select>
            </FormControl>
          )}
        />
      )}

      <Controller
        name="protocol"
        control={control}
        render={({ field }) => (
          <FormControl fullWidth>
            <InputLabel>Protocol</InputLabel>
            <Select {...field} label="Protocol">
              {PROTOCOL_OPTIONS.map((opt) => (
                <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
              ))}
            </Select>
          </FormControl>
        )}
      />

      <Controller
        name="interface"
        control={control}
        render={({ field }) => (
          <TextField {...field} label="Interface" fullWidth error={!!errors.interface} helperText={errors.interface?.message} placeholder="e.g., wan" />
        )}
      />

      <Controller
        name="remotegw"
        control={control}
        render={({ field }) => (
          <TextField {...field} label="Remote Gateway" fullWidth error={!!errors.remotegw} helperText={errors.remotegw?.message} placeholder="IP address or FQDN" />
        )}
      />

      <Controller
        name="authentication_method"
        control={control}
        render={({ field }) => (
          <FormControl fullWidth error={!!errors.authentication_method}>
            <InputLabel>Authentication Method</InputLabel>
            <Select {...field} label="Authentication Method">
              {AUTH_METHOD_OPTIONS.map((opt) => (
                <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
              ))}
            </Select>
            {errors.authentication_method && <FormHelperText>{errors.authentication_method.message}</FormHelperText>}
          </FormControl>
        )}
      />

      {showPsk && (
        <Controller
          name="pre_shared_key"
          control={control}
          render={({ field }) => (
            <TextField {...field} label="Pre-Shared Key" type="password" fullWidth error={!!errors.pre_shared_key} helperText={errors.pre_shared_key?.message ?? (hasStoredKey ? 'Leave empty to keep the current key' : undefined)} />
          )}
        />
      )}

      {showCert && (
        <Controller
          name="certref"
          control={control}
          render={({ field }) => (
            <CertificateSelector
              value={field.value ?? ''}
              onChange={field.onChange}
              label="My Certificate"
              error={!!errors.certref}
              helperText={errors.certref?.message}
            />
          )}
        />
      )}

      {showCert && (
        <Controller
          name="caref"
          control={control}
          render={({ field }) => (
            <CertificateAuthoritySelector
              value={field.value ?? ''}
              onChange={field.onChange}
              label="Peer Certificate Authority"
              error={!!errors.caref}
              helperText={errors.caref?.message}
            />
          )}
        />
      )}

      <ProposalList value={proposals} onChange={setProposals} showPrf={extra.prfselect_enable === true} />

      <Controller
        name="lifetime"
        control={control}
        render={({ field }) => (
          <TextField {...field} value={field.value ?? ''} onChange={(e) => field.onChange(parseNumberInput(e.target.value))} type="number" label="Lifetime (seconds)" fullWidth error={!!errors.lifetime} helperText={errors.lifetime?.message ?? 'Default: 28800'} />
        )}
      />

      <SettingsGroups specs={PHASE1_SPECS} values={extra} onChange={setExtra} />
      {problem && <Alert severity="error">{problem}</Alert>}

      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, mt: 2 }}>
        <Button onClick={onCancel} disabled={isSubmitting}>Cancel</Button>
        <Button type="submit" variant="contained" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : 'Save Phase 1'}
        </Button>
      </Box>
    </Box>
  );
}