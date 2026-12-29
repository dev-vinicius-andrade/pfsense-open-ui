import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Paper, Stack, Typography } from '@mui/material';
import { fetchList, packageQueryKeys, runAction, saveSettings, type Item } from '@/api/modules/packageServices';
import { retryUnlessClientError } from '@/api/modules/services';
import { MutationErrorAlert } from '@/components/shared/MutationErrorAlert';
import { SettingsForm } from '@/components/shared/SettingsForm';
import { ObjectSection } from './ObjectSection';
import { SettingsGate } from './SettingsGate';
import { ACCOUNT_KEY, ACME_SERVERS, ACME_SETTINGS, certificateFields, CERTIFICATE_ACTION, DOMAIN, toBody, toValues } from './specs';

const BASE = '/services/acme';
const KEY = packageQueryKeys.acme;
const DELETE = 'Delete this entry? It takes effect at once.';

/** The last issue or renewal of each certificate, as the API reports the ones it started. */
function useRuns(path: string) {
  return useQuery({
    queryKey: [...KEY, path], queryFn: () => fetchList(`${BASE}/${path}`), retry: retryUnlessClientError,
    refetchInterval: (query) => (query.state.data?.data.some((r) => r.status === 'pending') ? 3000 : false),
  });
}

function Certificates({ accounts, onChanged }: { accounts: string[]; onChanged: () => void }) {
  const [selected, setSelected] = useState<number | null>(null);
  const [log, setLog] = useState<{ title: string; text: string } | null>(null);
  const certificates = useQuery({
    queryKey: [...KEY, 'certificates'], queryFn: () => fetchList(`${BASE}/certificates`), retry: retryUnlessClientError,
  });
  const issuances = useRuns('certificate/issuances');
  const renewals = useRuns('certificate/renewals');
  const queryClient = useQueryClient();
  const run = useMutation({
    mutationFn: ({ verb, name }: { verb: 'issue' | 'renew'; name: string }) => runAction(`${BASE}/certificate/${verb}`, { certificate: name }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
  const current = certificates.data?.data.find((c) => c.id === selected);

  const runOf = (runs: Item[] | undefined, name: unknown) => runs?.find((r) => r.certificate === name && r.status);
  const last = (certificate: Item) => {
    const found = [runOf(issuances.data?.data, certificate.name), runOf(renewals.data?.data, certificate.name)]
      .filter((r): r is Item => !!r)
      .sort((a, b) => Number(b.last_updated ?? 0) - Number(a.last_updated ?? 0))[0];
    if (!found) return '-';
    return (
      <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
        {String(found.status)}
        <Button size="small" onClick={() => setLog({ title: String(certificate.name), text: String(found.result_log ?? 'No output yet.') })}>
          Log
        </Button>
      </Box>
    );
  };

  return (
    <>
      <MutationErrorAlert error={run.error} />
      <ObjectSection
        title="Certificates"
        noun="Certificate"
        queryKey={KEY}
        list={`${BASE}/certificates`}
        path={`${BASE}/certificate`}
        fields={certificateFields(accounts)}
        first={{ key: 'a_domainlist', fields: DOMAIN }}
        deleteMessage={DELETE}
        onChanged={onChanged}
        columns={[
          ['Name', (c) => String(c.name)],
          ['Domains', (c) => ((c.a_domainlist ?? []) as Item[]).map((d) => String(d.name)).join(', ')],
          ['Status', (c) => String(c.status)],
          ['Last run', last],
          ['', (c) => (
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              <Button size="small" disabled={run.isPending} onClick={() => run.mutate({ verb: 'issue', name: String(c.name) })}>Issue</Button>
              <Button size="small" disabled={run.isPending} onClick={() => run.mutate({ verb: 'renew', name: String(c.name) })}>Renew</Button>
              <Button size="small" onClick={() => setSelected(c.id)}>Domains and actions</Button>
            </Box>
          )],
        ]}
      />
      {current && (
        <Stack spacing={2} sx={{ pl: 2 }}>
          <Typography variant="subtitle1">Certificate {String(current.name)}</Typography>
          <ObjectSection
            title="Domains" noun="Domain" queryKey={KEY} list={`${BASE}/certificates`} path={`${BASE}/certificate/domain`}
            child={{ key: 'a_domainlist', parentId: current.id }} fields={DOMAIN} deleteMessage={DELETE} onChanged={onChanged}
            columns={[['Domain', (d) => String(d.name)], ['Method', (d) => String(d.method)], ['Status', (d) => String(d.status)]]}
          />
          <ObjectSection
            title="Actions after renewal" noun="Action" queryKey={KEY} list={`${BASE}/certificates`} path={`${BASE}/certificate/action`}
            child={{ key: 'a_actionlist', parentId: current.id }} fields={CERTIFICATE_ACTION} deleteMessage={DELETE} onChanged={onChanged}
            columns={[['Command', (a) => String(a.command)], ['Method', (a) => String(a.method)], ['Status', (a) => String(a.status)]]}
          />
        </Stack>
      )}
      <Dialog open={log !== null} onClose={() => setLog(null)} maxWidth="md" fullWidth>
        <DialogTitle>Last run of {log?.title}</DialogTitle>
        <DialogContent>
          <Box component="pre" sx={{ whiteSpace: 'pre-wrap', fontSize: 12 }}>{log?.text}</Box>
        </DialogContent>
        <DialogActions><Button onClick={() => setLog(null)}>Close</Button></DialogActions>
      </Dialog>
    </>
  );
}

function AccountKeys({ onChanged }: { onChanged: () => void }) {
  const registrations = useRuns('account_key/registrations');
  const queryClient = useQueryClient();
  const register = useMutation({
    mutationFn: (name: string) => runAction(`${BASE}/account_key/register`, { name }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
  return (
    <>
      <MutationErrorAlert error={register.error} />
      <ObjectSection
        title="Account Keys" noun="Account Key" queryKey={KEY} list={`${BASE}/account_keys`} path={`${BASE}/account_key`}
        fields={ACCOUNT_KEY} deleteMessage={DELETE} onChanged={onChanged}
        columns={[
          ['Name', (k) => String(k.name)],
          ['Server', (k) => ACME_SERVERS.find(([v]) => v === k.acmeserver)?.[1] ?? String(k.acmeserver)],
          ['E-mail', (k) => String(k.email || '-')],
          ['Registration', (k) => String(registrations.data?.data.find((r) => r.name === k.name)?.status ?? 'unknown')],
          ['', (k) => (
            <Button size="small" disabled={register.isPending} onClick={() => register.mutate(String(k.name))}>Register</Button>
          )],
        ]}
      />
    </>
  );
}

function Content({ settings, showSettings, showAccountKeys }: {
  settings: Record<string, unknown>; showSettings: boolean; showAccountKeys: boolean;
}) {
  const queryClient = useQueryClient();
  const onChanged = () => void queryClient.invalidateQueries({ queryKey: KEY });
  const accounts = useQuery({
    queryKey: [...KEY, 'accounts'], queryFn: () => fetchList(`${BASE}/account_keys`), retry: retryUnlessClientError,
  });
  return (
    <Stack spacing={2}>
      {showSettings && (
        <Paper sx={{ p: 3 }}>
          <Typography variant="h6">General Settings</Typography>
          <SettingsForm
            fields={ACME_SETTINGS}
            initial={toValues(ACME_SETTINGS, settings)}
            save={(values) => saveSettings(`${BASE}/settings`, toBody(ACME_SETTINGS, values))}
            onSaved={onChanged}
          />
        </Paper>
      )}
      {showAccountKeys && <AccountKeys onChanged={onChanged} />}
      <Certificates accounts={(accounts.data?.data ?? []).map((a) => String(a.name))} onChanged={onChanged} />
    </Stack>
  );
}

/** Services > ACME Certificates. */
export function AcmeSection({ showSettings = true, showAccountKeys = true }: { showSettings?: boolean; showAccountKeys?: boolean }) {
  return (
    <SettingsGate title="ACME" queryKey={KEY} path={`${BASE}/settings`}>
      {(settings) => <Content settings={settings} showSettings={showSettings} showAccountKeys={showAccountKeys} />}
    </SettingsGate>
  );
}
