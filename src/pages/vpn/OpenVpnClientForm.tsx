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
  InputLabel,
  MenuItem,
  Select,
  Switch,
  TextField,
} from '@mui/material';
import { CertificateAuthoritySelector } from '@/components/shared/CertificateAuthoritySelector';
import { CertificateSelector } from '@/components/shared/CertificateSelector';
import { SpecForm } from '@/components/shared/SpecForm';
import { SettingsGroups } from './extras/SettingsGroups';
import type { FormValues } from '@/api/modules/openui';
import { OPENVPN_CLIENT_SPECS, cipherSpecs, formFields, readSettings, settingsProblem, writeSettings } from '@/api/modules/vpnFields';
import type { OpenVpnAuthDigest, OpenVpnCipher, OpenVpnClient } from '@/api/modules/vpn';
import {
  AUTH_DIGEST_OPTIONS,
  PROTOCOL_OPTIONS,
  TUNNEL_NETWORK_HINT,
  TUNNEL_NETWORK_PATTERN,
  usesEveryInterface,
  withCurrent,
} from './openVpnOptions';

const isStaticKey = (key: string) =>
  key.includes('-----BEGIN OpenVPN Static key V1-----') && key.includes('-----END OpenVPN Static key V1-----');

const openVpnClientFields = z.object({
  protocol: z.enum(['udp4', 'tcp4', 'udp6', 'tcp6', 'udp', 'tcp']),
  interface: z.string(),
  remote_addr: z.string().trim().min(1, 'Server host or address is required'),
  remote_port: z.number('Enter a number').int().min(1).max(65535),
  description: z.string().max(255).optional(),
  enabled: z.boolean(),
  auth_user: z.string(),
  auth_pass: z.string(),
  cipher: z.custom<OpenVpnCipher>((v) => typeof v === 'string' && v !== ''),
  auth_digest: z.custom<OpenVpnAuthDigest>((v) => typeof v === 'string' && v !== ''),
  tlsauth_enable: z.boolean(),
  tls_key: z.string().trim(),
  tls_type: z.enum(['auth', 'crypt']),
  certref: z.string(),
  caref: z.string().min(1, 'Certificate authority is required'),
  tunnel_network: z.string().regex(TUNNEL_NETWORK_PATTERN, TUNNEL_NETWORK_HINT),
});

const openVpnClientSchema = openVpnClientFields.superRefine((d, ctx) => {
  if (d.interface === '' && !usesEveryInterface(d.protocol)) {
    ctx.addIssue({ code: 'custom', path: ['interface'], message: 'Interface is required' });
  }
  // The API would drop the password without a word.
  if (d.auth_pass && !d.auth_user) {
    ctx.addIssue({ code: 'custom', path: ['auth_user'], message: 'A password needs a username' });
  }
  if (d.tlsauth_enable && d.tls_key && !isStaticKey(d.tls_key)) {
    ctx.addIssue({ code: 'custom', path: ['tls_key'], message: 'Paste the whole OpenVPN static key, with its BEGIN and END lines' });
  }
});

const openVpnClientWithKeySchema = openVpnClientSchema.refine((d) => !d.tlsauth_enable || d.tls_key !== '', {
  path: ['tls_key'],
  message: 'TLS key is required; copy it from the server',
});

export type OpenVpnClientFormData = z.infer<typeof openVpnClientSchema> & {
  /** The other settings, in wire form. */
  extra?: Record<string, unknown>;
};

interface OpenVpnClientFormProps {
  initialData?: OpenVpnClient | null;
  onSubmit: (data: OpenVpnClientFormData) => void;
  onCancel: () => void;
  isSubmitting: boolean;
}

const TLS_TYPE_OPTIONS = [
  { value: 'auth', label: 'Authentication' },
  { value: 'crypt', label: 'Encryption and Authentication' },
];

export function OpenVpnClientForm({
  initialData,
  onSubmit,
  onCancel,
  isSubmitting,
}: OpenVpnClientFormProps) {
  // Stored secrets are not shown, so an edit leaves these fields blank to keep them.
  const hasStoredKey = initialData?.tlsauth_enable ?? false;
  const hasStoredUser = Boolean(initialData?.auth_user);
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<z.infer<typeof openVpnClientSchema>>({
    resolver: zodResolver(hasStoredKey ? openVpnClientSchema : openVpnClientWithKeySchema),
    defaultValues: {
      protocol: 'udp4',
      interface: '',
      remote_addr: '',
      remote_port: 1194,
      description: '',
      enabled: true,
      auth_user: '',
      auth_pass: '',
      cipher: 'AES-256-GCM',
      auth_digest: 'SHA256',
      tlsauth_enable: false,
      tls_key: '',
      tls_type: 'auth',
      certref: '',
      caref: '',
      tunnel_network: '',
    },
  });

  const [ciphers] = useState(() => cipherSpecs(initialData?.data_ciphers ?? []));
  const [extra, setExtra] = useState<FormValues>(() => {
    const all = [...cipherSpecs([]), ...OPENVPN_CLIENT_SPECS];
    return { ...readSettings(all), ...initialData?.settings };
  });
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (initialData) {
      reset({
        protocol: initialData.protocol,
        interface: initialData.interface,
        remote_addr: initialData.remote_addr,
        remote_port: initialData.remote_port,
        description: initialData.description ?? '',
        enabled: initialData.enabled,
        auth_user: initialData.auth_user ?? '',
        auth_pass: '',
        cipher: initialData.cipher,
        auth_digest: initialData.auth_digest,
        tlsauth_enable: initialData.tlsauth_enable,
        tls_key: '',
        tls_type: initialData.tls_type ?? 'auth',
        certref: initialData.certref,
        caref: initialData.caref ?? '',
        tunnel_network: initialData.tunnel_network ?? '',
      });
    }
  }, [initialData, reset]);

  const protocol = useWatch({ control, name: 'protocol' });
  const useTlsKey = useWatch({ control, name: 'tlsauth_enable' });
  const context = { tlsauth_enable: useTlsKey };

  const submit = (data: z.infer<typeof openVpnClientSchema>) => {
    const all = [...ciphers, ...OPENVPN_CLIENT_SPECS];
    const found = settingsProblem(all, extra, context);
    setProblem(found);
    if (found) return;
    const [first] = extra.data_ciphers as string[];
    onSubmit({ ...data, cipher: first as OpenVpnCipher, extra: writeSettings(all, extra, context) });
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
        name="protocol"
        control={control}
        render={({ field }) => (
          <FormControl fullWidth>
            <InputLabel id="openvpn-client-protocol">Protocol</InputLabel>
            <Select {...field} labelId="openvpn-client-protocol" label="Protocol">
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
          <TextField {...field} disabled={usesEveryInterface(protocol)} label="Interface" fullWidth error={!!errors.interface} helperText={errors.interface?.message} placeholder="e.g., wan, lan" />
        )}
      />

      <Controller
        name="remote_addr"
        control={control}
        render={({ field }) => (
          <TextField {...field} label="Server Host or Address" fullWidth error={!!errors.remote_addr} helperText={errors.remote_addr?.message} placeholder="e.g., vpn.example.com" />
        )}
      />

      <Controller
        name="remote_port"
        control={control}
        render={({ field }) => (
          <TextField {...field} value={field.value ?? ''} onChange={(e) => field.onChange(parseNumberInput(e.target.value))} type="number" label="Server Port" fullWidth error={!!errors.remote_port} helperText={errors.remote_port?.message} />
        )}
      />

      <Controller
        name="auth_user"
        control={control}
        render={({ field }) => (
          <TextField {...field} label="Username" autoComplete="off" fullWidth error={!!errors.auth_user} helperText={errors.auth_user?.message ?? 'Only when the server asks for one'} />
        )}
      />

      <Controller
        name="auth_pass"
        control={control}
        render={({ field }) => (
          <TextField {...field} label="Password" type="password" autoComplete="new-password" fullWidth error={!!errors.auth_pass} helperText={errors.auth_pass?.message ?? (hasStoredUser ? 'Leave empty to keep the current password' : undefined)} />
        )}
      />

      <SpecForm
        fields={formFields(ciphers, 'Ciphers', {})}
        values={extra}
        onChange={setExtra}
      />

      <Controller
        name="auth_digest"
        control={control}
        render={({ field }) => (
          <FormControl fullWidth>
            <InputLabel id="openvpn-client-digest">Auth Digest</InputLabel>
            <Select {...field} labelId="openvpn-client-digest" label="Auth Digest">
              {withCurrent(AUTH_DIGEST_OPTIONS, field.value).map((opt) => (
                <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
              ))}
            </Select>
          </FormControl>
        )}
      />

      <FormControlLabel
        control={
          <Controller name="tlsauth_enable" control={control} render={({ field }) => <Switch checked={field.value} onChange={field.onChange} />} />
        }
        label="TLS Authentication"
      />

      {useTlsKey && (
        <>
          <Controller
            name="tls_key"
            control={control}
            render={({ field }) => (
              <TextField
                {...field}
                label="TLS Key"
                autoComplete="off"
                fullWidth
                multiline
                rows={4}
                placeholder="-----BEGIN OpenVPN Static key V1-----"
                error={!!errors.tls_key}
                helperText={errors.tls_key?.message ?? (hasStoredKey ? 'Leave empty to keep the current key' : 'The same key as on the server')}
                slotProps={{ input: { sx: { fontFamily: 'monospace', fontSize: '0.8rem' } } }}
              />
            )}
          />
          <Controller
            name="tls_type"
            control={control}
            render={({ field }) => (
              <FormControl fullWidth>
                <InputLabel id="openvpn-client-tls-type">TLS Key Usage</InputLabel>
                <Select {...field} labelId="openvpn-client-tls-type" label="TLS Key Usage">
                  {TLS_TYPE_OPTIONS.map((opt) => (
                    <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
                  ))}
                </Select>
              </FormControl>
            )}
          />
        </>
      )}

      <Controller
        name="caref"
        control={control}
        render={({ field }) => (
          <CertificateAuthoritySelector
            value={field.value}
            onChange={field.onChange}
            label="Peer Certificate Authority"
            error={!!errors.caref}
            helperText={errors.caref?.message}
          />
        )}
      />

      <Controller
        name="certref"
        control={control}
        render={({ field }) => (
          <CertificateSelector
            value={field.value}
            onChange={field.onChange}
            label="Client Certificate"
            error={!!errors.certref}
            helperText={errors.certref?.message}
          />
        )}
      />

      <Controller
        name="tunnel_network"
        control={control}
        render={({ field }) => (
          <TextField
            {...field}
            label="IPv4 Tunnel Network"
            fullWidth
            placeholder="e.g., 10.8.0.0/24"
            error={!!errors.tunnel_network}
            helperText={errors.tunnel_network?.message}
          />
        )}
      />

      <SettingsGroups specs={OPENVPN_CLIENT_SPECS} values={extra} context={context} onChange={setExtra} />
      {problem && <Alert severity="error">{problem}</Alert>}

      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, mt: 2 }}>
        <Button onClick={onCancel} disabled={isSubmitting}>Cancel</Button>
        <Button type="submit" variant="contained" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : 'Save Client'}
        </Button>
      </Box>
    </Box>
  );
}
