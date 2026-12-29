import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, useNavigate } from 'react-router-dom';
import { useForm, useWatch, Controller } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSnackbar } from 'notistack';
import {
  Box,
  Button,
  Card,
  CardContent,
  Typography,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Switch,
  FormControlLabel,
  Alert,
  Skeleton,
  Divider,
  Stack,
  Link,
} from '@mui/material';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { PageHeader } from '@/components/shared/PageHeader';
import { PendingChangesBanner } from '@/components/shared/PendingChangesBanner';
import {
  createInterface,
  fetchAvailableInterfaces,
  fetchInterfaces,
  fetchInterfacesPending,
  interfaceChanges,
  isPppInterface,
  newInterfaceWire,
  settingsLostOnSave,
  updateInterface,
} from '@/api/modules/interfaces';
import type { Ipv6ConfigType } from '@/api/modules/interfaces';
import { useApplyChanges } from '@/hooks/useApplyChanges';
import { getErrorMessage } from '@/utils/errorMessage';
import {
  fetchInterfaceOptions,
  interfaceOptionsKey,
  isMissingEndpoint,
  saveInterfaceWithOptions,
  type OptionValue,
} from '@/api/modules/openuiSystem';
import { GatewayPicker } from './GatewayPicker';
import { InterfaceOptionFields } from './InterfaceOptionFields';

const ipv4ConfigTypes = [
  { value: 'none', label: 'None' },
  { value: 'static', label: 'Static IPv4' },
  { value: 'dhcp', label: 'DHCP' },
];

const ipv6ConfigTypes: { value: Ipv6ConfigType; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'static', label: 'Static IPv6' },
  { value: 'slaac', label: 'SLAAC' },
  { value: 'dhcp6', label: 'DHCP6' },
  { value: '6rd', label: '6rd Tunnel' },
  { value: '6to4', label: '6to4 Tunnel' },
  { value: 'track6', label: 'Track Interface' },
];

const formSchema = z.object({
  /** Only asked for a new interface. */
  port: z.string().optional(),
  descr: z.string().min(1, 'Description is required'),
  enable: z.boolean(),
  ipv4_type: z.enum(['none', 'static', 'dhcp']),
  ipv4_address: z.string().optional(),
  ipv4_subnet: z.number().int().min(0).max(32).optional(),
  ipv4_gateway: z.string().optional(),
  ipv6_type: z.enum(['none', 'static', 'slaac', 'dhcp6', '6rd', '6to4', 'track6']),
  ipv6_address: z.string().optional(),
  ipv6_subnet: z.number().int().min(0).max(128).optional(),
  ipv6_gateway: z.string().optional(),
  track6_interface: z.string().optional(),
  track6_prefix_id_hex: z.string().regex(/^[0-9a-fA-F]*$/, 'Enter a hexadecimal number').optional(),
  prefix_6rd: z.string().optional(),
  gateway_6rd: z.string().optional(),
  prefix_6rd_v4plen: z.number().int().min(0).max(32).optional(),
  mtu: z.number().int().positive().optional(),
  mss: z.number().int().positive().optional(),
  speed_duplex: z.string().optional(),
  spoofmac: z.string().optional(),
  blockpriv: z.boolean(),
  blockbogons: z.boolean(),
}).superRefine((data, ctx) => {
  if (data.ipv4_type === 'static') {
    if (!data.ipv4_address) ctx.addIssue({ code: 'custom', message: 'Enter the address', path: ['ipv4_address'] });
    if (!data.ipv4_subnet) ctx.addIssue({ code: 'custom', message: 'Enter the subnet size', path: ['ipv4_subnet'] });
  }
  if (data.ipv6_type === '6rd') {
    if (!data.prefix_6rd) ctx.addIssue({ code: 'custom', message: 'Enter the 6rd prefix', path: ['prefix_6rd'] });
    if (!data.gateway_6rd) ctx.addIssue({ code: 'custom', message: 'Enter the border relay', path: ['gateway_6rd'] });
  }
  if (data.ipv6_type === 'track6' && !data.track6_interface) {
    ctx.addIssue({ code: 'custom', message: 'Choose the interface to track', path: ['track6_interface'] });
  }
});

type FormValues = z.infer<typeof formSchema>;

/**
 * The API refuses a new interface without static addresses while DHCP or DHCPv6 server settings are still stored for
 * the name it gets, left over from an interface that was removed. It has no way to change the DHCPv6 ones.
 */
function isLeftoverDhcpRefusal(error: unknown): boolean {
  const id = (error as { response?: { data?: { response_id?: string } } }).response?.data?.response_id ?? '';
  return id.startsWith('NETWORK_INTERFACE_') && /WHILE_DHCP_(SERVER|RAS)_ENABLED$/.test(id);
}

export function InterfaceConfigPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { enqueueSnackbar } = useSnackbar();
  /** A save that waits for an answer, because it may delete settings the API does not show. */
  const [unconfirmed, setUnconfirmed] = useState<FormValues | null>(null);
  /** A new interface that waits for an answer, because it takes pfSense's anti-lockout rule off WAN. */
  const [lockoutPending, setLockoutPending] = useState<FormValues | null>(null);
  // `/interfaces/new` is a route of its own, without an `:id`.
  const isNew = id === undefined;

  const { data: interfaces, isLoading, error } = useQuery({
    queryKey: ['interfaces'],
    queryFn: fetchInterfaces,
  });

  // Under the `interfaces` key, so saving and applying ask for this again.
  const { data: hasPendingChanges = false } = useQuery({
    queryKey: ['interfaces', 'pending'],
    queryFn: fetchInterfacesPending,
  });

  const existingInterface = interfaces?.find((i) => i.id === id);

  const { data: ports, error: portsError } = useQuery({
    queryKey: ['interfaces', 'available'],
    queryFn: fetchAvailableInterfaces,
    enabled: isNew,
  });
  const freePorts = (ports ?? []).filter((p) => !p.inUseBy);
  const onlyWan = isNew && interfaces?.length === 1;

  // Our own endpoint: the settings the REST API has no field for, or loses on save.
  const optionsQuery = useQuery({ queryKey: interfaceOptionsKey, queryFn: fetchInterfaceOptions, retry: false });
  const withOptions = !!optionsQuery.data;
  const extra = id ? optionsQuery.data?.interfaces[id] : undefined;
  /** Only what was changed here; the rest keeps its stored value. */
  const [optionEdits, setOptionEdits] = useState<Record<string, OptionValue>>({});
  const [mediaEdit, setMediaEdit] = useState<string>();
  const optionValues = { ...extra?.options, ...optionEdits };

  const { control, handleSubmit, reset } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      port: '',
      descr: '',
      // Like the stock GUI, a new assignment starts switched off.
      enable: !isNew,
      ipv4_type: 'none',
      ipv6_type: 'none',
      blockpriv: false,
      blockbogons: false,
    },
  });

  useEffect(() => {
    if (existingInterface) {
      reset({
        descr: existingInterface.descr || '',
        enable: existingInterface.enable,
        ipv4_type: isPppInterface(existingInterface) ? 'none' : (existingInterface.ipv4_type as FormValues['ipv4_type']),
        ipv4_address: existingInterface.ipv4_address,
        ipv4_subnet: existingInterface.ipv4_subnet,
        ipv4_gateway: existingInterface.ipv4_gateway,
        ipv6_type: existingInterface.ipv6_type,
        ipv6_address: existingInterface.ipv6_address,
        ipv6_subnet: existingInterface.ipv6_subnet,
        ipv6_gateway: existingInterface.ipv6_gateway,
        track6_interface: existingInterface.track6_interface,
        track6_prefix_id_hex: existingInterface.track6_prefix_id_hex,
        prefix_6rd: existingInterface.prefix_6rd,
        gateway_6rd: existingInterface.gateway_6rd,
        prefix_6rd_v4plen: existingInterface.prefix_6rd_v4plen,
        mtu: existingInterface.mtu,
        mss: existingInterface.mss,
        speed_duplex: existingInterface.speed_duplex,
        spoofmac: existingInterface.spoofmac,
        blockpriv: existingInterface.blockpriv,
        blockbogons: existingInterface.blockbogons,
      });
    }
  }, [existingInterface, reset]);

  const ipv4Type = useWatch({ control, name: 'ipv4_type' });
  const ipv6Type = useWatch({ control, name: 'ipv6_type' });

  const applyMutation = useApplyChanges({
    endpoint: '/interface/apply',
    invalidateKeys: [['interfaces']],
  });

  const saveMutation = useMutation({
    mutationFn: async (data: FormValues) => {
      if (!withOptions) return updateInterface(existingInterface!, data);
      await saveInterfaceWithOptions({
        id: existingInterface!.id,
        // With a list of speeds, speed and duplex go through `media`.
        base: interfaceChanges(existingInterface!, extra?.media_choices.length
          ? { ...data, speed_duplex: existingInterface!.speed_duplex }
          : data),
        options: optionsFor(data),
        media: mediaEdit,
      });
    },
    onSuccess: () => {
      setOptionEdits({});
      setMediaEdit(undefined);
      void queryClient.invalidateQueries({ queryKey: ['interfaces'] });
      enqueueSnackbar('Interface configuration saved', { variant: 'success' });
    },
    onError: (error: unknown) => {
      enqueueSnackbar(getErrorMessage(error, 'Failed to save interface configuration'), { variant: 'error' });
    },
  });

  /** The prefix ID is always sent for a tracking interface: pfSense needs it to hand out a prefix. */
  const optionsFor = (data: FormValues) =>
    data.ipv6_type === 'track6'
      ? { ...optionEdits, 'track6-prefix-id': optionValues['track6-prefix-id'] ?? '0' }
      : optionEdits;

  /** Why the last assignment was refused, when the fix is something to do on this form. */
  const [dhcpRefusal, setDhcpRefusal] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: async (data: FormValues) => {
      if (!withOptions) return createInterface(data.port ?? '', data);
      const saved = await saveInterfaceWithOptions({
        base: newInterfaceWire(data.port ?? '', data),
        options: optionsFor(data),
      });
      return saved.saved_id;
    },
    onMutate: () => setDhcpRefusal(null),
    onSuccess: (created) => {
      void queryClient.invalidateQueries({ queryKey: ['interfaces'] });
      enqueueSnackbar('Interface assigned', { variant: 'success' });
      navigate(created ? `/interfaces/${created}/edit` : '/interfaces');
    },
    onError: (error: unknown) => {
      const message = getErrorMessage(error, 'Failed to assign interface');
      if (isLeftoverDhcpRefusal(error)) setDhcpRefusal(message);
      else enqueueSnackbar(message, { variant: 'error' });
    },
  });
  const saving = saveMutation.isPending || createMutation.isPending;

  const lost = existingInterface
    ? settingsLostOnSave(existingInterface, { ipv4_type: ipv4Type, ipv6_type: ipv6Type }, withOptions)
    : { certain: [], possible: [] };

  const onSubmit = (data: FormValues) => {
    if (isNew) {
      if (onlyWan) setLockoutPending(data);
      else createMutation.mutate(data);
    } else if (lost.possible.length > 0) setUnconfirmed(data);
    else void saveMutation.mutateAsync(data);
  };

  if (isLoading || optionsQuery.isLoading) {
    return (
      <Box>
        <PageHeader title={isNew ? 'Assign Interface' : 'Edit Interface'} />
        <Card>
          <CardContent>
            <Skeleton variant="text" width="40%" />
            <Skeleton variant="rounded" height={56} sx={{ mt: 2 }} />
            <Skeleton variant="rounded" height={56} sx={{ mt: 2 }} />
          </CardContent>
        </Card>
      </Box>
    );
  }

  if (error) {
    return (
      <Box>
        <PageHeader title={isNew ? 'Assign Interface' : 'Edit Interface'} />
        <Alert severity="error">Failed to load interface data.</Alert>
      </Box>
    );
  }

  if (!isNew && !existingInterface) {
    return (
      <Box>
        <PageHeader title="Edit Interface" />
        <Alert severity="error">Interface not found.</Alert>
      </Box>
    );
  }

  if (existingInterface && isPppInterface(existingInterface)) {
    return (
      <Box>
        <PageHeader
          title={`Edit Interface: ${existingInterface.descr || id}`}
          actions={
            <Button variant="outlined" onClick={() => navigate('/interfaces')}>
              Cancel
            </Button>
          }
        />
        <Alert severity="info">
          This is a {existingInterface.ipv4_type === 'pppoe' ? 'PPPoE' : existingInterface.ipv4_type.toUpperCase()} interface.
          The pfSense REST API cannot edit it, and saving it from here could remove its login settings. Change it in the
          pfSense web interface.
        </Alert>
      </Box>
    );
  }

  // The API stores the tracked prefix ID under a key pfSense does not read, so without our endpoint a new interface is
  // not offered "Track Interface".
  const ipv6Options = ipv6ConfigTypes.filter((t) => !(isNew && !withOptions && t.value === 'track6'));
  const trackable = (interfaces ?? []).filter((i) => i.id !== id && i.ipv6_type !== 'none');

  return (
    <Box>
      <PageHeader
        title={isNew ? 'Assign Interface' : `Edit Interface: ${existingInterface?.descr || id}`}
        actions={
          <Button variant="outlined" onClick={() => navigate('/interfaces')}>
            Cancel
          </Button>
        }
      />

      <Alert severity="warning" sx={{ mb: 3 }}>
        Applying interface changes may cause brief connectivity loss. Ensure you have
        alternative access to the appliance before applying.
      </Alert>

      {portsError && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {getErrorMessage(portsError, 'Failed to load the network ports.')}
        </Alert>
      )}

      {isNew && ports && freePorts.length === 0 && (
        <Alert
          severity="info"
          sx={{ mb: 3 }}
          action={<Button color="inherit" onClick={() => navigate('/interfaces/vlans')}>VLANs</Button>}
        >
          Every network port is assigned already. Add a network card or create a VLAN first.
        </Alert>
      )}

      {optionsQuery.isError && (
        <Alert severity={isMissingEndpoint(optionsQuery.error) ? 'info' : 'warning'} sx={{ mb: 3 }}>
          {isMissingEndpoint(optionsQuery.error)
            ? 'DHCP and DHCPv6 client options, speed and duplex lists and the tracked prefix ID need the companion endpoints of this UI. Run install.sh on the firewall to add them.'
            : 'The additional interface settings could not be loaded.'}
        </Alert>
      )}

      {onlyWan && (
        <Alert severity="error" sx={{ mb: 3 }}>
          WAN is the only interface. As soon as there is a second one, pfSense no longer adds its anti-lockout rule to
          WAN. If you reach this page through WAN, add a WAN firewall rule that allows it first, or you will be locked out.
        </Alert>
      )}

      {lost.certain.length > 0 && (
        <Alert severity="error" sx={{ mb: 3 }}>
          This interface cannot be saved from here, because the pfSense REST API would delete these settings:{' '}
          {lost.certain.join('; ')}. Change it in the pfSense web interface.
        </Alert>
      )}

      {dhcpRefusal && (
        <Alert severity="error" sx={{ mb: 3 }}>
          pfSense refused this assignment: it still has DHCP server settings from an interface that was removed, and the
          new one takes its name. Set IPv4 to Static IPv4 (prefix 30 or less) and IPv6 to Static IPv6, then assign
          again. To assign without addresses, use <Link href="/interfaces_assign.php">Interfaces &gt; Assignments</Link> in
          the pfSense web interface and edit the interface here afterwards.
          <Typography variant="body2" sx={{ mt: 1 }}>
            pfSense said: {dhcpRefusal}
          </Typography>
        </Alert>
      )}

      <PendingChangesBanner
        hasChanges={hasPendingChanges}
        onApply={() => void applyMutation.mutateAsync()}
        isApplying={applyMutation.isPending}
        message="Interface configuration saved. Apply changes to activate."
      />

      <Card>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)}>
            <Stack spacing={3}>
              <Typography variant="h6">General</Typography>

              {isNew && (
                <Controller
                  name="port"
                  control={control}
                  render={({ field }) => (
                    <TextField
                      {...field}
                      value={freePorts.some((p) => p.port === field.value) ? field.value : ''}
                      select
                      label="Network Port"
                      fullWidth
                      required
                      helperText="A port or VLAN that no interface uses yet"
                    >
                      {freePorts.map((p) => (
                        <MenuItem key={p.port} value={p.port}>
                          {p.macaddr ? `${p.port} (${p.macaddr})` : p.port}
                        </MenuItem>
                      ))}
                    </TextField>
                  )}
                />
              )}

              <Controller
                name="descr"
                control={control}
                render={({ field, fieldState }) => (
                  <TextField
                    {...field}
                    label="Description"
                    fullWidth
                    required
                    error={!!fieldState.error}
                    helperText={fieldState.error?.message ?? (isNew ? 'Letters, numbers and underscores' : undefined)}
                  />
                )}
              />

              <Controller
                name="enable"
                control={control}
                render={({ field }) => (
                  <FormControlLabel
                    control={<Switch checked={field.value} onChange={field.onChange} />}
                    label="Enable Interface"
                  />
                )}
              />

              <Divider />

              <Typography variant="h6">IPv4 Configuration</Typography>

              <Controller
                name="ipv4_type"
                control={control}
                render={({ field }) => (
                  <FormControl fullWidth>
                    <InputLabel>IPv4 Configuration Type</InputLabel>
                    <Select {...field} label="IPv4 Configuration Type">
                      {ipv4ConfigTypes.map((t) => (
                        <MenuItem key={t.value} value={t.value}>
                          {t.label}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                )}
              />

              {ipv4Type === 'static' && (
                <>
                  <Controller
                    name="ipv4_address"
                    control={control}
                    render={({ field, fieldState }) => (
                      <TextField
                        {...field}
                        label="IPv4 Address"
                        fullWidth
                        required
                        error={!!fieldState.error}
                        helperText={fieldState.error?.message}
                      />
                    )}
                  />
                  <Controller
                    name="ipv4_subnet"
                    control={control}
                    render={({ field, fieldState }) => (
                      <TextField
                        {...field}
                        value={field.value ?? ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          field.onChange(val === '' ? undefined : Number(val));
                        }}
                        label="Subnet Mask (CIDR)"
                        type="number"
                        fullWidth
                        required
                        slotProps={{ htmlInput: { min: 0, max: 32 } }}
                        error={!!fieldState.error}
                        helperText={fieldState.error?.message}
                      />
                    )}
                  />
                  <Controller
                    name="ipv4_gateway"
                    control={control}
                    render={({ field }) => (
                      <GatewayPicker
                        label="Gateway" family="inet" value={field.value ?? ''} onChange={field.onChange}
                        interfaceId={id} canAdd={existingInterface?.ipv4_type === 'static'}
                      />
                    )}
                  />
                </>
              )}

              <Divider />

              <Typography variant="h6">IPv6 Configuration</Typography>

              <Controller
                name="ipv6_type"
                control={control}
                render={({ field }) => (
                  <FormControl fullWidth>
                    <InputLabel>IPv6 Configuration Type</InputLabel>
                    <Select {...field} label="IPv6 Configuration Type">
                      {ipv6Options.map((t) => (
                        <MenuItem key={t.value} value={t.value}>
                          {t.label}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                )}
              />

              {ipv6Type === 'static' && (
                <>
                  <Controller
                    name="ipv6_address"
                    control={control}
                    render={({ field }) => (
                      <TextField {...field} label="IPv6 Address" fullWidth required />
                    )}
                  />
                  <Controller
                    name="ipv6_subnet"
                    control={control}
                    render={({ field }) => (
                      <TextField
                        {...field}
                        value={field.value ?? ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          field.onChange(val === '' ? undefined : Number(val));
                        }}
                        label="Subnet Mask (CIDR)"
                        type="number"
                        fullWidth
                        required
                        slotProps={{ htmlInput: { min: 0, max: 128 } }}
                      />
                    )}
                  />
                  <Controller
                    name="ipv6_gateway"
                    control={control}
                    render={({ field }) => (
                      <GatewayPicker
                        label="IPv6 Gateway" family="inet6" value={field.value ?? ''} onChange={field.onChange}
                        interfaceId={id} canAdd={existingInterface?.ipv6_type === 'static'}
                      />
                    )}
                  />
                </>
              )}

              {ipv6Type === 'track6' && (
                <>
                  <Controller
                    name="track6_interface"
                    control={control}
                    render={({ field, fieldState }) => (
                      <TextField
                        {...field}
                        value={trackable.some((i) => i.id === field.value) ? field.value : ''}
                        select
                        label="Track IPv6 Interface"
                        fullWidth
                        error={!!fieldState.error}
                        helperText={fieldState.error?.message}
                      >
                        {trackable.map((i) => (
                          <MenuItem key={i.id} value={i.id}>
                            {i.descr || i.id}
                          </MenuItem>
                        ))}
                      </TextField>
                    )}
                  />
                  {!withOptions && (
                    <Controller
                      name="track6_prefix_id_hex"
                      control={control}
                      render={({ field, fieldState }) => (
                        <TextField
                          {...field}
                          value={field.value ?? ''}
                          label="IPv6 Prefix ID (hexadecimal)"
                          placeholder="0"
                          fullWidth
                          error={!!fieldState.error}
                          helperText={fieldState.error?.message}
                        />
                      )}
                    />
                  )}
                </>
              )}

              {ipv6Type === '6rd' && (
                <>
                  {([
                    ['prefix_6rd', '6rd prefix', 'The IPv6 prefix your provider assigned, like 2001:db8::/32'],
                    ['gateway_6rd', '6rd border relay', 'The IPv4 address of the relay of your provider'],
                  ] as const).map(([name, label, hint]) => (
                    <Controller
                      key={name}
                      name={name}
                      control={control}
                      render={({ field, fieldState }) => (
                        <TextField
                          {...field} value={field.value ?? ''} label={label} fullWidth required
                          error={!!fieldState.error} helperText={fieldState.error?.message ?? hint}
                        />
                      )}
                    />
                  ))}
                  <Controller
                    name="prefix_6rd_v4plen"
                    control={control}
                    render={({ field }) => (
                      <TextField
                        {...field}
                        value={field.value ?? ''}
                        onChange={(e) => field.onChange(e.target.value === '' ? undefined : Number(e.target.value))}
                        label="6rd IPv4 prefix length" type="number" fullWidth
                        slotProps={{ htmlInput: { min: 0, max: 32 } }}
                        helperText="0 embeds the whole IPv4 address"
                      />
                    )}
                  />
                </>
              )}

              {withOptions && (
                <InterfaceOptionFields
                  type4={ipv4Type}
                  type6={ipv6Type}
                  values={optionValues}
                  extra={extra}
                  onChange={(key, value) => setOptionEdits((old) => ({ ...old, [key]: value }))}
                />
              )}

              <Divider />

              <Typography variant="h6">Advanced</Typography>

              <Controller
                name="mtu"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    value={field.value ?? ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      field.onChange(val === '' ? undefined : Number(val));
                    }}
                    label="MTU"
                    type="number"
                    fullWidth
                    helperText="Leave blank for default"
                  />
                )}
              />

              <Controller
                name="mss"
                control={control}
                render={({ field }) => (
                  <TextField
                    {...field}
                    value={field.value ?? ''}
                    onChange={(e) => {
                      const val = e.target.value;
                      field.onChange(val === '' ? undefined : Number(val));
                    }}
                    label="MSS"
                    type="number"
                    fullWidth
                    helperText="Leave blank for default"
                  />
                )}
              />

              {extra?.media_choices.length ? (
                <TextField
                  select label="Speed / Duplex" fullWidth value={mediaEdit ?? extra.media}
                  onChange={(e) => setMediaEdit(e.target.value)}
                  slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
                >
                  <MenuItem value="">Default (no preference)</MenuItem>
                  {[...new Set([...(extra.media ? [extra.media] : []), ...extra.media_choices])].map((m) => (
                    <MenuItem key={m} value={m}>{m}</MenuItem>
                  ))}
                </TextField>
              ) : (
                <Controller
                  name="speed_duplex"
                  control={control}
                  render={({ field }) => (
                    <TextField {...field} label="Speed / Duplex" fullWidth helperText="e.g., 1000full, autoselect" />
                  )}
                />
              )}

              <Controller
                name="spoofmac"
                control={control}
                render={({ field }) => (
                  <TextField {...field} label="MAC Address Override" fullWidth placeholder="XX:XX:XX:XX:XX:XX" />
                )}
              />

              <Divider />

              <Typography variant="h6">Security</Typography>

              <Controller
                name="blockpriv"
                control={control}
                render={({ field }) => (
                  <FormControlLabel
                    control={<Switch checked={field.value} onChange={field.onChange} />}
                    label="Block Private Networks"
                  />
                )}
              />

              <Controller
                name="blockbogons"
                control={control}
                render={({ field }) => (
                  <FormControlLabel
                    control={<Switch checked={field.value} onChange={field.onChange} />}
                    label="Block Bogon Networks"
                  />
                )}
              />

              <Divider />

              <Box sx={{ display: 'flex', gap: 2, justifyContent: 'flex-end' }}>
                <Button variant="outlined" onClick={() => navigate('/interfaces')}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="contained"
                  disabled={saving || lost.certain.length > 0 || (isNew && freePorts.length === 0)}
                >
                  {saving ? 'Saving...' : isNew ? 'Assign' : 'Save'}
                </Button>
              </Box>
            </Stack>
          </form>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={lockoutPending !== null}
        title="Assign a second interface?"
        message="pfSense stops adding its anti-lockout rule to WAN. Without your own WAN rule that allows this web interface, you lose access once the firewall reloads its rules."
        confirmLabel="Assign anyway"
        destructive
        onConfirm={() => {
          if (lockoutPending) createMutation.mutate(lockoutPending);
          setLockoutPending(null);
        }}
        onCancel={() => setLockoutPending(null)}
      />

      <ConfirmDialog
        open={unconfirmed !== null}
        title="Save interface?"
        message={`The pfSense REST API cannot show these settings, and saving from here deletes them if they are set: ${lost.possible.join('; ')}. Check them in the pfSense web interface before you save.`}
        confirmLabel="Save anyway"
        destructive
        onConfirm={() => {
          if (unconfirmed) void saveMutation.mutateAsync(unconfirmed);
          setUnconfirmed(null);
        }}
        onCancel={() => setUnconfirmed(null)}
      />
    </Box>
  );
}