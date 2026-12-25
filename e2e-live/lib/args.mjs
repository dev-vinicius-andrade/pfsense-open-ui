import os from 'node:os';
import path from 'node:path';

export const DEFAULT_BASE_URL = 'https://10.50.0.70/ui/';

export const HELP = `End-to-end tests against a live pfSense lab box. You run it; the sign-in comes from e2e-live/.env.local or the terminal.

  npm run test:live -- [options]        (or: node e2e-live/run.mjs [options])

  --base-url <url>   UI to test (default ${DEFAULT_BASE_URL})
  --only <area>      run only these areas; repeat or separate with commas (--list shows them)
  --read-only        open every page, change nothing (SSH is not needed)
  --headless         no browser window (default: a window you can watch)
  --slow <ms>        pause between browser actions (default 120, or 0 with --headless)
  --ssh-user <name>  SSH user for reading config.xml (default admin)
  --ssh-key <file>   SSH private key (default ~/.ssh/ssh_id_ed25519)
  --list             list the areas and stop
  --help             this text

The username and password come from e2e-live/.env.local (see .env.example) or are asked in the
terminal. They are never accepted as an option.`;

const VALUE_OPTIONS = new Set(['--base-url', '--only', '--slow', '--ssh-user', '--ssh-key']);
const FLAGS = new Set(['--read-only', '--headless', '--list', '--help']);
const CREDENTIAL_OPTION = /^--?(p|u|pw|pass|passwd|password|user|username|login|token|secret|credentials?)$/i;

export class UsageError extends Error {}

/** Parses argv. Values are never echoed in errors: someone may have typed a password there. */
export function parseArgs(argv) {
  const options = {
    baseUrl: DEFAULT_BASE_URL,
    only: [],
    readOnly: false,
    headless: false,
    slow: undefined,
    sshUser: 'admin',
    sshKey: path.join(os.homedir(), '.ssh', 'ssh_id_ed25519'),
    list: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const [name, ...rest] = argv[i].split('=');
    if (CREDENTIAL_OPTION.test(name)) {
      throw new UsageError('Credentials are not accepted on the command line. Start without them; the terminal asks.');
    }
    if (FLAGS.has(name) && rest.length === 0) {
      if (name === '--read-only') options.readOnly = true;
      if (name === '--headless') options.headless = true;
      if (name === '--list') options.list = true;
      if (name === '--help') options.help = true;
      continue;
    }
    if (!VALUE_OPTIONS.has(name)) throw new UsageError(`Argument ${i + 1} is not a known option. See --help.`);
    const value = rest.length > 0 ? rest.join('=') : argv[(i += 1)];
    if (!value || (rest.length === 0 && value.startsWith('--'))) throw new UsageError(`${name} needs a value.`);
    if (name === '--base-url') options.baseUrl = value;
    if (name === '--only') options.only.push(...value.split(',').map((v) => v.trim()).filter(Boolean));
    if (name === '--ssh-user') options.sshUser = value;
    if (name === '--ssh-key') options.sshKey = value;
    if (name === '--slow') {
      options.slow = Number(value);
      if (!Number.isInteger(options.slow) || options.slow < 0 || options.slow > 10_000) {
        throw new UsageError('--slow needs a number of milliseconds from 0 to 10000.');
      }
    }
  }

  // Both end up as ssh arguments; a leading dash would be read as an ssh option.
  if (!/^[A-Za-z0-9_][A-Za-z0-9_.-]*$/.test(options.sshUser)) throw new UsageError('--ssh-user is not a valid user name.');
  if (options.sshKey.startsWith('-')) throw new UsageError('--ssh-key is not a valid file name.');
  options.slow ??= options.headless ? 0 : 120;
  options.baseUrl = normalizeBaseUrl(options.baseUrl);
  return options;
}

function normalizeBaseUrl(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new UsageError('--base-url is not a valid URL.');
  }
  if (url.username || url.password) throw new UsageError('--base-url must not contain credentials.');
  if (url.protocol !== 'https:' && !isLocalHost(url.hostname)) {
    throw new UsageError('--base-url must be https (plain http would send the password in clear text).');
  }
  if (!['https:', 'http:'].includes(url.protocol)) throw new UsageError('--base-url must be http or https.');
  url.hash = '';
  url.search = '';
  if (!url.pathname.endsWith('/')) url.pathname += '/';
  return url.href;
}

export function isLocalHost(hostname) {
  return ['localhost', '127.0.0.1', '[::1]', '::1'].includes(hostname);
}
