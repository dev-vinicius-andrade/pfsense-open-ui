import { Controller, useForm, useWatch } from 'react-hook-form';
import type { Control } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, Switch, TextField, Typography,
} from '@mui/material';
import { InterfaceSelector } from '@/components/shared/InterfaceSelector';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import {
  GATEWAY_DEFAULTS, createRoutingGateway, routingQueryKeys, updateRoutingGateway,
} from '@/api/modules/routing';
import type { RoutingGateway, RoutingGatewayInput } from '@/api/modules/routing';
import { parseNumberInput } from '@/utils/numberInput';
import { GATEWAY_NUMBERS, gatewaySchema } from './gatewayForm';

interface Props {
  open: boolean;
  onClose: () => void;
  /** The gateway to edit, or null to add one. */
  initialValues: RoutingGateway | null;
  /** Pre-filled values of a new gateway. */
  defaults?: Partial<RoutingGatewayInput>;
  /** Told the name of a gateway once it is saved. */
  onSaved?: (name: string) => void;
}

type FormControlOf = Control<RoutingGatewayInput>;
type NameOf<T> = {
  [K in keyof RoutingGatewayInput]: RoutingGatewayInput[K] extends T ? K : never;
}[keyof RoutingGatewayInput];

function SwitchField({ control, name, label }: { control: FormControlOf; name: NameOf<boolean>; label: string }) {
  return (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <FormControlLabel control={<Switch checked={field.value} onChange={field.onChange} />} label={label} />
      )}
    />
  );
}

function TextInput({ control, name, label, hint, placeholder, disabled }: {
  control: FormControlOf; name: 'name' | 'descr' | 'gateway' | 'monitor'; label: string; hint?: string; placeholder?: string; disabled?: boolean;
}) {
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <TextField
          {...field} label={label} placeholder={placeholder} disabled={disabled} fullWidth
          error={!!fieldState.error} helperText={fieldState.error?.message ?? hint}
        />
      )}
    />
  );
}

function GatewayFormDialogForm({ open, onClose, initialValues, defaults, onSaved }: Props) {
  const queryClient = useQueryClient();
  const isEdit = initialValues !== null;
  const { control, handleSubmit } = useForm<RoutingGatewayInput>({
    resolver: zodResolver(gatewaySchema),
    defaultValues: initialValues ?? { ...GATEWAY_DEFAULTS, ...defaults },
  });
  const monitorDisabled = useWatch({ control, name: 'monitor_disable' });

  const mutation = useMutation({
    mutationFn: (input: RoutingGatewayInput) =>
      initialValues ? updateRoutingGateway(initialValues, input) : createRoutingGateway(input),
    onSuccess: async (_result, input) => {
      await queryClient.invalidateQueries({ queryKey: routingQueryKeys.all });
      onSaved?.(input.name);
      onClose();
    },
  });

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{isEdit ? 'Edit Gateway' : 'Add Gateway'}</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mt: 1 }}>
          <MutationErrorAlert error={mutation.error} />
          <SwitchField control={control} name="disabled" label="Disabled" />
          <TextInput
            control={control} name="name" label="Name" disabled={isEdit}
            hint={isEdit ? 'The name cannot be changed' : 'Letters, digits and _'}
          />
          <Controller
            name="ipprotocol"
            control={control}
            render={({ field }) => (
              <TextField {...field} select label="Address Family">
                <MenuItem value="inet">IPv4</MenuItem>
                <MenuItem value="inet6">IPv6</MenuItem>
              </TextField>
            )}
          />
          <Controller
            name="interface"
            control={control}
            render={({ field, fieldState }) => (
              <InterfaceSelector
                value={field.value} onChange={field.onChange}
                error={!!fieldState.error}
                helperText={fieldState.error?.message ?? 'It must have an address of this family'}
              />
            )}
          />
          <TextInput control={control} name="gateway" label="Gateway" placeholder="e.g. 192.168.1.254" hint='IP address, or "dynamic"' />
          <TextInput control={control} name="descr" label="Description" />

          <Typography variant="subtitle2" sx={{ mt: 1 }}>Monitoring</Typography>
          <SwitchField control={control} name="monitor_disable" label="Disable gateway monitoring" />
          {!monitorDisabled && (
            <TextInput control={control} name="monitor" label="Monitor IP" hint="Leave empty to monitor the gateway address" />
          )}
          <SwitchField control={control} name="action_disable" label="Disable gateway monitoring action" />
          <SwitchField control={control} name="force_down" label="Mark gateway as down" />
          <SwitchField control={control} name="dpinger_dont_add_static_route" label="Do not add a static route for the monitor IP" />
          <Controller
            name="gw_down_kill_states"
            control={control}
            render={({ field }) => (
              <TextField
                {...field} select label="States When Down"
                slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
              >
                <MenuItem value="">Use the global setting</MenuItem>
                <MenuItem value="none">Keep states</MenuItem>
                <MenuItem value="down">Kill states of this gateway</MenuItem>
              </TextField>
            )}
          />

          <Typography variant="subtitle2" sx={{ mt: 1 }}>Advanced</Typography>
          <SwitchField control={control} name="nonlocalgateway" label="Allow a gateway outside the interface subnet" />
          {GATEWAY_NUMBERS.map(({ name, label, hint }) => (
            <Controller
              key={name}
              name={name}
              control={control}
              render={({ field, fieldState }) => (
                <TextField
                  {...field} type="number" label={label} value={field.value ?? ''}
                  onChange={(e) => field.onChange(parseNumberInput(e.target.value))}
                  error={!!fieldState.error} helperText={fieldState.error?.message ?? hint}
                />
              )}
            />
          ))}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={mutation.isPending}>Cancel</Button>
        <Button variant="contained" onClick={() => void handleSubmit((data) => mutation.mutate(data))()} disabled={mutation.isPending}>
          {mutation.isPending ? 'Saving...' : isEdit ? 'Save' : 'Create'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

/** Mounted only while open so each opening starts from fresh form state. */
export function GatewayFormDialog(props: Props) {
  return props.open ? <GatewayFormDialogForm {...props} /> : null;
}
