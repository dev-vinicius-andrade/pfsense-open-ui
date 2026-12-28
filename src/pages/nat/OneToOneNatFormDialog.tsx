import { useEffect } from 'react';
import { useForm, useWatch, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormHelperText,
  InputLabel,
  MenuItem,
  Select,
  TextField,
  Alert,
} from '@mui/material';
import { InterfaceSelector } from '@/components/shared/InterfaceSelector';
import {
  createOneToOneNatMapping,
  updateOneToOneNatMapping,
  fetchVirtualIps,
  type OneToOneNatMapping,
} from '@/api/modules/nat';
import { splitInvert, withInvert } from '@/utils/filterAddress';
import { AddressField, ToggleField } from './NatAddressFields';
import { useAddressOptions } from './useAddressOptions';

const oneToOneNatSchema = z.object({
  disabled: z.boolean(),
  interface: z.string().min(1, 'Interface is required'),
  external: z.string().min(1, 'External IP is required'),
  source: z.string().min(1, 'Internal IP is required'),
  destination: z.string(),
  descr: z.string(),
  ipprotocol: z.enum(['inet', 'inet6']),
  natreflection: z.enum(['default', 'enable', 'disable']),
  nobinat: z.boolean(),
  sourceInvert: z.boolean(),
  destinationInvert: z.boolean(),
});

type OneToOneNatFormData = z.infer<typeof oneToOneNatSchema>;

function formValues(mapping: OneToOneNatMapping | null): OneToOneNatFormData {
  const source = splitInvert(mapping?.source ?? '');
  const destination = splitInvert(mapping?.destination ?? '');
  return {
    disabled: mapping?.disabled ?? false,
    interface: mapping?.interface ?? 'wan',
    ipprotocol: mapping?.ipprotocol ?? 'inet',
    external: mapping?.external ?? '',
    source: source.value,
    sourceInvert: source.invert,
    destination: destination.value,
    destinationInvert: destination.invert,
    natreflection: mapping?.natreflection ?? 'default',
    nobinat: mapping?.nobinat ?? false,
    descr: mapping?.descr ?? '',
  };
}

interface OneToOneNatFormDialogProps {
  open: boolean;
  onClose: () => void;
  initialValues: OneToOneNatMapping | null;
  queryKeyToInvalidate: string[];
  onSaved: () => void;
}


export function OneToOneNatFormDialog({
  open,
  onClose,
  initialValues,
  queryKeyToInvalidate,
  onSaved,
}: OneToOneNatFormDialogProps) {
  const queryClient = useQueryClient();
  const isEdit = initialValues !== null;

  const { data: virtualIps } = useQuery({
    queryKey: ['virtual-ips'],
    queryFn: fetchVirtualIps,
    enabled: open,
  });

  const form = useForm<OneToOneNatFormData>({
    resolver: zodResolver(oneToOneNatSchema),
    defaultValues: formValues(null),
  });
  const addressOptions = useAddressOptions({ clients: true, subnets: true, addresses: true });
  const externalValue = useWatch({ control: form.control, name: 'external' });

  useEffect(() => {
    if (open) form.reset(formValues(initialValues));
  }, [open, initialValues, form]);

  const createMutation = useMutation({
    mutationFn: (data: Partial<OneToOneNatMapping>) => createOneToOneNatMapping(data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeyToInvalidate });
      onSaved();
      onClose();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ mapping, data }: { mapping: OneToOneNatMapping; data: Partial<OneToOneNatMapping> }) =>
      updateOneToOneNatMapping(mapping, data),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeyToInvalidate });
      onSaved();
      onClose();
    },
  });

  const isSubmitting = createMutation.isPending || updateMutation.isPending;
  const submitError = createMutation.error ?? updateMutation.error;

  const handleSubmit = form.handleSubmit(({ sourceInvert, destinationInvert, ...values }) => {
    const data = {
      ...values,
      source: withInvert(sourceInvert, values.source),
      destination: withInvert(destinationInvert, values.destination),
    };
    if (initialValues) {
      updateMutation.mutate({ mapping: initialValues, data });
    } else {
      createMutation.mutate(data);
    }
  });

  const vipOptions = (virtualIps ?? []).map((vip) => ({
    value: vip.subnet,
    label: `${vip.subnet}/${vip.subnet_bits} (${vip.descr || vip.mode})`,
  }));
  // A typed address replaces the '__custom__' sentinel, so custom mode is any non-empty value that is not a VIP.
  const isCustomExternal =
    externalValue === '__custom__' ||
    (!!externalValue && !vipOptions.some((opt) => opt.value === externalValue));

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{isEdit ? 'Edit 1:1 NAT Mapping' : 'Add 1:1 NAT Mapping'}</DialogTitle>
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
              <FormControl>
                <InputLabel shrink>Disabled</InputLabel>
                <Select
                  {...field}
                  value={field.value ? 'true' : 'false'}
                  onChange={(e) => field.onChange(e.target.value === 'true')}
                  label="Disabled"
                >
                  <MenuItem value="false">No</MenuItem>
                  <MenuItem value="true">Yes</MenuItem>
                </Select>
              </FormControl>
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
            name="ipprotocol"
            control={form.control}
            render={({ field }) => (
              <FormControl fullWidth>
                <InputLabel>Address Family</InputLabel>
                <Select {...field} label="Address Family">
                  <MenuItem value="inet">IPv4</MenuItem>
                  <MenuItem value="inet6">IPv6</MenuItem>
                </Select>
              </FormControl>
            )}
          />

          <Controller
            name="external"
            control={form.control}
            render={({ field, fieldState }) => (
              <FormControl fullWidth error={!!fieldState.error}>
                <InputLabel shrink>External IP</InputLabel>
                <Select
                  {...field}
                  value={isCustomExternal ? '__custom__' : field.value}
                  label="External IP"
                  displayEmpty
                  notched
                >
                  <MenuItem value="">-- Select Virtual IP --</MenuItem>
                  {vipOptions.map((opt) => (
                    <MenuItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </MenuItem>
                  ))}
                  <MenuItem value="__custom__">Custom...</MenuItem>
                </Select>
                {fieldState.error && <FormHelperText>{fieldState.error.message}</FormHelperText>}
              </FormControl>
            )}
          />

          {isCustomExternal && (
            <TextField
              label="Custom External IP"
              value={externalValue === '__custom__' ? '' : externalValue}
              placeholder="e.g. 203.0.113.50"
              fullWidth
              autoFocus
              onChange={(e) => form.setValue('external', e.target.value)}
            />
          )}

          <Controller
            name="source"
            control={form.control}
            render={({ field, fieldState }) => (
              <AddressField
                label="Internal IP"
                placeholder="e.g. 192.168.1.100"
                options={addressOptions}
                value={field.value}
                onChange={field.onChange}
                error={!!fieldState.error}
                helperText={fieldState.error?.message}
              />
            )}
          />
          <Controller
            name="sourceInvert"
            control={form.control}
            render={({ field }) => <ToggleField label="Invert internal match" value={field.value} onChange={field.onChange} />}
          />

          <Controller
            name="destination"
            control={form.control}
            render={({ field, fieldState }) => (
              <AddressField
                label="Destination"
                placeholder="Leave empty for any"
                options={addressOptions}
                value={field.value}
                onChange={field.onChange}
                error={!!fieldState.error}
                helperText={fieldState.error?.message || "Optional destination filter"}
              />
            )}
          />
          <Controller
            name="destinationInvert"
            control={form.control}
            render={({ field }) => <ToggleField label="Invert destination match" value={field.value} onChange={field.onChange} />}
          />

          <Controller
            name="natreflection"
            control={form.control}
            render={({ field }) => (
              <FormControl fullWidth>
                <InputLabel>NAT Reflection</InputLabel>
                <Select {...field} label="NAT Reflection">
                  <MenuItem value="default">System default</MenuItem>
                  <MenuItem value="enable">Enable</MenuItem>
                  <MenuItem value="disable">Disable</MenuItem>
                </Select>
              </FormControl>
            )}
          />
          <Controller
            name="nobinat"
            control={form.control}
            render={({ field }) => <ToggleField label="No BINAT (exclude matching traffic from later mappings)" value={field.value} onChange={field.onChange} />}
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