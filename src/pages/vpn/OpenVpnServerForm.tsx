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
import { SpecForm } from '@/components/shared/SpecForm';
import { SettingsGroups } from './extras/SettingsGroups';
import type { FormValues } from '@/api/modules/openui';
import { OPENVPN_SERVER_SPECS, cipherSpecs, formFields, readSettings, settingsProblem, writeSettings } from '@/api/modules/vpnFields';
import type { OpenVpnAuthDigest, OpenVpnCipher, OpenVpnServer } from '@/api/modules/vpn';
import {
  AUTH_DIGEST_OPTIONS,
  PROTOCOL_OPTIONS,
  TUNNEL_NETWORK_HINT,
  TUNNEL_NETWORK_PATTERN,
  usesEveryInterface,
  withCurrent,
} from './openVpnOptions';

const openVpnServerSchema = z.object({
  mode: z.enum(['server_tls', 'server_tls_user', 'server_user', 'p2p_tls']),
  protocol: z.enum(['udp4', 'tcp4', 'udp6', 'tcp6', 'udp', 'tcp']),
  interface: z.string(),
  local_port: z.number('Enter a number').int().min(1).max(65535),
  description: z.string().max(255).optional(),
  enabled: z.boolean(),
  cipher: z.custom<OpenVpnCipher>((v) => typeof v === 'string' && v !== ''),
  auth_digest: z.custom<OpenVpnAuthDigest>((v) => typeof v === 'string' && v !== ''),
  tlsauth_enable: z.boolean(),
  certref: z.string().min(1, 'Certificate is required'),
  caref: z.string().min(1, 'Certificate authority is required'),
  maxclients: z.number().int().min(1).nullable().optional(),
  topology: z.enum(['subnet', 'net30']).optional(),
  server: z
    .string()
    .regex(TUNNEL_NETWORK_PATTERN, TUNNEL_NETWORK_HINT)
    .optional(),
}).refine((d) => d.interface !== '' || usesEveryInterface(d.protocol), {
  path: ['interface'],
  message: 'Interface is required',
});

export type OpenVpnServerFormData = z.infer<typeof openVpnServerSchema> & {
  /** The other settings, in wire form. */
  extra?: Record<string, unknown>;
};

interface OpenVpnServerFormProps {
  initialData?: OpenVpnServer | null;
  onSubmit: (data: OpenVpnServerFormData) => void;
  onCancel: () => void;
  isSubmitting: boolean;
}

const MODE_OPTIONS = [
  { value: 'server_tls', label: 'Remote Access (SSL/TLS)' },
  { value: 'server_tls_user', label: 'Remote Access (SSL/TLS + User Auth)' },
  { value: 'server_user', label: 'Remote Access (User Auth)' },
  { value: 'p2p_tls', label: 'Peer to Peer (SSL/TLS)' },
];

export function OpenVpnServerForm({
  initialData,
  onSubmit,
  onCancel,
  isSubmitting,
}: OpenVpnServerFormProps) {
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<z.infer<typeof openVpnServerSchema>>({
    resolver: zodResolver(openVpnServerSchema),
    defaultValues: {
      mode: 'server_tls',
      protocol: 'udp4',
      interface: '',
      local_port: 1194,
      description: '',
      enabled: true,
      cipher: 'AES-256-GCM',
      auth_digest: 'SHA256',
      tlsauth_enable: false,
      certref: '',
      caref: '',
      maxclients: 10,
      topology: 'subnet',
      server: '',
    },
  });

  const [ciphers] = useState(() => cipherSpecs(initialData?.data_ciphers ?? []));
  const [extra, setExtra] = useState<FormValues>(() => {
    const all = [...cipherSpecs([]), ...OPENVPN_SERVER_SPECS];
    return { ...readSettings(all), ...initialData?.settings };
  });
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    if (initialData) {
      reset({
        mode: initialData.mode,
        protocol: initialData.protocol,
        interface: initialData.interface,
        local_port: initialData.local_port,
        description: initialData.description ?? '',
        enabled: initialData.enabled,
        cipher: initialData.cipher,
        auth_digest: initialData.auth_digest,
        tlsauth_enable: initialData.tlsauth_enable,
        certref: initialData.certref,
        caref: initialData.caref ?? '',
        maxclients: initialData.maxclients,
        topology: initialData.topology,
        server: initialData.server ?? '',
      });
    }
  }, [initialData, reset]);

  const protocol = useWatch({ control, name: 'protocol' });
  const mode = useWatch({ control, name: 'mode' });
  const tlsauth_enable = useWatch({ control, name: 'tlsauth_enable' });
  const context = { mode, tlsauth_enable };

  const submit = (data: z.infer<typeof openVpnServerSchema>) => {
    const all = [...ciphers, ...OPENVPN_SERVER_SPECS];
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
        name="mode"
        control={control}
        render={({ field }) => (
          <FormControl fullWidth error={!!errors.mode}>
            <InputLabel>Server Mode</InputLabel>
            <Select {...field} label="Server Mode">
              {MODE_OPTIONS.map((opt) => (
                <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
              ))}
            </Select>
            {errors.mode && <FormHelperText>{errors.mode.message}</FormHelperText>}
          </FormControl>
        )}
      />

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
          <TextField {...field} disabled={usesEveryInterface(protocol)} label="Interface" fullWidth error={!!errors.interface} helperText={errors.interface?.message} placeholder="e.g., wan, lan" />
        )}
      />

      <Controller
        name="local_port"
        control={control}
        render={({ field }) => (
          <TextField {...field} value={field.value ?? ''} onChange={(e) => field.onChange(parseNumberInput(e.target.value))} type="number" label="Local Port" fullWidth error={!!errors.local_port} helperText={errors.local_port?.message} />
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
            <InputLabel>Auth Digest</InputLabel>
            <Select {...field} label="Auth Digest">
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
            label="Server Certificate"
            error={!!errors.certref}
            helperText={errors.certref?.message}
          />
        )}
      />

      <Controller
        name="server"
        control={control}
        render={({ field }) => (
          <TextField
            {...field}
            label="IPv4 Tunnel Network"
            fullWidth
            placeholder="e.g., 10.8.0.0/24"
            error={!!errors.server}
            helperText={errors.server?.message}
          />
        )}
      />

      <Controller
        name="maxclients"
        control={control}
        render={({ field }) => (
          <TextField
            {...field}
            value={field.value ?? ''}
            onChange={(e) => field.onChange(e.target.value === '' ? null : Number(e.target.value))}
            type="number"
            label="Max Clients"
            fullWidth
            error={!!errors.maxclients}
            helperText={errors.maxclients?.message}
          />
        )}
      />

      <SettingsGroups specs={OPENVPN_SERVER_SPECS} values={extra} context={context} onChange={setExtra} />
      {problem && <Alert severity="error">{problem}</Alert>}

      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, mt: 2 }}>
        <Button onClick={onCancel} disabled={isSubmitting}>Cancel</Button>
        <Button type="submit" variant="contained" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : 'Save Server'}
        </Button>
      </Box>
    </Box>
  );
}