/** System > Update: version, update check, branch and settings, and starting the upgrade. */
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, Card, CardContent, Paper, Stack, Typography } from '@mui/material';
import { applyFirmwareUpdate, fetchSystemVersion, systemQueryKeys } from '@/api/modules/system';
import { readOpenUi, writeOpenUi, type FormValues } from '@/api/modules/openui';
import type { UpdateState } from '@/api/modules/openuiSystem';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { QueryBoundary } from '@/components/shared/QueryBoundary';
import { SettingsForm } from '@/components/shared/SettingsForm';
import type { Field } from '@/components/shared/SpecForm';
import { TypedConfirmDialog } from './TypedConfirmDialog';

const KEY = ['system', 'update'];

function settingsFields(state: UpdateState): Field[] {
  const fields: Field[] = [
    { key: 'branch', label: 'Branch', type: 'select', options: state.branches.map((b) => [b.name, b.description || b.name]) },
    { key: 'disable_check', label: 'Disable the dashboard auto-update check', type: 'check' },
  ];
  if (!state.git) return fields;
  const checks: [string, string][] = [
    ['synconupgrade', 'Sync with a repository before the reboot'], ['minimal', 'Minimal'], ['diff', 'Diff'],
    ['show_files', 'Show files'], ['show_command', 'Show command'], ['dryrun', 'Dry run'],
  ];
  return [
    ...fields,
    { key: 'repositoryurl', label: 'GitSync repository URL' },
    { key: 'gitbranch', label: 'GitSync branch name' },
    ...checks.map(([key, label]): Field => ({ key, label, type: 'check' })),
  ];
}

function initialSettings({ branch, disable_check, gitsync }: UpdateState): FormValues {
  const { branch: gitbranch, ...git } = gitsync;
  return { ...git, gitbranch, branch, disable_check };
}

export function FirmwareTab({ config }: { config?: Record<string, unknown> }) {
  const showSettings = (config?.showBranchSelector as boolean) ?? true;
  const queryClient = useQueryClient();
  const [confirming, setConfirming] = useState(false);
  const version = useQuery({ queryKey: systemQueryKeys.version, queryFn: fetchSystemVersion });
  const state = useQuery({ queryKey: KEY, queryFn: () => readOpenUi<UpdateState>('system/update') });
  const check = useMutation({ mutationFn: () => writeOpenUi<UpdateState>('system/update', { action: 'check' }) });
  const upgrade = useMutation({ mutationFn: applyFirmwareUpdate });
  const result = check.data?.check;

  return (
    <Stack spacing={3}>
      <Card>
        <CardContent>
          <Typography variant="h6" gutterBottom>Current Version</Typography>
          <Typography variant="h4">{version.data?.data.version ?? state.data?.installed_version ?? '-'}</Typography>
          <MutationErrorAlert error={version.error} />
        </CardContent>
      </Card>

      <QueryBoundary query={state} companion>
        {(current) => (
          <>
            <Paper sx={{ p: 3 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                <Typography variant="h6">Available Updates</Typography>
                <Button size="small" variant="outlined" disabled={check.isPending} onClick={() => check.mutate()}>
                  {check.isPending ? 'Checking...' : 'Check for Updates'}
                </Button>
              </Box>
              <MutationErrorAlert error={check.error} sx={{ mb: 1 }} />
              {!result && !check.error && <Typography color="text.secondary">Not checked yet.</Typography>}
              {result && (result.busy || result.error ? (
                <Alert severity="warning">
                  {result.busy ? 'Another update or package operation is running. Try again later.' : `Could not check for updates: ${result.error}`}
                </Alert>
              ) : result.update_available ? (
                <Alert
                  severity="info"
                  action={<Button color="inherit" size="small" disabled={upgrade.isPending || upgrade.isSuccess} onClick={() => setConfirming(true)}>Upgrade</Button>}
                >
                  Version {result.version} is available. Installed: {result.installed_version}.
                </Alert>
              ) : <Alert severity="success">Your system is up to date.</Alert>)}
              <MutationErrorAlert error={upgrade.error} sx={{ mt: 1 }} />
              {upgrade.isSuccess && (
                <Alert severity="success" sx={{ mt: 1 }}>
                  The upgrade has started. The firewall reboots when it is done. Do not power it off.
                </Alert>
              )}
            </Paper>

            {showSettings && (
              <Paper sx={{ p: 3 }}>
                <Typography variant="h6" gutterBottom>Update Settings</Typography>
                <SettingsForm
                  fields={settingsFields(current)}
                  initial={initialSettings(current)}
                  save={(values) => writeOpenUi('system/update', { ...values, action: 'save' })}
                  onSaved={() => {
                    check.reset(); // a result for another branch no longer applies
                    void queryClient.invalidateQueries({ queryKey: KEY });
                  }}
                />
              </Paper>
            )}
          </>
        )}
      </QueryBoundary>

      {confirming && (
        <TypedConfirmDialog
          title="Upgrade the firewall"
          message={`This installs version ${result?.version ?? ''} and reboots the firewall. It cannot be interrupted or undone, and traffic stops during the reboot. Download a configuration backup first.`}
          phrase="UPGRADE"
          confirmLabel="Start upgrade"
          onCancel={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false);
            upgrade.mutate();
          }}
        />
      )}
    </Stack>
  );
}
