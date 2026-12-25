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
 InputLabel,
 MenuItem,
 Select,
 TextField,
 Alert,
} from '@mui/material';
import { InterfaceSelector } from '@/components/shared/InterfaceSelector';
import {
 NAT_PROTOCOLS,
 createPortForward,
 updatePortForward,
 type PortForward,
} from '@/api/modules/nat';
import { hasPorts } from '@/utils/ports';
import { portSchema, singlePortSchema } from './portSchema';

const portForwardSchema = z.object({
 disabled: z.boolean(),
 interface: z.string().min(1, 'Interface is required'),
 protocol: z.enum(NAT_PROTOCOLS),
 source: z.string(),
 sourceport: portSchema,
 destination: z.string().min(1, 'Destination is required'),
 destport: portSchema,
 target: z.string().min(1, 'Redirect target IP is required'),
 local_port: singlePortSchema,
 descr: z.string(),
}).refine((data) => !hasPorts(data.protocol) || data.local_port.trim() !== '', {
 path: ['local_port'],
 message: 'Redirect target port is required',
});

type PortForwardFormData = z.infer<typeof portForwardSchema>;

interface PortForwardFormDialogProps {
 open: boolean;
 onClose: () => void;
 initialValues: PortForward | null;
 queryKeyToInvalidate: string[];
 onSaved: () => void;
}


export function PortForwardFormDialog({
 open,
 onClose,
 initialValues,
 queryKeyToInvalidate,
 onSaved,
}: PortForwardFormDialogProps) {
 const queryClient = useQueryClient();
 const isEdit = initialValues !== null;

 const form = useForm<PortForwardFormData>({
 resolver: zodResolver(portForwardSchema),
 defaultValues: {
 disabled: false,
 interface: 'wan',
 protocol: 'tcp',
 source: '',
 sourceport: '',
 destination: '',
 destport: '',
 target: '',
 local_port: '',
 descr: '',
 },
 });

 useEffect(() => {
 if (open) {
 if (initialValues) {
 form.reset({
 disabled: initialValues.disabled,
 interface: initialValues.interface,
 protocol: initialValues.protocol,
 source: initialValues.source ?? '',
 sourceport: initialValues.sourceport ?? '',
 destination: initialValues.destination,
 destport: initialValues.destport,
 target: initialValues.target,
 local_port: initialValues.local_port,
 descr: initialValues.descr ?? '',
 });
 } else {
 form.reset({
 disabled: false,
 interface: 'wan',
 protocol: 'tcp',
 source: '',
 sourceport: '',
 destination: '',
 destport: '',
 target: '',
 local_port: '',
 descr: '',
 });
 }
 }
 }, [open, initialValues, form]);

 const showPorts = hasPorts(useWatch({ control: form.control, name: 'protocol' }));

 const createMutation = useMutation({
 mutationFn: (data: Partial<PortForward>) => createPortForward(data),
 onSuccess: () => {
 void queryClient.invalidateQueries({ queryKey: queryKeyToInvalidate });
 onSaved();
 onClose();
 },
 });

 const updateMutation = useMutation({
 mutationFn: ({ rule, data }: { rule: PortForward; data: Partial<PortForward> }) =>
 updatePortForward(rule, data),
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
 updateMutation.mutate({ rule: initialValues, data });
 } else {
 createMutation.mutate(data);
 }
 });

 return (
 <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
 <DialogTitle>{isEdit ? 'Edit Port Forward Rule' : 'Add Port Forward Rule'}</DialogTitle>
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

 {showPorts && (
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
 )}

 <Controller
 name="destination"
 control={form.control}
 render={({ field, fieldState }) => (
 <TextField
 {...field}
 label="Destination Address"
 placeholder="e.g. WAN address"
 fullWidth
 error={!!fieldState.error}
 helperText={fieldState.error?.message}
 />
 )}
 />

 {showPorts && (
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
 helperText={fieldState.error?.message}
 />
 )}
 />
 )}

 <Controller
 name="target"
 control={form.control}
 render={({ field, fieldState }) => (
 <TextField
 {...field}
 label="Redirect Target IP"
 placeholder="e.g. 192.168.1.100"
 fullWidth
 error={!!fieldState.error}
 helperText={fieldState.error?.message}
 />
 )}
 />

 {showPorts && (
 <Controller
 name="local_port"
 control={form.control}
 render={({ field, fieldState }) => (
 <TextField
 {...field}
 label="Redirect Target Port"
 placeholder="e.g. 80"
 fullWidth
 error={!!fieldState.error}
 helperText={fieldState.error?.message || 'For a range, the first port'}
 />
 )}
 />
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