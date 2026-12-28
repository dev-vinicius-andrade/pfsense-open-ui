import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useForm, useWatch, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Box,
  Button,
  Checkbox,
  FormControl,
  FormControlLabel,
  FormHelperText,
  InputLabel,
  MenuItem,
  Select,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import { AliasAutocomplete } from '@/components/shared/AliasAutocomplete';
import { InterfaceSelector } from '@/components/shared/InterfaceSelector';
import { isPortValue } from '@/utils/ports';
import { FIREWALL_PROTOCOLS, ICMP_TYPES, STATE_TYPES } from '@/api/modules/firewall';
import { fetchInterfaces } from '@/api/modules/interfaces';
import { builtinAddressOptions, describeAddress, type AddressOption } from '@/utils/filterAddress';
import { AdvancedRuleFields, GatewaySchedulePickers } from './FirewallRuleOptionFields';
import type {
  FirewallAction,
  FirewallProtocol,
  AddressFamily,
  SourceDestType,
  FirewallRule,
} from '@/api/modules/firewall';

const firewallRuleSchema = z
  .object({
    enabled: z.boolean(),
    action: z.enum(['pass', 'block', 'reject']),
    interfaces: z.array(z.string().min(1)).min(1, 'Interface is required'),
    floating: z.boolean(),
    address_family: z.enum(['inet', 'inet6', 'inet46']),
    protocol: z.enum(FIREWALL_PROTOCOLS),
    source_type: z.enum(['single', 'network', 'alias', 'any', 'builtin']),
    source_invert: z.boolean(),
    source_address: z.string().optional(),
    source_port: z.string().optional(),
    destination_type: z.enum(['single', 'network', 'alias', 'any', 'builtin']),
    destination_invert: z.boolean(),
    destination_address: z.string().optional(),
    destination_port: z.string().optional(),
    schedule: z.string().optional(),
    gateway: z.string(),
    log: z.boolean(),
    icmptype: z.array(z.string()),
    quick: z.boolean(),
    direction: z.enum(['any', 'in', 'out']),
    statetype: z.enum(STATE_TYPES),
    tcp_flags_any: z.boolean(),
    tcp_flags_set: z.array(z.string()),
    tcp_flags_out_of: z.array(z.string()),
    tag: z.string(),
    dscp: z.string(),
    dnpipe: z.string(),
    pdnpipe: z.string(),
    defaultqueue: z.string(),
    ackqueue: z.string(),
    description: z.string().max(255, 'Description must be 255 characters or less'),
  })
  .superRefine((data, ctx) => {
    if (data.source_type !== 'any' && !data.source_address) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Source address is required for this type',
        path: ['source_address'],
      });
    }
    if (data.destination_type !== 'any' && !data.destination_address) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Destination address is required for this type',
        path: ['destination_address'],
      });
    }
    const refuse = (path: string, message: string) => ctx.addIssue({ code: 'custom', message, path: [path] });
    if (data.statetype === 'synproxy state' && data.protocol !== 'tcp') refuse('statetype', 'synproxy needs the TCP protocol');
    else if (data.statetype === 'synproxy state' && data.gateway) refuse('statetype', 'synproxy cannot be used with a gateway');
    if (data.protocol === 'tcp' && !data.tcp_flags_any && data.tcp_flags_set.some((f) => !data.tcp_flags_out_of.includes(f))) {
      refuse('tcp_flags_set', 'Every flag that is set must also be in "Out of TCP flags"');
    }
    if (data.pdnpipe && !data.dnpipe) refuse('pdnpipe', 'Choose the in limiter too');
    else if (data.pdnpipe && data.pdnpipe === data.dnpipe) refuse('pdnpipe', 'Must differ from the in limiter');
    if (data.ackqueue && !data.defaultqueue) refuse('ackqueue', 'Choose the queue too');
    else if (data.ackqueue && data.ackqueue === data.defaultqueue) refuse('ackqueue', 'Must differ from the queue');
    if (!showPortField(data.protocol)) return;
    for (const field of ['source_port', 'destination_port'] as const) {
      const port = data[field];
      if (port && !isPortValue(port)) {
        ctx.addIssue({ code: 'custom', message: 'Use a port, a range (80:443) or a port alias', path: [field] });
      }
    }
  });

export type FirewallRuleFormData = z.infer<typeof firewallRuleSchema>;

interface FirewallRuleFormProps {
  initialData?: FirewallRule | null;
  onSubmit: (data: FirewallRuleFormData) => void;
  onCancel: () => void;
  isSubmitting: boolean;
}

const ACTION_OPTIONS: { value: FirewallAction; label: string }[] = [
  { value: 'pass', label: 'Pass' },
  { value: 'block', label: 'Block' },
  { value: 'reject', label: 'Reject' },
];

const PROTOCOL_OPTIONS = FIREWALL_PROTOCOLS.map((value) => ({
  value,
  label: value === 'any' ? 'Any' : value === 'pfsync' ? 'pfsync' : value.toUpperCase(),
}));

const ADDRESS_FAMILY_OPTIONS: { value: AddressFamily; label: string }[] = [
  { value: 'inet', label: 'IPv4' },
  { value: 'inet6', label: 'IPv6' },
  { value: 'inet46', label: 'IPv4+IPv6' },
];

const SOURCE_DEST_TYPE_OPTIONS: { value: SourceDestType; label: string }[] = [
  { value: 'any', label: 'Any' },
  { value: 'single', label: 'Single Host' },
  { value: 'network', label: 'Network' },
  { value: 'alias', label: 'Alias' },
  { value: 'builtin', label: 'Built-in network or address' },
];

function showPortField(protocol: FirewallProtocol): boolean {
  return protocol === 'tcp' || protocol === 'udp' || protocol === 'tcp/udp';
}

function showAddressField(type: SourceDestType): boolean {
  return type === 'single' || type === 'network';
}

function showAliasField(type: SourceDestType): boolean {
  return type === 'alias';
}

const DIRECTIONS = [
  { value: 'any', label: 'Any' },
  { value: 'in', label: 'In' },
  { value: 'out', label: 'Out' },
];

/** Every field of the form, from a stored rule, a rule to copy or the little a new one starts with. */
function formValues(rule?: Partial<FirewallRule> | null): FirewallRuleFormData {
  return {
    enabled: rule?.enabled ?? true,
    action: rule?.action ?? 'pass',
    interfaces: rule?.interfaces ?? [],
    floating: rule?.floating ?? false,
    address_family: rule?.address_family ?? 'inet',
    protocol: rule?.protocol ?? 'tcp',
    source_type: rule?.source_type ?? 'any',
    source_address: rule?.source_address ?? '',
    source_invert: rule?.source_invert ?? false,
    source_port: rule?.source_port ?? '',
    destination_type: rule?.destination_type ?? 'any',
    destination_address: rule?.destination_address ?? '',
    destination_invert: rule?.destination_invert ?? false,
    destination_port: rule?.destination_port ?? '',
    schedule: rule?.schedule ?? '',
    gateway: rule?.gateway ?? '',
    log: rule?.log ?? false,
    icmptype: rule?.icmptype ?? ['any'],
    quick: rule?.quick ?? false,
    direction: rule?.direction ?? 'any',
    statetype: rule?.statetype ?? 'keep state',
    tcp_flags_any: rule?.tcp_flags_any ?? false,
    tcp_flags_set: rule?.tcp_flags_set ?? [],
    tcp_flags_out_of: rule?.tcp_flags_out_of ?? [],
    tag: rule?.tag ?? '',
    dscp: rule?.dscp ?? '',
    dnpipe: rule?.dnpipe ?? '',
    pdnpipe: rule?.pdnpipe ?? '',
    defaultqueue: rule?.defaultqueue ?? '',
    ackqueue: rule?.ackqueue ?? '',
    description: rule?.description ?? '',
  };
}

/** A stored value that is not offered (an interface that is gone) stays selectable. */
function BuiltinSelect({ label, value, options, onChange, error }: {
  label: string; value: string; options: AddressOption[]; onChange: (value: string) => void; error?: string;
}) {
  const all = value && !options.some((o) => o.value === value) ? [...options, { value, label: describeAddress(value) }] : options;
  return (
    <FormControl fullWidth error={!!error}>
      <InputLabel>{label}</InputLabel>
      <Select label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        {all.map((opt) => <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>)}
      </Select>
      {error && <FormHelperText>{error}</FormHelperText>}
    </FormControl>
  );
}

export function FirewallRuleForm({
  initialData,
  onSubmit,
  onCancel,
  isSubmitting,
}: FirewallRuleFormProps) {
  const {
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors },
  } = useForm<FirewallRuleFormData>({
    resolver: zodResolver(firewallRuleSchema),
    defaultValues: formValues(),
  });

  useEffect(() => {
    // A new rule arrives as a partial (just the preselected interface), so every field falls back to
    // its default; resetting with undefined would wipe the defaults and fail validation.
    if (initialData) reset(formValues(initialData));
  }, [initialData, reset]);

  const protocol = useWatch({ control, name: 'protocol' });
  const floating = useWatch({ control, name: 'floating' });
  const sourceType = useWatch({ control, name: 'source_type' });
  const destType = useWatch({ control, name: 'destination_type' });
  const interfaces = useWatch({ control, name: 'interfaces' });
  const { data: interfaceList = [] } = useQuery({ queryKey: ['interfaces'], queryFn: fetchInterfaces });
  const builtins = builtinAddressOptions(interfaceList, { self: true, clients: true, subnets: true, addresses: true });
  const anyInterface = interfaces.includes('any');

  return (
    <Box component="form" onSubmit={handleSubmit(onSubmit)} noValidate sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
      <FormControlLabel
        control={
          <Controller
            name="enabled"
            control={control}
            render={({ field }) => (
              <Switch checked={field.value} onChange={field.onChange} />
            )}
          />
        }
        label="Enabled"
      />

      <FormControlLabel
        control={
          <Controller
            name="log"
            control={control}
            render={({ field }) => <Switch checked={field.value} onChange={field.onChange} />}
          />
        }
        label="Log matching packets"
      />

      <Controller
        name="action"
        control={control}
        render={({ field }) => (
          <FormControl fullWidth error={!!errors.action}>
            <InputLabel>Action</InputLabel>
            <Select {...field} label="Action">
              {ACTION_OPTIONS.map((opt) => (
                <MenuItem key={opt.value} value={opt.value}>
                  {opt.label}
                </MenuItem>
              ))}
            </Select>
            {errors.action && <FormHelperText>{errors.action.message}</FormHelperText>}
          </FormControl>
        )}
      />

      {floating && (
        <FormControlLabel
          control={<Checkbox checked={anyInterface} onChange={(e) => setValue('interfaces', e.target.checked ? ['any'] : [])} />}
          label="Any interface"
        />
      )}

      {!anyInterface && (
        <Controller
          name="interfaces"
          control={control}
          render={({ field }) => {
            const shared = { label: 'Interface', error: !!errors.interfaces, helperText: errors.interfaces?.message };
            return floating ? (
              <InterfaceSelector {...shared} multiple value={field.value} onChange={field.onChange} />
            ) : (
              <InterfaceSelector {...shared} value={field.value[0] ?? ''} onChange={(id) => field.onChange([id])} />
            );
          }}
        />
      )}

      {floating && (
        <>
          <Controller
            name="direction"
            control={control}
            render={({ field }) => (
              <FormControl fullWidth>
                <InputLabel>Direction</InputLabel>
                <Select {...field} label="Direction">
                  {DIRECTIONS.map((opt) => <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>)}
                </Select>
              </FormControl>
            )}
          />
          <FormControlLabel
            control={
              <Controller
                name="quick"
                control={control}
                render={({ field }) => <Switch checked={field.value} onChange={field.onChange} />}
              />
            }
            label="Quick (stop at this rule when it matches)"
          />
        </>
      )}

      <Controller
        name="address_family"
        control={control}
        render={({ field }) => (
          <FormControl fullWidth>
            <InputLabel>Address Family</InputLabel>
            <Select {...field} label="Address Family">
              {ADDRESS_FAMILY_OPTIONS.map((opt) => (
                <MenuItem key={opt.value} value={opt.value}>
                  {opt.label}
                </MenuItem>
              ))}
            </Select>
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
                <MenuItem key={opt.value} value={opt.value}>
                  {opt.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        )}
      />

      {protocol === 'icmp' && (
        <Controller
          name="icmptype"
          control={control}
          render={({ field }) => (
            <FormControl fullWidth>
              <InputLabel>ICMP types</InputLabel>
              <Select
                multiple
                label="ICMP types"
                value={field.value}
                onChange={(e) => {
                  const next = e.target.value as string[];
                  // `any` and single types exclude each other.
                  const picked = next.includes('any') && !field.value.includes('any') ? ['any'] : next.filter((t) => t !== 'any');
                  field.onChange(picked.length > 0 ? picked : ['any']);
                }}
                renderValue={(selected) => selected.join(', ')}
              >
                {ICMP_TYPES.map((type) => <MenuItem key={type} value={type}>{type}</MenuItem>)}
              </Select>
            </FormControl>
          )}
        />
      )}

      {/* Source Section */}
      <Typography variant="subtitle2" sx={{ mt: 1 }}>
        Source
      </Typography>

      <Controller
        name="source_type"
        control={control}
        render={({ field }) => (
          <FormControl fullWidth>
            <InputLabel>Source Type</InputLabel>
            <Select
              {...field}
              label="Source Type"
              onChange={(e) => {
                field.onChange(e);
                // An address of the old type would stay in the form unseen (an alias picker shows it as empty).
                setValue('source_address', '');
              }}
            >
              {SOURCE_DEST_TYPE_OPTIONS.map((opt) => (
                <MenuItem key={opt.value} value={opt.value}>
                  {opt.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        )}
      />

      {sourceType === 'builtin' && (
        <Controller
          name="source_address"
          control={control}
          render={({ field }) => (
            <BuiltinSelect
              label="Source Built-in"
              options={builtins}
              value={field.value ?? ''}
              onChange={field.onChange}
              error={errors.source_address?.message}
            />
          )}
        />
      )}

      {sourceType !== 'any' && (
        <FormControlLabel
          control={
            <Controller
              name="source_invert"
              control={control}
              render={({ field }) => <Switch checked={field.value} onChange={field.onChange} />}
            />
          }
          label="Invert source match"
        />
      )}

      {showAddressField(sourceType) && (
        <Controller
          name="source_address"
          control={control}
          render={({ field }) => (
            <TextField
              {...field}
              label="Source Address"
              fullWidth
              error={!!errors.source_address}
              helperText={errors.source_address?.message}
              placeholder={sourceType === 'network' ? 'e.g., 192.168.1.0/24' : 'e.g., 192.168.1.100'}
            />
          )}
        />
      )}

      {showAliasField(sourceType) && (
        <Controller
          name="source_address"
          control={control}
          render={({ field }) => (
            <AliasAutocomplete
              value={field.value ?? null}
              onChange={(val) => field.onChange(val ?? '')}
              label="Source Alias"
              error={!!errors.source_address}
              helperText={errors.source_address?.message}
            />
          )}
        />
      )}

      {showPortField(protocol) && (
        <Controller
          name="source_port"
          control={control}
          render={({ field }) => (
            <TextField
              {...field}
              label="Source Port"
              fullWidth
              placeholder="e.g., 80 or 1024:65535"
              error={!!errors.source_port}
              helperText={errors.source_port?.message}
            />
          )}
        />
      )}

      {/* Destination Section */}
      <Typography variant="subtitle2" sx={{ mt: 1 }}>
        Destination
      </Typography>

      <Controller
        name="destination_type"
        control={control}
        render={({ field }) => (
          <FormControl fullWidth>
            <InputLabel>Destination Type</InputLabel>
            <Select
              {...field}
              label="Destination Type"
              onChange={(e) => {
                field.onChange(e);
                setValue('destination_address', '');
              }}
            >
              {SOURCE_DEST_TYPE_OPTIONS.map((opt) => (
                <MenuItem key={opt.value} value={opt.value}>
                  {opt.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        )}
      />

      {destType === 'builtin' && (
        <Controller
          name="destination_address"
          control={control}
          render={({ field }) => (
            <BuiltinSelect
              label="Destination Built-in"
              options={builtins}
              value={field.value ?? ''}
              onChange={field.onChange}
              error={errors.destination_address?.message}
            />
          )}
        />
      )}

      {destType !== 'any' && (
        <FormControlLabel
          control={
            <Controller
              name="destination_invert"
              control={control}
              render={({ field }) => <Switch checked={field.value} onChange={field.onChange} />}
            />
          }
          label="Invert destination match"
        />
      )}

      {showAddressField(destType) && (
        <Controller
          name="destination_address"
          control={control}
          render={({ field }) => (
            <TextField
              {...field}
              label="Destination Address"
              fullWidth
              error={!!errors.destination_address}
              helperText={errors.destination_address?.message}
              placeholder={destType === 'network' ? 'e.g., 10.0.0.0/8' : 'e.g., 10.0.0.1'}
            />
          )}
        />
      )}

      {showAliasField(destType) && (
        <Controller
          name="destination_address"
          control={control}
          render={({ field }) => (
            <AliasAutocomplete
              value={field.value ?? null}
              onChange={(val) => field.onChange(val ?? '')}
              label="Destination Alias"
              error={!!errors.destination_address}
              helperText={errors.destination_address?.message}
            />
          )}
        />
      )}

      {showPortField(protocol) && (
        <Controller
          name="destination_port"
          control={control}
          render={({ field }) => (
            <TextField
              {...field}
              label="Destination Port"
              fullWidth
              placeholder="e.g., 443 or 80:443"
              error={!!errors.destination_port}
              helperText={errors.destination_port?.message}
            />
          )}
        />
      )}

      <GatewaySchedulePickers control={control} />

      <AdvancedRuleFields control={control} errors={errors} />

      <Controller
        name="description"
        control={control}
        render={({ field }) => (
          <TextField
            {...field}
            label="Description"
            fullWidth
            error={!!errors.description}
            helperText={errors.description?.message}
          />
        )}
      />

      <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, mt: 2 }}>
        <Button onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" variant="contained" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : 'Save Rule'}
        </Button>
      </Box>
    </Box>
  );
}