import { useState } from 'react';
import { Controller, useWatch, type Control, type FieldErrors } from 'react-hook-form';
import { useQuery } from '@tanstack/react-query';
import {
  Accordion, AccordionDetails, AccordionSummary, Autocomplete, FormControl, FormControlLabel, FormHelperText,
  InputLabel, MenuItem, Select, Switch, TextField, Typography,
} from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import {
  DSCP_VALUES, STATE_TYPES, TCP_FLAGS, fetchLimiterNames, fetchSchedules, fetchShaperQueueNames, firewallQueryKeys,
} from '@/api/modules/firewall';
import { fetchGatewayGroups, fetchRoutingGateways } from '@/api/modules/routing';
import { fetchGateways } from '@/api/modules/status';
import type { FirewallRuleFormData } from './FirewallRuleForm';

interface FieldProps {
  control: Control<FirewallRuleFormData>;
}

const optional = <T,>(request: Promise<T[]>) => request.catch((): T[] => []);

/** A list of names with an empty choice; a stored name that is not in the list stays selectable. */
function NameSelect({ label, value, names, empty, onChange }: {
  label: string; value: string; names: string[]; empty: string; onChange: (value: string) => void;
}) {
  const options = value && !names.includes(value) ? [...names, value] : names;
  return (
    <FormControl fullWidth>
      <InputLabel shrink>{label}</InputLabel>
      <Select label={label} value={value} onChange={(e) => onChange(e.target.value)} displayEmpty notched>
        <MenuItem value="">{empty}</MenuItem>
        {options.map((name) => <MenuItem key={name} value={name}>{name}</MenuItem>)}
      </Select>
    </FormControl>
  );
}

export function GatewaySchedulePickers({ control }: FieldProps) {
  // Configured gateways, the dynamic ones (only in the status) and the gateway groups.
  const { data: gateways = [] } = useQuery({
    queryKey: ['firewall', 'rule-gateways'],
    queryFn: async () => {
      const lists = await Promise.all([
        optional(fetchRoutingGateways()), optional(fetchGateways()), optional(fetchGatewayGroups()),
      ]);
      return [...new Set(lists.flat().map((g) => g.name))];
    },
  });
  const { data: schedules } = useQuery({ queryKey: firewallQueryKeys.schedules, queryFn: fetchSchedules });

  return (
    <>
      <Controller
        name="gateway"
        control={control}
        render={({ field }) => (
          <NameSelect label="Gateway" empty="Default" names={gateways} value={field.value ?? ''} onChange={field.onChange} />
        )}
      />
      <Controller
        name="schedule"
        control={control}
        render={({ field }) => (
          <NameSelect
            label="Schedule" empty="None (always)" names={(schedules?.data ?? []).map((s) => s.name)}
            value={field.value ?? ''} onChange={field.onChange}
          />
        )}
      />
    </>
  );
}

function FlagSelect({ label, value, onChange, error }: {
  label: string; value: string[]; onChange: (value: string[]) => void; error?: string;
}) {
  return (
    <FormControl fullWidth error={!!error}>
      <InputLabel>{label}</InputLabel>
      <Select
        multiple label={label} value={value}
        onChange={(e) => onChange(e.target.value as string[])}
        renderValue={(selected) => selected.join(', ').toUpperCase()}
      >
        {TCP_FLAGS.map((flag) => <MenuItem key={flag} value={flag}>{flag.toUpperCase()}</MenuItem>)}
      </Select>
      {error && <FormHelperText>{error}</FormHelperText>}
    </FormControl>
  );
}

const ADVANCED = ['statetype', 'tcp_flags_set', 'tag', 'dscp', 'dnpipe', 'pdnpipe', 'defaultqueue', 'ackqueue'] as const;
const NAME_PICKERS = [
  { name: 'dnpipe', label: 'Limiter (in)', source: 'limiters' },
  { name: 'pdnpipe', label: 'Limiter (out)', source: 'limiters' },
  { name: 'defaultqueue', label: 'Queue', source: 'queues' },
  { name: 'ackqueue', label: 'ACK queue', source: 'queues' },
] as const;

export function AdvancedRuleFields({ control, errors }: FieldProps & { errors: FieldErrors<FirewallRuleFormData> }) {
  const [open, setOpen] = useState(false);
  const protocol = useWatch({ control, name: 'protocol' });
  const anyFlags = useWatch({ control, name: 'tcp_flags_any' });
  const { data: limiters = [] } = useQuery({ queryKey: ['firewall', 'limiter-names'], queryFn: () => optional(fetchLimiterNames()), enabled: open });
  const { data: queues = [] } = useQuery({ queryKey: ['firewall', 'queue-names'], queryFn: () => optional(fetchShaperQueueNames()), enabled: open });
  const hasError = ADVANCED.some((name) => errors[name]);

  return (
    <Accordion expanded={open || hasError} onChange={(_e, expanded) => setOpen(expanded)} disableGutters variant="outlined">
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Typography variant="subtitle2">Advanced options</Typography>
      </AccordionSummary>
      <AccordionDetails sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <Controller
          name="statetype"
          control={control}
          render={({ field }) => (
            <FormControl fullWidth error={!!errors.statetype}>
              <InputLabel>State type</InputLabel>
              <Select {...field} label="State type">
                {STATE_TYPES.map((type) => <MenuItem key={type} value={type}>{type}</MenuItem>)}
              </Select>
              {errors.statetype && <FormHelperText>{errors.statetype.message}</FormHelperText>}
            </FormControl>
          )}
        />
        {protocol === 'tcp' && (
          <>
            <Controller
              name="tcp_flags_any"
              control={control}
              render={({ field }) => (
                <FormControlLabel control={<Switch checked={field.value} onChange={field.onChange} />} label="Any TCP flags" />
              )}
            />
            {!anyFlags && (
              <>
                <Controller
                  name="tcp_flags_set"
                  control={control}
                  render={({ field }) => (
                    <FlagSelect label="TCP flags set" value={field.value} onChange={field.onChange} error={errors.tcp_flags_set?.message} />
                  )}
                />
                <Controller
                  name="tcp_flags_out_of"
                  control={control}
                  render={({ field }) => <FlagSelect label="Out of TCP flags" value={field.value} onChange={field.onChange} />}
                />
                <FormHelperText sx={{ mt: -1 }}>Both empty: the default (SYN out of SYN, ACK).</FormHelperText>
              </>
            )}
          </>
        )}
        <Controller name="tag" control={control} render={({ field }) => <TextField {...field} label="Tag" fullWidth />} />
        <Controller
          name="dscp"
          control={control}
          render={({ field }) => (
            <NameSelect label="DSCP" empty="Any" names={[...DSCP_VALUES]} value={field.value} onChange={field.onChange} />
          )}
        />
        {NAME_PICKERS.map(({ name, label, source }) => (
          <Controller
            key={name}
            name={name}
            control={control}
            render={({ field }) => (
              <Autocomplete
                freeSolo
                options={source === 'limiters' ? limiters : queues}
                inputValue={field.value}
                onInputChange={(_e, value) => field.onChange(value)}
                renderInput={(params) => (
                  <TextField {...params} label={label} error={!!errors[name]} helperText={errors[name]?.message} />
                )}
              />
            )}
          />
        ))}
      </AccordionDetails>
    </Accordion>
  );
}
