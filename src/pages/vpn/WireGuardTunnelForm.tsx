import { useEffect, useCallback } from 'react';
import { useForm, useWatch, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { parseNumberInput } from '@/utils/numberInput';
import {
  Box,
  Button,
  FormControlLabel,
  IconButton,
  InputAdornment,
  Tooltip,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import KeyIcon from '@mui/icons-material/Key';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import type { WireGuardTunnel } from '@/api/modules/vpn';
import { derivePublicKey, generatePrivateKey, isValidWireGuardKey } from '@/utils/wireguard';

const wireGuardTunnelSchema = z.object({
  name: z.string().min(1, 'Name is required').max(64),
  enabled: z.boolean(),
  listen_port: z.number('Enter a number').int().min(1).max(65535),
  private_key: z.string().refine((v) => v === '' || isValidWireGuardKey(v), 'Must be a 32-byte base64 key (use Generate)'),
  addresses: z.string().refine(
    (v) => v.split(',').map((x) => x.trim()).filter(Boolean).length > 0 && v.split(',').map((x) => x.trim()).filter(Boolean).every((x) => /^[0-9a-fA-F:.]+\/\d{1,3}$/.test(x)),
    'Comma-separated CIDR addresses, e.g. 10.0.0.1/24',
  ),
  mtu: z.number().int().min(1280).max(9000).optional(),
  description: z.string().max(255).optional(),
});

export type WireGuardTunnelFormData = z.infer<typeof wireGuardTunnelSchema>;

interface WireGuardTunnelFormProps {
  initialData?: WireGuardTunnel | null;
  onSubmit: (data: WireGuardTunnelFormData) => void;
  onCancel: () => void;
  isSubmitting: boolean;
}

export function WireGuardTunnelForm({
  initialData,
  onSubmit,
  onCancel,
  isSubmitting,
}: WireGuardTunnelFormProps) {
  const {
    control,
    handleSubmit,
    reset,
    setValue,
    setError,
    formState: { errors },
  } = useForm<WireGuardTunnelFormData>({
    resolver: zodResolver(wireGuardTunnelSchema),
    defaultValues: {
      name: '',
      enabled: true,
      listen_port: 51820,
      private_key: '',
      addresses: '',
      mtu: 1420,
      description: '',
    },
  });

  useEffect(() => {
    if (initialData) {
      reset({
        name: initialData.name,
        enabled: initialData.enabled,
        listen_port: initialData.listen_port,
        private_key: initialData.private_key,
        addresses: initialData.addresses.join(', '),
        mtu: initialData.mtu,
        description: initialData.description ?? '',
      });
    }
  }, [initialData, reset]);

  const privateKey = useWatch({ control, name: 'private_key' });
  const publicKey = derivePublicKey(privateKey) || initialData?.public_key || '';

  const handleGenerateKey = useCallback(() => {
    const key = generatePrivateKey();
    setValue('private_key', key, { shouldValidate: true });
  }, [setValue]);

  return (
    <Box component="form" onSubmit={handleSubmit((data) => {
      if (!initialData && !data.private_key) {
        setError('private_key', { message: 'Private key is required (use Generate)' });
        return;
      }
      // Left out, an edit would keep the old MTU; blank means the default the field shows.
      onSubmit({ ...data, mtu: data.mtu ?? 1420 });
    })} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <FormControlLabel
        control={
          <Controller name="enabled" control={control} render={({ field }) => <Switch checked={field.value} onChange={field.onChange} />} />
        }
        label="Enabled"
      />

      <Controller
        name="name"
        control={control}
        render={({ field }) => (
          <TextField {...field} label="Tunnel Name" fullWidth error={!!errors.name} helperText={errors.name?.message} />
        )}
      />

      <Controller
        name="description"
        control={control}
        render={({ field }) => (
          <TextField {...field} label="Description" fullWidth error={!!errors.description} helperText={errors.description?.message} />
        )}
      />

      <Controller
        name="listen_port"
        control={control}
        render={({ field }) => (
          <TextField {...field} value={field.value ?? ''} onChange={(e) => field.onChange(parseNumberInput(e.target.value))} type="number" label="Listen Port" fullWidth error={!!errors.listen_port} helperText={errors.listen_port?.message} />
        )}
      />

      <Controller
        name="private_key"
        control={control}
        render={({ field }) => (
          <TextField
            {...field}
            label="Private Key"
            fullWidth
            error={!!errors.private_key}
            helperText={errors.private_key?.message ?? (initialData ? 'Stored on the firewall and not shown; leave blank to keep it' : undefined)}
            type="password"
            autoComplete="off"
            slotProps={{
              input: {
                endAdornment: (
                  <InputAdornment position="end">
                    <Button size="small" startIcon={<KeyIcon />} onClick={handleGenerateKey}>
                      Generate
                    </Button>
                  </InputAdornment>
                ),
              },
            }}
          />
        )}
      />

      {publicKey && (
        <Box>
          <Typography variant="caption" color="text.secondary">
            Public Key (share this with peers)
          </Typography>
          <TextField
            value={publicKey}
            fullWidth
            size="small"
            slotProps={{
              input: {
                readOnly: true,
                endAdornment: (
                  <InputAdornment position="end">
                    <Tooltip title="Copy">
                      <IconButton size="small" onClick={() => void navigator.clipboard?.writeText(publicKey)}>
                        <ContentCopyIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </InputAdornment>
                ),
              },
            }}
            sx={{ '& .MuiInputBase-input': { fontFamily: 'monospace', fontSize: '0.8rem' } }}
          />
        </Box>
      )}

      <Controller
        name="addresses"
        control={control}
        render={({ field }) => (
          <TextField
            {...field}
            label="Addresses"
            fullWidth
            error={!!errors.addresses}
            helperText={errors.addresses?.message ?? 'Comma-separated CIDR addresses (e.g., 10.0.0.1/24)'}
            placeholder="10.0.0.1/24, fd00::1/64"
          />
        )}
      />

      <Controller
        name="mtu"
        control={control}
        render={({ field }) => (
          <TextField {...field} value={field.value ?? ''} onChange={(e) => field.onChange(parseNumberInput(e.target.value))} type="number" label="MTU" fullWidth error={!!errors.mtu} helperText={errors.mtu?.message ?? 'Default: 1420'} />
        )}
      />

      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, mt: 2 }}>
        <Button onClick={onCancel} disabled={isSubmitting}>Cancel</Button>
        <Button type="submit" variant="contained" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : 'Save Tunnel'}
        </Button>
      </Box>
    </Box>
  );
}