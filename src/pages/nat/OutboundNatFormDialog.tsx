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
});

type OutboundNatFormData = z.infer<typeof outboundNatSchema>;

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
    defaultValues: {
      disabled: false,
      nonat: false,
      interface: 'wan',
      protocol: 'any',
      source: '',
      sourceport: '',
      destination: '',
      destport: '',
      target: '',
      targetport: '',
      descr: '',
    },
  });

  useEffect(() => {
    if (open) {
      if (initialValues) {
        form.reset({
          disabled: initialValues.disabled,
          nonat: initialValues.nonat,
          interface: initialValues.interface,
          protocol: initialValues.protocol,
          source: initialValues.source ?? '',
          sourceport: initialValues.sourceport ?? '',
          destination: initialValues.destination ?? '',
          destport: initialValues.destport ?? '',
          target: initialValues.target ?? '',
          targetport: initialValues.targetport ?? '',
          descr: initialValues.descr ?? '',
        });
      } else {
        form.reset({
          disabled: false,
          nonat: false,
          interface: 'wan',
          protocol: 'any',
          source: '',
          sourceport: '',
          destination: '',
          destport: '',
          target: '',
          targetport: '',
          descr: '',
        });
      }
    }
  }, [open, initialValues, form]);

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

  const handleSubmit = form.handleSubmit((data) => {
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
            render={({ field }) => (
              <TextField
                {...field}
                label="Source Network"
                placeholder="Leave empty for any"
                fullWidth
                helperText="e.g. 192.168.1.0/24 or alias"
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
            render={({ field }) => (
              <TextField
                {...field}
                label="Destination Network"
                placeholder="Leave empty for any"
                fullWidth
                helperText="e.g. 0.0.0.0/0 or alias"
              />
            )}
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
                render={({ field }) => (
                  <TextField
                    {...field}
                    label="Translation Address"
                    placeholder="e.g. WAN IP or VIP"
                    fullWidth
                  />
                )}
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
                    disabled={initialValues?.staticnatport}
                    error={!!fieldState.error}
                    helperText={
                      fieldState.error?.message ||
                      (initialValues?.staticnatport ? 'Static port: the source port is kept' : 'Optional')
                    }
                  />
                )}
              />
            </>
          )}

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