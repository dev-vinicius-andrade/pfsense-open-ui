import { useQuery } from '@tanstack/react-query';
import { Divider, Link, Stack } from '@mui/material';
import { fetchCertificates, systemQueryKeys } from '@/api/modules/system';
import { fetchConsole, fetchWebGui, saveConsole, saveWebGui, type Values } from '@/api/modules/systemSettings';
import { addressAfter } from './addressAfter';
import { always, pick, sw, text, type Option } from './fields';
import { SettingsForm } from './SettingsForm';

export function WebGuiSection({ showHelp }: { showHelp: boolean }) {
  const certificates = useQuery({ queryKey: systemQueryKeys.certificates, queryFn: fetchCertificates });
  const options: Option[] = (certificates.data?.data ?? [])
    .filter((c) => c.type === 'server')
    .map((c) => [c.refid, c.descr]);
  const moved = (_next: unknown, values: Values) =>
    `The web GUI restarts and this page stops answering. Afterwards it is at ${addressAfter(values, window.location)}. ` +
    'Make sure a firewall rule allows that address, or you are locked out.';

  return (
    <Stack spacing={2} divider={<Divider />}>
      <SettingsForm
        id="webgui"
        title="Web GUI"
        showHelp={showHelp}
        load={fetchWebGui}
        fields={[
          pick('protocol', 'Protocol', [['https', 'HTTPS'], ['http', 'HTTP (not encrypted)']], { risk: moved }),
          text('port', 'TCP port', { risk: moved }),
          pick('sslcertref', 'TLS certificate', options, {
            when: (v) => v.protocol === 'https',
            risk: always('The web GUI restarts with this certificate. A certificate your browser rejects can keep you out.'),
          }),
        ]}
        save={async (changes, stored) => {
          await saveWebGui(changes);
          const url = addressAfter({ ...stored, ...changes }, window.location);
          return {
            severity: 'warning',
            notice: <>The web GUI is restarting. Open <Link href={url}>{url}</Link> in a few seconds.</>,
          };
        }}
      />
      <SettingsForm
        id="console"
        title="Console"
        showHelp={showHelp}
        load={fetchConsole}
        fields={[
          sw('passwd_protect_console', 'Password protect the console menu', {
            help: 'Without a password you can no longer recover from a lockout at the console unless you know the admin password.',
            risk: (next) => (next === true
              ? 'The console menu will ask for a password. If you forget it, the console cannot be used to recover.'
              : undefined),
          }),
        ]}
        save={async (changes) => { await saveConsole(changes); }}
      />
    </Stack>
  );
}
