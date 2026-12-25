import './lib/quiet.mjs';
import { HELP, UsageError, isLocalHost, parseArgs } from './lib/args.mjs';
import { PromptCancelled, askHidden, askYes, isInteractive } from './lib/prompt.mjs';
import { readCredentials } from './lib/env-file.mjs';
import { Secrets } from './lib/secrets.mjs';
import { LabBackend, Session, SignInRefused, readServerCertificate } from './lib/session.mjs';
import { LabBox } from './lib/box.mjs';
import { DEMO_CREDENTIALS, DemoBackend, isDemoBuild } from './lib/demo.mjs';
import { testRun } from './lib/runner.mjs';
import * as routes from './suites/routes.mjs';
import * as firewall from './suites/firewall.mjs';
import * as nat from './suites/nat.mjs';
import * as interfaces from './suites/interfaces.mjs';
import * as routing from './suites/routing.mjs';
import * as services from './suites/services.mjs';
import * as system from './suites/system.mjs';
import * as vpn from './suites/vpn.mjs';
import * as preferences from './suites/preferences.mjs';

const SUITES = [routes, firewall, nat, interfaces, routing, services, system, vpn, preferences];

const say = (text = '') => process.stdout.write(`${text}\n`);

/** Something the user has to sort out before anything can run; printed without a stack. */
class Stop extends Error {}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) return say(HELP);
  if (options.list) return say(SUITES.map((s) => `${s.id.padEnd(12)} ${s.title}`).join('\n'));
  const unknown = options.only.filter((name) => !SUITES.some((s) => s.id === name));
  if (unknown.length > 0) throw new UsageError(`--only knows these areas: ${SUITES.map((s) => s.id).join(', ')}`);
  const suites = SUITES.filter((s) => options.only.length === 0 || options.only.includes(s.id));

  const local = isLocalHost(new URL(options.baseUrl).hostname);
  // Before any connection: without a terminal there is nobody to type the password or to watch.
  if (!local && !isInteractive()) {
    throw new Stop('This needs an interactive terminal: it asks for the pfSense sign-in unless e2e-live/.env.local holds it.');
  }
  if (local && !(await isDemoBuild(options.baseUrl))) {
    throw new Stop('A local address is only accepted when it serves the demo build. Start it with: VITE_DEMO_MODE=true npx vite');
  }

  const secrets = new Secrets();
  const target = local ? await demoTarget() : await labTarget(options);
  const session = new Session({ backend: target.backend, ...target.credentials, secrets });
  secrets.addCredentials(target.credentials.username, target.credentials.password);
  target.credentials = undefined;
  try {
    return await testRun({ options, suites, target, session, secrets, demo: local });
  } finally {
    session.forget();
    target.backend.close();
  }
}

async function demoTarget() {
  say('Local demo build: demo sign-in, and an in-memory firewall. This tries out the suite, not pfSense.');
  const backend = await DemoBackend.create();
  return { backend, box: backend, credentials: { ...DEMO_CREDENTIALS }, notes: ['Ran against the local demo with an in-memory firewall, so it says nothing about a real pfSense.'] };
}

/** Finds out who answers at the address before anybody types a password. */
async function labTarget(options) {
  const { hostname, host } = new URL(options.baseUrl);
  const certificate = await readServerCertificate(options.baseUrl).catch((error) => {
    throw new Stop(`${host} does not answer: ${error.message}`);
  });
  const box = new LabBox({ host: hostname.replace(/^\[|\]$/g, ''), user: options.sshUser, key: options.sshKey });
  let verified = false;
  let sshProblem;
  try {
    verified = await box.hasCertificate(certificate.pem);
  } catch (error) {
    sshProblem = error.message;
  }
  if (sshProblem && !options.readOnly) {
    throw new Stop(`Writes are checked over SSH, and that does not work: ${sshProblem}\nFix the SSH access, or use --read-only to only look at the pages.`);
  }

  say(`\nFirewall:     ${options.baseUrl}`);
  say(`Certificate:  SHA-256 ${certificate.fingerprint}`);
  if (verified) say('              found in the config.xml of the box (read over SSH), so this is the box');
  else if (certificate.trusted) say('              trusted by this computer');
  else if (!(await askYes('              It is self-signed and could not be matched with the box. Is this the right firewall?'))) throw new Stop('Stopped before asking for a password.');
  say(options.readOnly ? 'Mode:         read-only, nothing is changed\n' : 'Mode:         creates, edits and deletes test objects named uitest_...\n');

  const saved = await readCredentials();
  if (saved) say('Sign-in:      read from e2e-live/.env.local');
  const username = saved?.username ?? (await askHidden('Username'));
  const password = saved?.password ?? (await askHidden('Password'));
  if (!username || !password) throw new Stop('No username or password was entered.');
  return { backend: new LabBackend(options.baseUrl, certificate), box: sshProblem ? undefined : box, certificate, credentials: { username, password }, notes: [] };
}

// Closing the browser in the middle of a test leaves Playwright calls behind that nobody waits for.
process.on('unhandledRejection', () => undefined);

main().catch((error) => {
  const expected = error instanceof Stop || error instanceof UsageError || error instanceof PromptCancelled || error instanceof SignInRefused;
  say(expected ? error.message : `Unexpected error: ${error.message}`);
  process.exitCode = 1;
});
