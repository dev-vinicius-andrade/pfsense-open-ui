import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  Paper,
  Skeleton,
  TextField,
  Typography,
} from '@mui/material';
import SaveIcon from '@mui/icons-material/Save';
import {
  fetchNtpSettings,
  updateNtpSettings,
  retryUnlessClientError,
  servicesQueryKeys,
  type NtpSettings,
} from '@/api/modules/services';
import { NtpTimeServers } from './companion/NtpTimeServers';

interface NtpTabProps {
  config?: Record<string, unknown>;
}

export function NtpTab({ config }: NtpTabProps = {}) {
  const showTimeServers = (config?.showTimeServers as boolean | undefined) ?? true;
  const queryClient = useQueryClient();

  // --- Queries ---

  const {
    data: settingsData,
    isLoading: settingsLoading,
    isError: settingsError,
    refetch: refetchSettings,
  } = useQuery({
    queryKey: servicesQueryKeys.ntpSettings,
    queryFn: fetchNtpSettings,
    retry: retryUnlessClientError,
  });

  const settings = settingsData?.data;

  // --- Local settings state ---

  const [localSettings, setLocalSettings] = useState<Partial<NtpSettings>>({});

  const handleSettingChange = (field: keyof NtpSettings, value: unknown) => {
    setLocalSettings((prev) => ({ ...prev, [field]: value }));
  };

  // --- Mutations ---

  const saveSettingsMutation = useMutation({
    mutationFn: () => updateNtpSettings(localSettings),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: servicesQueryKeys.ntpSettings });
      setLocalSettings({});
    },
  });

  // --- Render ---

  if (settingsLoading) {
    return (
      <Paper sx={{ p: 3 }}>
        <Skeleton height={48} sx={{ mb: 2 }} />
        <Skeleton height={200} />
      </Paper>
    );
  }

  if (settingsError) {
    return (
      <Paper sx={{ p: 4, textAlign: 'center' }}>
        <Typography color="error" sx={{ mb: 2 }}>
          Failed to load NTP settings.
        </Typography>
        <Button variant="outlined" onClick={() => refetchSettings()}>
          Retry
        </Button>
      </Paper>
    );
  }

  const effectiveSettings = { ...settings, ...localSettings };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* NTP Settings */}
      <Paper sx={{ p: 3 }}>
        <Typography variant="h6" sx={{ mb: 2 }}>
          NTP Settings
        </Typography>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <FormControlLabel
            control={
              <Checkbox
                checked={effectiveSettings?.enable ?? false}
                onChange={(e) => handleSettingChange('enable', e.target.checked)}
              />
            }
            label="Enable NTP Server"
          />
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
            <FormControlLabel
              control={
                <Checkbox
                  checked={effectiveSettings?.stats_graph ?? false}
                  onChange={(e) => handleSettingChange('stats_graph', e.target.checked)}
                />
              }
              label="Stats Graph"
            />
            <FormControlLabel
              control={
                <Checkbox
                  checked={effectiveSettings?.log_peer ?? false}
                  onChange={(e) => handleSettingChange('log_peer', e.target.checked)}
                />
              }
              label="Log Peer"
            />
          </Box>
          <TextField
            type="number"
            label="Orphan Mode Stratum"
            value={effectiveSettings.orphan_stratum || ''}
            placeholder="12"
            onChange={(e) => handleSettingChange('orphan_stratum', e.target.value === '' ? undefined : Number(e.target.value))}
            helperText="1 to 15. Reported when no other clock is reachable. Kiss-o'-death is set per network under NTP ACLs."
            slotProps={{ htmlInput: { min: 1, max: 15 } }}
            sx={{ maxWidth: 420 }}
          />
          <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
            <Button
              variant="contained"
              startIcon={<SaveIcon />}
              onClick={() => saveSettingsMutation.mutate()}
              disabled={saveSettingsMutation.isPending || Object.keys(localSettings).length === 0}
            >
              {saveSettingsMutation.isPending ? 'Saving...' : 'Save Settings'}
            </Button>
          </Box>
        </Box>
      </Paper>

      {showTimeServers && <NtpTimeServers />}
    </Box>
  );
}