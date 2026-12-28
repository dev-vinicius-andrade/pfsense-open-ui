import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Alert, Box, Button, CircularProgress, FormControlLabel, FormHelperText, MenuItem, Paper, Stack, Switch, TextField,
} from '@mui/material';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import {
  fetchUserSettings, isMissingEndpoint, saveUserSettings, testAuthServer, userSettingsKey,
  type UserManagerSettingsValues, type UserManagerState,
} from '@/api/modules/openuiSystem';

const HASH_LABELS: Record<string, string> = { bcrypt: 'bcrypt (Blowfish)', sha512: 'SHA-512' };

const wholeUpTo = (value: string, max: number) => value === '' || (/^\d+$/.test(value) && Number(value) <= max);

function SettingsForm({ state }: { state: UserManagerState }) {
  const queryClient = useQueryClient();
  const [edits, setEdits] = useState<Partial<UserManagerSettingsValues>>({});
  const [confirming, setConfirming] = useState(false);
  const values: UserManagerSettingsValues = {
    session_timeout: state.session_timeout,
    authmode: state.authmode,
    pwhash: state.pwhash,
    shellauth: state.shellauth,
    auth_refresh_time: state.auth_refresh_time,
    ...edits,
  };
  const set = (change: Partial<UserManagerSettingsValues>) => setEdits((old) => ({ ...old, ...change }));

  const save = useMutation({
    mutationFn: saveUserSettings,
    onSuccess: (next) => {
      queryClient.setQueryData(userSettingsKey, next);
      setEdits({});
    },
  });
  const test = useMutation({ mutationFn: testAuthServer });

  const timeoutOk = wholeUpTo(values.session_timeout, 525600);
  const refreshOk = wholeUpTo(values.auth_refresh_time, 3600);
  const isLdap = state.servers.find((s) => s.name === values.authmode)?.type === 'ldap';
  const result = test.data?.test;

  return (
    <Paper sx={{ p: 3 }}>
      <Stack spacing={2}>
        <MutationErrorAlert error={save.error ?? test.error} />
        <TextField
          label="Session timeout (minutes)" size="small" value={values.session_timeout}
          onChange={(e) => set({ session_timeout: e.target.value })} error={!timeoutOk}
          helperText="Empty: 4 hours. 0 never expires idle sessions, which is a security risk."
        />
        <TextField
          select label="Authentication Server" size="small" value={values.authmode}
          onChange={(e) => set({ authmode: e.target.value })}
        >
          {state.servers.map((s) => <MenuItem key={s.name} value={s.name}>{s.name}</MenuItem>)}
        </TextField>
        {isLdap && (
          <Box>
            <Button variant="outlined" size="small" disabled={test.isPending} onClick={() => test.mutate(values.authmode)}>
              {test.isPending ? 'Testing...' : 'Test LDAP server'}
            </Button>
          </Box>
        )}
        {result && (
          <Alert severity={result.bind ? 'success' : 'error'}>
            Connection: {result.connection ? 'OK' : 'failed'}. Bind: {result.bind ? 'OK' : 'failed'}.
            {result.units.length > 0 && ` Organizational units: ${result.units.join('; ')}`}
          </Alert>
        )}
        <TextField
          select label="Password Hash Algorithm" size="small" value={values.pwhash}
          onChange={(e) => set({ pwhash: e.target.value })}
        >
          {state.hash_types.map((h) => <MenuItem key={h} value={h}>{HASH_LABELS[h] ?? h}</MenuItem>)}
        </TextField>
        <Box>
          <FormControlLabel
            control={<Switch checked={values.shellauth} onChange={(e) => set({ shellauth: e.target.checked })} />}
            label="Use the authentication server for shell (console and SSH) sign-in"
          />
          <FormHelperText>A local user with the needed privileges must exist for RADIUS sign-ins.</FormHelperText>
        </Box>
        <TextField
          label="Authentication refresh time (seconds)" size="small" value={values.auth_refresh_time}
          onChange={(e) => set({ auth_refresh_time: e.target.value })} error={!refreshOk}
          helperText="How long authentication results are cached. Empty: 30. At most 3600."
        />
        <Box>
          <Button
            variant="contained"
            disabled={save.isPending || Object.keys(edits).length === 0 || !timeoutOk || !refreshOk}
            onClick={() => {
              if (values.authmode !== state.authmode) setConfirming(true);
              else save.mutate(values);
            }}
          >
            {save.isPending ? 'Saving...' : 'Save settings'}
          </Button>
        </Box>
      </Stack>
      <ConfirmDialog
        open={confirming}
        title="Change the authentication server?"
        message={`Sign-ins will be checked by "${values.authmode}". Make sure it works and that your account exists there, or you may not be able to sign in again.`}
        confirmLabel="Change"
        destructive
        onConfirm={() => {
          setConfirming(false);
          save.mutate(values);
        }}
        onCancel={() => setConfirming(false)}
      />
    </Paper>
  );
}

/** System > User Manager > Settings. */
export function UserManagerSettings() {
  const query = useQuery({ queryKey: userSettingsKey, queryFn: fetchUserSettings, retry: false });
  if (query.isLoading) return <CircularProgress />;
  if (query.isError || !query.data) {
    return (
      <Alert severity={isMissingEndpoint(query.error) ? 'info' : 'error'}>
        {isMissingEndpoint(query.error)
          ? 'These settings need the companion endpoints of this UI. Run install.sh on the firewall to add them.'
          : 'Failed to load the user manager settings.'}
      </Alert>
    );
  }
  return <SettingsForm state={query.data} />;
}
