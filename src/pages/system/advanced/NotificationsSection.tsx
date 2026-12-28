import { Button, Divider, Stack } from '@mui/material';
import { advanced, fetchEmail, saveEmail, type NotificationTest } from '@/api/modules/systemSettings';
import { inSection, num, pick, secret, sw, text, type Field, type Option } from './fields';
import { SettingsForm, type Saved } from './SettingsForm';

const login = (v: Record<string, unknown>) => v.authentication_mechanism === 'LOGIN';

const EMAIL_FIELDS: Field[] = [
  sw('disable', 'Disable e-mail notifications'),
  text('ipaddress', 'Mail server'),
  text('port', 'Port'),
  num('timeout', 'Connection timeout (seconds)', { numeric: true }),
  sw('ssl', 'Secure connection (SSL/TLS)'),
  sw('sslvalidate', 'Validate the server certificate'),
  text('fromaddress', 'Sender address'),
  text('notifyemailaddress', 'Send notifications to'),
  pick('authentication_mechanism', 'Authentication', [['PLAIN', 'PLAIN'], ['LOGIN', 'LOGIN']]),
  text('username', 'User name', { help: 'Required with LOGIN.', when: login }),
  secret('password', 'Password', { help: 'Required with LOGIN.', when: login }),
];

const SOUNDS = [
  'devicedefault', 'pushover', 'bike', 'bugle', 'cashregister', 'classical', 'cosmic', 'falling', 'gamelan', 'incoming',
  'intermission', 'magic', 'mechanical', 'pianobar', 'siren', 'spacealarm', 'tugboat', 'alien', 'climb', 'persistent',
  'echo', 'updown', 'vibrate', 'none',
].map((v): Option => [v, v]);

const OTHER_FIELDS: Field[] = [
  ...inSection('Certificate expiry', [
    sw('cert_enable_notify', 'Warn about expiring certificates'),
    sw('revoked_cert_ignore_notify', 'Ignore revoked certificates'),
    num('certexpiredays', 'Warn this many days ahead'),
  ]),
  ...inSection('Sounds', [sw('consolebell', 'Console bell'), sw('disablebeep', 'Disable startup and shutdown beeps')]),
  ...inSection('Telegram', [sw('enable_telegram', 'Telegram notifications'), secret('api', 'Bot API key'), text('chatid', 'Chat ID')]),
  ...inSection('Pushover', [
    sw('enable_pushover', 'Pushover notifications'),
    secret('pushoverapikey', 'API key'),
    secret('pushoveruserkey', 'User key'),
    pick('pushoversound', 'Sound', SOUNDS),
    pick('pushoverpriority', 'Priority', [['-2', 'Lowest'], ['-1', 'Low'], ['0', 'Normal'], ['1', 'High'], ['2', 'Emergency']]),
    num('pushoverretry', 'Retry every (seconds)', { when: (v) => v.pushoverpriority === '2' }),
    num('pushoverexpire', 'Stop retrying after (seconds)', { when: (v) => v.pushoverpriority === '2' }),
  ]),
  ...inSection('Slack', [sw('enable_slack', 'Slack notifications'), secret('slack_api', 'API key'), text('slack_channel', 'Channel')]),
];

const TESTS: [NotificationTest, string][] = [['smtp', 'e-mail'], ['telegram', 'Telegram'], ['pushover', 'Pushover'], ['slack', 'Slack']];

async function sendTest(service: NotificationTest): Promise<Saved> {
  const { test } = await advanced('notifications', undefined, service);
  return { severity: test?.ok ? 'success' : 'error', notice: test?.message ?? 'The firewall did not answer the test.' };
}

export function NotificationsSection({ showHelp }: { showHelp: boolean }) {
  return (
    <Stack spacing={2} divider={<Divider />}>
      <SettingsForm
        id="email"
        title="E-mail (SMTP)"
        fields={EMAIL_FIELDS}
        showHelp={showHelp}
        load={fetchEmail}
        save={async (changes) => { await saveEmail(changes); }}
      />
      <SettingsForm
        id="notifications"
        title="Other notifications"
        companion
        fields={OTHER_FIELDS}
        showHelp={showHelp}
        load={async () => (await advanced('notifications')).values}
        save={async (changes) => { await advanced('notifications', changes); }}
        actions={(busy, run) => TESTS.map(([service, label]) => (
          <Button key={service} disabled={busy} onClick={() => run(() => sendTest(service))}>Test {label}</Button>
        ))}
      />
    </Stack>
  );
}
