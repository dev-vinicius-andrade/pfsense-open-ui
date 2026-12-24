import { useEffect } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { parseNumberInput } from '@/utils/numberInput';
import { Box, Button, FormControlLabel, InputAdornment, MenuItem, Switch, TextField } from '@mui/material';
import KeyIcon from '@mui/icons-material/Key';
import type { WireGuardPeer, WireGuardTunnel } from '@/api/modules/vpn';
import { generatePresharedKey, isValidWireGuardKey } from '@/utils/wireguard';

const schema = z.object({
  tunnel_id: z.number().int().min(0, 'Select a tunnel'),
  name: z.string().min(1, 'Name is required').max(64),
  enabled: z.boolean(),
  public_key: z.string().refine(isValidWireGuardKey, 'Must be a 32-byte base64 public key'),
  preshared_key: z.string().refine((v) => !v || isValidWireGuardKey(v), 'Must be a 32-byte base64 key').optional(),
  endpoint_address: z.string().optional(),
  endpoint_port: z.number().int().min(1).max(65535).optional(),
  allowed_ips: z.string().min(1, 'At least one allowed IP is required'),
  keepalive_interval: z.number().int().min(0).max(65535).optional(),
});

export type WireGuardPeerFormData = z.infer<typeof schema>;

interface Props {
  tunnels: WireGuardTunnel[];
  initialData?: WireGuardPeer | null;
  defaultTunnelId?: number;
  onSubmit: (data: WireGuardPeerFormData) => void;
  onCancel: () => void;
  isSubmitting: boolean;
}

export function WireGuardPeerForm({ tunnels, initialData, defaultTunnelId, onSubmit, onCancel, isSubmitting }: Props) {
  const { control, handleSubmit, reset, setValue, formState: { errors } } = useForm<WireGuardPeerFormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      tunnel_id: defaultTunnelId ?? tunnels[0]?.id ?? -1,
      name: '',
      enabled: true,
      public_key: '',
      preshared_key: '',
      endpoint_address: '',
      endpoint_port: undefined,
      allowed_ips: '',
      keepalive_interval: undefined,
    },
  });

  useEffect(() => {
    if (!initialData) return;
    reset({
      tunnel_id: initialData.tunnel_id,
      name: initialData.name,
      enabled: initialData.enabled,
      public_key: initialData.public_key,
      preshared_key: initialData.preshared_key ?? '',
      endpoint_address: initialData.endpoint_address ?? '',
      endpoint_port: initialData.endpoint_port,
      allowed_ips: initialData.allowed_ips.join(', '),
      keepalive_interval: initialData.keepalive_interval,
    });
  }, [initialData, reset]);


  return (
    <Box component="form" onSubmit={handleSubmit(onSubmit)} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <Controller name="enabled" control={control} render={({ field }) => (
        <FormControlLabel control={<Switch checked={field.value} onChange={field.onChange} />} label="Enabled" />
      )} />
      <Controller name="tunnel_id" control={control} render={({ field }) => (
        <TextField {...field} select label="Tunnel" fullWidth error={!!errors.tunnel_id} helperText={errors.tunnel_id?.message}>
          {tunnels.map((t) => <MenuItem key={t.id} value={t.id}>{t.name}</MenuItem>)}
        </TextField>
      )} />
      <Controller name="name" control={control} render={({ field }) => (
        <TextField {...field} label="Name" fullWidth error={!!errors.name} helperText={errors.name?.message} />
      )} />
      <Controller name="public_key" control={control} render={({ field }) => (
        <TextField {...field} label="Public Key" fullWidth error={!!errors.public_key} helperText={errors.public_key?.message}
          slotProps={{ htmlInput: { style: { fontFamily: 'monospace' } } }} />
      )} />
      <Controller name="preshared_key" control={control} render={({ field }) => (
        <TextField {...field} label="Preshared Key (optional)" fullWidth error={!!errors.preshared_key} helperText={errors.preshared_key?.message ?? 'Not shown after saving; leave blank to keep the current one'}
          slotProps={{ input: { endAdornment: (
            <InputAdornment position="end">
              <Button size="small" startIcon={<KeyIcon />} onClick={() => setValue('preshared_key', generatePresharedKey(), { shouldValidate: true })}>Generate</Button>
            </InputAdornment>
          ) } }} />
      )} />
      <Box sx={{ display: 'flex', gap: 2 }}>
        <Controller name="endpoint_address" control={control} render={({ field }) => (
          <TextField {...field} label="Endpoint (optional)" fullWidth helperText="Leave empty for roaming clients" />
        )} />
        <Controller name="endpoint_port" control={control} render={({ field }) => (
          <TextField {...field} value={field.value ?? ''} onChange={(e) => field.onChange(parseNumberInput(e.target.value))} type="number" label="Port" sx={{ width: 140 }} />
        )} />
      </Box>
      <Controller name="allowed_ips" control={control} render={({ field }) => (
        <TextField {...field} label="Allowed IPs" fullWidth error={!!errors.allowed_ips}
          helperText={errors.allowed_ips?.message ?? 'Comma-separated CIDRs the peer may use, e.g. 10.0.0.2/32'} />
      )} />
      <Controller name="keepalive_interval" control={control} render={({ field }) => (
        <TextField {...field} value={field.value ?? ''} onChange={(e) => field.onChange(parseNumberInput(e.target.value))} type="number" label="Persistent Keepalive (seconds)" fullWidth />
      )} />
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, mt: 2 }}>
        <Button onClick={onCancel} disabled={isSubmitting}>Cancel</Button>
        <Button type="submit" variant="contained" disabled={isSubmitting}>{isSubmitting ? 'Saving...' : 'Save Peer'}</Button>
      </Box>
    </Box>
  );
}
