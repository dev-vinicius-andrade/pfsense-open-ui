import { useEffect } from 'react';
import { useForm, useWatch, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  Select,
  Switch,
  TextField,
  Alert,
} from '@mui/material';
import { InterfaceSelector } from '@/components/shared/InterfaceSelector';
import {
  NAT_PROTOCOLS,
  createOutboundNatMapping,
  updateOutboundNatMapping,
  type OutboundNatMapping,
} from '@/api/modules/nat';
import { portRangeSchema, portSchema } from './portSchema';
import { isBuiltinAddress, splitInvert, withInvert } from '@/utils/filterAddress';
import { AddressField, ToggleField } from './NatAddressFields';
import { useAddressOptions } from './useAddressOptions';

const POOL_OPTIONS = [
  { value: 'round-robin', label: 'Round robin' },
  { value: 'round-robin sticky-address', label: 'Round robin with sticky address' },
  { value: 'random', label: 'Random' },
  { value: 'random sticky-address', label: 'Random with sticky address' },
  { value: 'source-hash', label: 'Source hash' },
  { value: 'bitmask', label: 'Bitmask' },
];

/** Only an IP address or alias can stand for several addresses; an interface address cannot. */
const isPoolTarget = (target: string) => target.trim() !== '' && !isBuiltinAddress(target.trim());
const isIpTarget = (target: string) => /^(\d{1,3}(\.\d{1,3}){3}|[0-9a-f]*:[0-9a-f:]+)$/i.test(target.trim());

const outboundNatSchema = z.object({
  disabled: z.boolean(),
  nonat: z.boolean(),
  interface: z.string().min(1, 'Interface is required'),
  protocol: z.enum(NAT_PROTOCOLS),
  source: z.string(),
  sourceport: portSchema,
  destination: z.string(),
  destport: portSchema,
  target: z.string(),
  targetport: portRangeSchema,
  descr: z.string(),
  staticnatport: z.boolean(),
  nosync: z.boolean(),
  destinationInvert: z.boolean(),
  poolopts: z.string(),
  sourceHashKey: z.string().regex(/^(0x[0-9a-fA-F]{32})?$/, '0x followed by 32 hex characters, or empty'),
  targetSubnet: z.string().regex(/^(\d{1,3})?$/, 'A prefix length, e.g. 29'),
}).superRefine((data, ctx) => {
  const bits = Number(data.targetSubnet);
  const max = data.target.includes(':') ? 128 : 32;
  if (data.targetSubnet && isIpTarget(data.target) && (bits < 1 || bits > max)) {
    ctx.addIssue({ code: 'custom', path: ['targetSubnet'], message: `Between 1 and ${max}` });
  }
});

type OutboundNatFormData = z.infer<typeof outboundNatSchema>;

function formValues(mapping: OutboundNatMapping | null): OutboundNatFormData {
  const destination = splitInvert(mapping?.destination ?? '');
  return {
    disabled: mapping?.disabled ?? false,
    nonat: mapping?.nonat ?? false,
    interface: mapping?.interface ?? 'wan',
    protocol: mapping?.protocol ?? 'any',
    source: mapping?.source ?? '',
    sourceport: mapping?.sourceport ?? '',
    destination: destination.value,
    destinationInvert: destination.invert,
    destport: mapping?.destport ?? '',
    target: mapping?.target ?? '',
    targetport: mapping?.targetport ?? '',
    staticnatport: mapping?.staticnatport ?? false,
    nosync: mapping?.nosync ?? false,
    poolopts: mapping?.poolopts ?? '',
    sourceHashKey: mapping?.sourceHashKey ?? '',
    targetSubnet: mapping?.targetSubnet ? String(mapping.targetSubnet) : '',
    descr: mapping?.descr ?? '',
  };
}

interface OutboundNatFormDialogProps {
  open: boolean;
  onClose: () => void;
  initialValues: OutboundNatMapping | null;
  queryKeyToInvalidate: string[];
  onSaved: () => void;
}


export function OutboundNatFormDialog({
  open,
  onClose,
  initialValues,
  queryKeyToInvalidate,
  onSaved,
}: OutboundNatFormDialogProps) {
  const queryClient = useQueryClient();
  const isEdit = initialValues !== null;

  const form = useForm<OutboundNatFormData>({
    resolver: zodResolver(outboundNatSchema),
    defaultValues: formValues(null),
  });

  useEffect(() => {
    if (open) form.reset(formValues(initialValues));
  }, [open, initialValues, form]);

  const target = useWatch({ control: form.control, name: 'target' });
  const staticPort = useWatch({ control: form.control, name: 'staticnatport' });
  const poolopts = useWatch({ control: form.control, name: 'poolopts' });
  const sourceOptions = useAddressOptions({ self: true, subnets: true });
  const destinationOptions = useAddressOptions({ subnets: true });
  const targetOptions = useAddressOptions({ addresses: true, virtualIps: open });

  const nonat = useWatch({ control: form.control, name: 'nonat' });

  const createMutation = useMutation({
    mutationFn: (data: Partial<OutboundNatMapping>) => createOutboundNatMapping(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeyToInvalidate });
      onSaved();
      onClose();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ mapping, data }: { mapping: OutboundNatMapping; data: Partial<OutboundNatMapping> }) =>
      updateOutboundNatMapping(mapping, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeyToInvalidate });
      onSaved();
      onClose();
    },
  });

  const isSubmitting = createMutation.isPending || updateMutation.isPending;
  const submitError = createMutation.error ?? updateMutation.error;

  const handleSubmit = form.handleSubmit(({ destinationInvert, targetSubnet, ...values }) => {
    const data = {
      ...values,
      destination: withInvert(destinationInvert, values.destination),
      poolopts: isPoolTarget(values.target) ? values.poolopts : '',
      targetSubnet: targetSubnet && isIpTarget(values.target) ? Number(targetSubnet) : undefined,
    };
    if (initialValues) {
      updateMutation.mutate({ mapping: initialValues, data });
    } else {
      createMutation.mutate(data);
    }
  });

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{isEdit ? 'Edit Outbound NAT Mapping' : 'Add Outbound NAT Mapping'}</DialogTitle>
      <DialogContent>
        <Box component="form" sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
          {submitError && (
            <Alert severity="error">
              {submitError instanceof Error ? submitError.message : 'Failed to save'}
            </Alert>
          )}

          <Controller
            name="disabled"
            control={form.control}
            render={({ field }) => (
              <FormControlLabel
                control={<Switch checked={field.value} onChange={field.onChange} />}
                label="Disabled"
              />
            )}
          />

          <Controller
            name="nonat"
            control={form.control}
            render={({ field }) => (
              <FormControlLabel
                control={<Switch checked={field.value} onChange={field.onChange} />}
                label="Do not NAT (no translation)"
              />
            )}
          />

          <Controller
            name="interface"
            control={form.control}
            render={({ field, fieldState }) => (
              <InterfaceSelector
                value={field.value}
                onChange={field.onChange}
                error={!!fieldState.error}
                helperText={fieldState.error?.message}
              />
            )}
          />

          <Controller
            name="protocol"
            control={form.control}
            render={({ field }) => (
              <FormControl fullWidth>
                <InputLabel>Protocol</InputLabel>
                <Select {...field} label="Protocol">
                  {NAT_PROTOCOLS.map((proto) => (
                    <MenuItem key={proto} value={proto}>
                      {proto.toUpperCase()}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            )}
          />

          <Controller
            name="source"
            control={form.control}
            render={({ field, fieldState }) => (
              <AddressField
                label="Source Network"
                placeholder="Leave empty for any"
                options={sourceOptions}
                value={field.value}
                onChange={field.onChange}
                error={!!fieldState.error}
                helperText={fieldState.error?.message || "e.g. 192.168.1.0/24 or alias"}
              />
            )}
          />

          <Controller
            name="sourceport"
            control={form.control}
            render={({ field, fieldState }) => (
              <TextField
                {...field}
                label="Source Port"
                placeholder="e.g. 8080 or 8080:8090"
                fullWidth
                error={!!fieldState.error}
                helperText={fieldState.error?.message || 'Optional'}
              />
            )}
          />

          <Controller
            name="destination"
            control={form.control}
            render={({ field, fieldState }) => (
              <AddressField
                label="Destination Network"
                placeholder="Leave empty for any"
                options={destinationOptions}
                value={field.value}
                onChange={field.onChange}
                error={!!fieldState.error}
                helperText={fieldState.error?.message || "e.g. 0.0.0.0/0 or alias"}
              />
            )}
          />
          <Controller
            name="destinationInvert"
            control={form.control}
            render={({ field }) => <ToggleField label="Invert destination match" value={field.value} onChange={field.onChange} />}
          />

          <Controller
            name="destport"
            control={form.control}
            render={({ field, fieldState }) => (
              <TextField
                {...field}
                label="Destination Port"
                placeholder="e.g. 80 or 8080:8090"
                fullWidth
                error={!!fieldState.error}
                helperText={fieldState.error?.message || 'Optional'}
              />
            )}
          />

          {!nonat && (
            <>
              <Controller
                name="target"
                control={form.control}
                render={({ field, fieldState }) => (
                  <AddressField
                    label="Translation Address"
                    placeholder="Leave empty for the interface address"
                    options={targetOptions}
                    value={field.value}
                    onChange={field.onChange}
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message}
                  />
                )}
              />
              {isIpTarget(target) && (
                <Controller
                  name="targetSubnet"
                  control={form.control}
                  render={({ field, fieldState }) => (
                    <TextField
                      {...field}
                      label="Translation Subnet Bits"
                      fullWidth
                      error={!!fieldState.error}
                      helperText={fieldState.error?.message || 'Empty: the single address'}
                    />
                  )}
                />
              )}
              {isPoolTarget(target) && (
                <Controller
                  name="poolopts"
                  control={form.control}
                  render={({ field }) => (
                    <FormControl fullWidth>
                      <InputLabel shrink>Pool Options</InputLabel>
                      <Select {...field} label="Pool Options" displayEmpty notched>
                        <MenuItem value="">Default</MenuItem>
                        {POOL_OPTIONS.map((o) => (
                          <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  )}
                />
              )}
              {isPoolTarget(target) && poolopts === 'source-hash' && (
                <Controller
                  name="sourceHashKey"
                  control={form.control}
                  render={({ field, fieldState }) => (
                    <TextField
                      {...field}
                      label="Source Hash Key"
                      fullWidth
                      error={!!fieldState.error}
                      helperText={fieldState.error?.message || 'Empty: the firewall makes one up'}
                    />
                  )}
                />
              )}
              <Controller
                name="staticnatport"
                control={form.control}
                render={({ field }) => <ToggleField label="Static port (keep the source port)" value={field.value} onChange={field.onChange} />}
              />

              <Controller
                name="targetport"
                control={form.control}
                render={({ field, fieldState }) => (
                  <TextField
                    {...field}
                    label="Translation Port"
                    placeholder="Leave empty for auto"
                    fullWidth
                    disabled={staticPort}
                    error={!!fieldState.error}
                    helperText={
                      fieldState.error?.message ||
                      (staticPort ? 'Static port: the source port is kept' : 'Optional')
                    }
                  />
                )}
              />
            </>
          )}

          <Controller
            name="nosync"
            control={form.control}
            render={({ field }) => <ToggleField label="Do not sync to other CARP members" value={field.value} onChange={field.onChange} />}
          />
          <Controller
            name="descr"
            control={form.control}
            render={({ field }) => (
              <TextField {...field} label="Description" placeholder="Optional description" fullWidth />
            )}
          />
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button variant="contained" onClick={() => void handleSubmit()} disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : isEdit ? 'Save' : 'Create'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}