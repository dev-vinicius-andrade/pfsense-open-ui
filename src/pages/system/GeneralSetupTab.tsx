import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Autocomplete,
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  Paper,
  Stack,
  TextField,
  Typography,
  Alert,
  Switch,
  FormControlLabel,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteIcon from '@mui/icons-material/Delete';
import { useForm, useWatch, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  fetchHostname,
  fetchTimezone,
  fetchDns,
  updateHostname,
  updateTimezone,
  updateDns,
  systemQueryKeys,
} from '@/api/modules/system';
import { TIMEZONE_OPTIONS } from '@/utils/timezones';
import {
  diffGeneralSetup,
  generalSetupSchema,
  EMPTY_GENERAL_SETUP,
  GROUP_FIELDS,
  GROUP_LABELS,
  type GeneralSetupChanges,
  type GeneralSetupFormData,
} from './generalSetupForm';
import { UnsavedChangesGuard } from './UnsavedChangesGuard';
import { GeneralSetupExtras } from './GeneralSetupExtras';
import { fetchSystemGeneral, systemGeneralKey } from '@/api/modules/openuiSystem';

const DNS_SUGGESTIONS = [
  { label: 'Cloudflare', servers: ['1.1.1.1', '1.0.0.1'] },
  { label: 'Google', servers: ['8.8.8.8', '8.8.4.4'] },
  { label: 'Quad9', servers: ['9.9.9.9', '149.112.112.112'] },
  { label: 'OpenDNS', servers: ['208.67.222.222', '208.67.220.220'] },
  { label: 'AdGuard', servers: ['94.140.14.14', '94.140.15.15'] },
] as const;

type SaveGroup = keyof GeneralSetupChanges;

interface GeneralSetupTabProps {
  config?: Record<string, unknown>;
}

export function GeneralSetupTab({ config }: GeneralSetupTabProps) {
  const showHostname = (config?.showHostname as boolean) ?? true;
  const showDomain = (config?.showDomain as boolean) ?? true;
  const showTimezone = (config?.showTimezone as boolean) ?? true;
  const showDNS = (config?.showDNS as boolean) ?? true;
  const queryClient = useQueryClient();

  const hostnameQuery = useQuery({
    queryKey: systemQueryKeys.hostname,
    queryFn: fetchHostname,
  });

  const timezoneQuery = useQuery({
    queryKey: systemQueryKeys.timezone,
    queryFn: fetchTimezone,
  });

  const dnsQuery = useQuery({
    queryKey: systemQueryKeys.dns,
    queryFn: fetchDns,
  });

  // With our own endpoint installed, DNS (with hostname and gateway per server) is edited in `GeneralSetupExtras`.
  const generalQuery = useQuery({ queryKey: systemGeneralKey, queryFn: fetchSystemGeneral, retry: false });
  const [extrasDirty, setExtrasDirty] = useState(false);

  const form = useForm<GeneralSetupFormData>({
    resolver: zodResolver(generalSetupSchema),
    defaultValues: EMPTY_GENERAL_SETUP,
  });
  const { isDirty } = form.formState;
  const dnsServers = useWatch({ control: form.control, name: 'dns_servers' });

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [failed, setFailed] = useState<SaveGroup[]>([]);

  // Load the server values as the saved state. Fields the user is editing keep their edits,
  // so a background refetch never wipes unsaved changes.
  useEffect(() => {
    const host = hostnameQuery.data?.data;
    const tz = timezoneQuery.data?.data;
    const dns = dnsQuery.data?.data;
    if (!host || !tz || !dns) return;
    form.reset(
      {
        hostname: host.hostname ?? '',
        domain: host.domain ?? '',
        timezone: tz.timezone ?? '',
        dns_servers: dns.dns_servers ?? [],
        dns_gateway_override: dns.dns_gateway_override ?? false,
        dns_allow_override: dns.dns_allow_override ?? true,
      },
      { keepDirtyValues: true },
    );
  }, [hostnameQuery.data, timezoneQuery.data, dnsQuery.data, form]);

  const hostnameMutation = useMutation({
    mutationFn: updateHostname,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: systemQueryKeys.hostname });
    },
  });

  const timezoneMutation = useMutation({
    mutationFn: updateTimezone,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: systemQueryKeys.timezone });
    },
  });

  const dnsMutation = useMutation({
    mutationFn: updateDns,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: systemQueryKeys.dns });
    },
  });

  const isLoading = hostnameQuery.isLoading || timezoneQuery.isLoading || dnsQuery.isLoading;
  const isError = hostnameQuery.isError || timezoneQuery.isError || dnsQuery.isError;

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (isError) {
    return (
      <Alert severity="error" sx={{ mt: 2 }}>
        Failed to load system settings. Please try again.
      </Alert>
    );
  }

  const handleSave = async (values: GeneralSetupFormData) => {
    const savedValues = { ...EMPTY_GENERAL_SETUP, ...form.formState.defaultValues } as GeneralSetupFormData;
    const changes = diffGeneralSetup(savedValues, values);
    const requests: [SaveGroup, Promise<unknown>][] = [];
    if (changes.hostname) requests.push(['hostname', hostnameMutation.mutateAsync(changes.hostname)]);
    if (changes.timezone) requests.push(['timezone', timezoneMutation.mutateAsync(changes.timezone)]);
    if (changes.dns) requests.push(['dns', dnsMutation.mutateAsync(changes.dns)]);
    if (requests.length === 0) return;

    setSaving(true);
    setSaved(false);
    const results = await Promise.allSettled(requests.map(([, request]) => request));
    const failedGroups: SaveGroup[] = [];
    results.forEach((result, i) => {
      const group = requests[i][0];
      if (result.status === 'rejected') {
        failedGroups.push(group);
        return;
      }
      // This group is now the saved state; groups that failed stay dirty so they can be retried.
      for (const field of GROUP_FIELDS[group]) {
        form.resetField(field, { defaultValue: values[field] });
      }
    });
    setSaving(false);
    setFailed(failedGroups);
    setSaved(failedGroups.length === 0);
  };

  const handleDiscard = () => {
    form.reset();
    setFailed([]);
    setSaved(false);
  };

  const handleApplySuggestion = (servers: readonly string[]) => {
    form.setValue('dns_servers', [...servers], { shouldDirty: true });
  };

  return (
    <Stack spacing={3}>
    <Stack
      spacing={3}
      component="form"
      noValidate
      aria-label="General setup"
      onSubmit={form.handleSubmit(handleSave)}
    >
      <UnsavedChangesGuard when={isDirty || extrasDirty} />

      {/* Hostname Section */}
      {(showHostname || showDomain) && (
      <Paper sx={{ p: 3 }}>
        <Typography variant="h6" sx={{ mb: 2 }}>
          Hostname
        </Typography>
        <Stack spacing={2}>
          {showHostname && (
          <Controller
            name="hostname"
            control={form.control}
            render={({ field, fieldState }) => (
              <TextField
                {...field}
                label="Hostname"
                error={!!fieldState.error}
                helperText={fieldState.error?.message}
                fullWidth
                size="small"
              />
            )}
          />
          )}
          {showDomain && (
          <Controller
            name="domain"
            control={form.control}
            render={({ field, fieldState }) => (
              <TextField
                {...field}
                label="Domain"
                error={!!fieldState.error}
                helperText={fieldState.error?.message}
                fullWidth
                size="small"
              />
            )}
          />
          )}
        </Stack>
      </Paper>
      )}

      {/* Timezone Section */}
      {showTimezone && (
      <Paper sx={{ p: 3 }}>
        <Typography variant="h6" sx={{ mb: 2 }}>
          Timezone
        </Typography>
        <Controller
          name="timezone"
          control={form.control}
          render={({ field }) => (
            <Autocomplete
              options={TIMEZONE_OPTIONS}
              groupBy={(option) => option.group}
              getOptionLabel={(option) => `${option.group}/${option.label}`}
              value={TIMEZONE_OPTIONS.find((tz) => tz.value === field.value) ?? null}
              onChange={(_e, newValue) => {
                if (newValue) field.onChange(newValue.value);
              }}
              onBlur={field.onBlur}
              disableClearable={!!field.value}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Timezone"
                  placeholder="Search timezones..."
                  size="small"
                />
              )}
              isOptionEqualToValue={(option, value) => option.value === value.value}
              filterOptions={(options, state) => {
                const input = state.inputValue.toLowerCase();
                if (!input) return options;
                return options.filter(
                  (opt) =>
                    opt.label.toLowerCase().includes(input) ||
                    opt.value.toLowerCase().includes(input) ||
                    opt.group.toLowerCase().includes(input),
                );
              }}
              fullWidth
            />
          )}
        />
      </Paper>
      )}

      {/* DNS Section */}
      {showDNS && !generalQuery.data && (
      <Paper sx={{ p: 3 }}>
        <Typography variant="h6" sx={{ mb: 2 }}>
          DNS Settings
        </Typography>
        <Stack spacing={2}>
          <Box>
            <Typography variant="subtitle2" sx={{ mb: 1 }}>
              Suggested DNS Providers
            </Typography>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
              {DNS_SUGGESTIONS.map((suggestion) => (
                <Chip
                  key={suggestion.label}
                  label={suggestion.label}
                  onClick={() => handleApplySuggestion(suggestion.servers)}
                  color="primary"
                  variant="outlined"
                  size="small"
                  clickable
                />
              ))}
            </Box>
          </Box>
          <Box>
            <Typography variant="subtitle2" sx={{ mb: 1 }}>
              DNS Servers
            </Typography>
            <Stack spacing={1}>
              {(dnsServers ?? []).map((server: string, index: number) => (
                <Box key={index} sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                  <TextField
                    label={`DNS Server ${index + 1}`}
                    value={server}
                    onChange={(e) => {
                      const servers = [...(form.getValues('dns_servers') ?? [])];
                      servers[index] = e.target.value;
                      form.setValue('dns_servers', servers, { shouldDirty: true });
                    }}
                    fullWidth
                    size="small"
                    error={!!server && !/^(\d{1,3}\.){3}\d{1,3}$/.test(server)}
                    helperText={server && !/^(\d{1,3}\.){3}\d{1,3}$/.test(server) ? 'Invalid IPv4 address' : undefined}
                  />
                  <IconButton
                    size="small"
                    color="error"
                    onClick={() => {
                      const servers = (form.getValues('dns_servers') ?? []).filter((_: string, i: number) => i !== index);
                      form.setValue('dns_servers', servers, { shouldDirty: true });
                    }}
                    aria-label={`Remove DNS server ${index + 1}`}
                  >
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </Box>
              ))}
              <Button
                startIcon={<AddIcon />}
                variant="outlined"
                size="small"
                onClick={() => {
                  const servers = [...(form.getValues('dns_servers') ?? []), ''];
                  form.setValue('dns_servers', servers, { shouldDirty: true });
                }}
                sx={{ alignSelf: 'flex-start' }}
              >
                Add DNS Server
              </Button>
            </Stack>
          </Box>
          <Controller
            name="dns_gateway_override"
            control={form.control}
            render={({ field }) => (
              <FormControlLabel
                control={<Switch checked={field.value} onChange={field.onChange} />}
                label="Do not use the local DNS service (Unbound/DNS Forwarder)"
              />
            )}
          />
          <Controller
            name="dns_allow_override"
            control={form.control}
            render={({ field }) => (
              <FormControlLabel
                control={<Switch checked={field.value} onChange={field.onChange} />}
                label="Allow DNS server list to be overridden by DHCP/PPP on WAN"
              />
            )}
          />
        </Stack>
      </Paper>
      )}

      {/* One Save for the whole card: only the changed fields are sent. */}
      <Stack spacing={1}>
        {failed.length > 0 && (
          <Alert severity="error">
            Not saved: {failed.map((group) => GROUP_LABELS[group]).join(', ')}. Your changes are kept; try again.
          </Alert>
        )}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          <Button type="submit" variant="contained" disabled={!isDirty || saving}>
            {saving ? 'Saving...' : 'Save'}
          </Button>
          <Button type="button" variant="text" onClick={handleDiscard} disabled={!isDirty || saving}>
            Discard changes
          </Button>
          {isDirty && !saving && (
            <Typography variant="body2" role="status" sx={{ color: 'warning.main' }}>
              Unsaved changes
            </Typography>
          )}
          {!isDirty && saved && (
            <Typography variant="body2" role="status" sx={{ color: 'success.main' }}>
              Saved
            </Typography>
          )}
        </Box>
      </Stack>
    </Stack>
    <GeneralSetupExtras query={generalQuery} showDns={showDNS} onDirtyChange={setExtrasDirty} />
    </Stack>
  );
}
