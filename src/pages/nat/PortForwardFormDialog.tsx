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
 InputLabel,
 MenuItem,
 Select,
 TextField,
 Alert,
 FormHelperText,
} from '@mui/material';
import { InterfaceSelector } from '@/components/shared/InterfaceSelector';
import {
 NAT_PROTOCOLS,
 createPortForward,
 updatePortForward,
 isLinkedRuleId,
 type PortForward,
} from '@/api/modules/nat';
import { hasPorts } from '@/utils/ports';
import { splitInvert, withInvert } from '@/utils/filterAddress';
import { fetchFirewallRules, firewallQueryKeys } from '@/api/modules/firewall';
import { AddressField, ToggleField } from './NatAddressFields';
import { useAddressOptions } from './useAddressOptions';
import { portSchema, singlePortSchema } from './portSchema';

const portForwardSchema = z.object({
 disabled: z.boolean(),
 ipprotocol: z.enum(['inet', 'inet6', 'inet46']),
 natreflection: z.enum(['default', 'enable', 'purenat', 'disable']),
 nordr: z.boolean(),
 nosync: z.boolean(),
 associated_rule_id: z.string(),
 sourceInvert: z.boolean(),
 destinationInvert: z.boolean(),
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
}).refine((data) => data.nordr || data.protocol !== 'any' || data.associated_rule_id !== 'new', {
 path: ['associated_rule_id'],
 message: 'A filter rule cannot be created for protocol Any: choose Pass or None',
});

type PortForwardFormData = z.infer<typeof portForwardSchema>;

/** A new port forward gets a filter rule of its own, as in the pfSense web interface (the API default is none). */
function formValues(rule: PortForward | null): PortForwardFormData {
 const source = splitInvert(rule?.source ?? '');
 const destination = splitInvert(rule?.destination ?? '');
 return {
 disabled: rule?.disabled ?? false,
 interface: rule?.interface ?? 'wan',
 ipprotocol: rule?.ipprotocol ?? 'inet',
 protocol: rule?.protocol ?? 'tcp',
 source: source.value,
 sourceInvert: source.invert,
 sourceport: rule?.sourceport ?? '',
 destination: destination.value,
 destinationInvert: destination.invert,
 destport: rule?.destport ?? '',
 target: rule?.target ?? '',
 local_port: rule?.local_port ?? '',
 natreflection: rule?.natreflection ?? 'default',
 nordr: rule?.nordr ?? false,
 nosync: rule?.nosync ?? false,
 associated_rule_id: rule ? rule.associated_rule_id ?? '' : 'new',
 descr: rule?.descr ?? '',
 };
}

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
 defaultValues: formValues(null),
 });

 useEffect(() => {
 if (open) form.reset(formValues(initialValues));
 }, [open, initialValues, form]);

 const stored = initialValues?.associated_rule_id;
 const { data: rules } = useQuery({
 queryKey: firewallQueryKeys.rules,
 queryFn: fetchFirewallRules,
 enabled: open && isLinkedRuleId(stored),
 });
 // The API refuses every change to a port forward whose linked rule is gone, unless the link is dropped with it.
 const linkLost = isLinkedRuleId(stored) && Array.isArray(rules?.data) && !rules.data.some((r) => r.associated_rule_id === stored);
 useEffect(() => {
 if (open && linkLost) form.setValue('associated_rule_id', '');
 }, [open, linkLost, form]);

 const sourceOptions = useAddressOptions({ clients: true, subnets: true, addresses: true });
 const destinationOptions = useAddressOptions({ self: true, clients: true, subnets: true, addresses: true, virtualIps: open });
 const targetOptions = useAddressOptions({ addresses: true });
 const nordr = useWatch({ control: form.control, name: 'nordr' });
 const association = useWatch({ control: form.control, name: 'associated_rule_id' });
 const linked = isLinkedRuleId(stored) && !linkLost;
 const associationOptions = [
 ...(!initialValues ? [{ value: 'new', label: 'Add associated filter rule' }] : []),
 ...(linked ? [{ value: stored, label: 'Keep the linked filter rule' }] : []),
 { value: 'pass', label: 'Pass (no filter rule needed)' },
 { value: '', label: 'None (add a filter rule yourself)' },
 ];
 const associationHelp = linkLost
 ? 'The linked filter rule no longer exists.'
 : linked && association !== stored
 ? 'The linked filter rule is deleted.'
 : initialValues && !linked
 ? 'A linked filter rule can only be created together with the port forward.'
 : association === ''
 ? 'Without a filter rule that passes it, the forwarded traffic is blocked.'
 : '';

 const showPorts = hasPorts(useWatch({ control: form.control, name: 'protocol' }));

 const createMutation = useMutation({
 mutationFn: (data: Partial<PortForward>) => createPortForward(data),
 onSuccess: () => {
 void queryClient.invalidateQueries({ queryKey: queryKeyToInvalidate });
 void queryClient.invalidateQueries({ queryKey: firewallQueryKeys.rules });
 onSaved();
 onClose();
 },
 });

 const updateMutation = useMutation({
 mutationFn: ({ rule, data }: { rule: PortForward; data: Partial<PortForward> }) =>
 updatePortForward(rule, data),
 onSuccess: () => {
 void queryClient.invalidateQueries({ queryKey: queryKeyToInvalidate });
 void queryClient.invalidateQueries({ queryKey: firewallQueryKeys.rules });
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
 // Nothing is redirected, so there is nothing to pass.
 associated_rule_id: values.nordr ? '' : values.associated_rule_id,
 };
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
   name="ipprotocol"
   control={form.control}
   render={({ field }) => (
     <FormControl fullWidth>
       <InputLabel>Address Family</InputLabel>
       <Select {...field} label="Address Family">
         <MenuItem value="inet">IPv4</MenuItem>
         <MenuItem value="inet6">IPv6</MenuItem>
         <MenuItem value="inet46">IPv4+IPv6</MenuItem>
       </Select>
     </FormControl>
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
   name="sourceInvert"
   control={form.control}
   render={({ field }) => <ToggleField label="Invert source match" value={field.value} onChange={field.onChange} />}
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
     <AddressField
       label="Destination Address"
       placeholder="e.g. wan:ip (WAN address)"
       options={destinationOptions}
       value={field.value}
       onChange={field.onChange}
       error={!!fieldState.error}
       helperText={fieldState.error?.message}
     />
   )}
 />
 <Controller
   name="destinationInvert"
   control={form.control}
   render={({ field }) => <ToggleField label="Invert destination match" value={field.value} onChange={field.onChange} />}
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
     <AddressField
       label="Redirect Target IP"
       placeholder="e.g. 192.168.1.100"
       options={targetOptions}
       value={field.value}
       onChange={field.onChange}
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
   name="natreflection"
   control={form.control}
   render={({ field }) => (
     <FormControl fullWidth>
       <InputLabel>NAT Reflection</InputLabel>
       <Select {...field} label="NAT Reflection">
         <MenuItem value="default">System default</MenuItem>
         <MenuItem value="enable">Enable (NAT + proxy)</MenuItem>
         <MenuItem value="purenat">Enable (pure NAT)</MenuItem>
         <MenuItem value="disable">Disable</MenuItem>
       </Select>
     </FormControl>
   )}
 />
 {!nordr && (
   <Controller
     name="associated_rule_id"
     control={form.control}
     render={({ field, fieldState }) => (
       <FormControl fullWidth error={!!fieldState.error}>
         <InputLabel shrink>Filter Rule Association</InputLabel>
         <Select {...field} label="Filter Rule Association" displayEmpty notched>
           {associationOptions.map((o) => (
             <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>
           ))}
         </Select>
         <FormHelperText>{fieldState.error?.message || associationHelp}</FormHelperText>
       </FormControl>
     )}
   />
 )}
 <Controller
   name="nordr"
   control={form.control}
   render={({ field }) => <ToggleField label="No redirect (exclude matching traffic from later port forwards)" value={field.value} onChange={field.onChange} />}
 />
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