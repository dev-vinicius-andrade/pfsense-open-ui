import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { DEFAULT_BASE_URL, UsageError, parseArgs } from '../lib/args.mjs';
import { PromptCancelled, askHidden } from '../lib/prompt.mjs';

test('defaults: lab address, visible browser, full run', () => {
  const options = parseArgs([]);
  assert.equal(options.baseUrl, DEFAULT_BASE_URL);
  assert.equal(options.headless, false);
  assert.equal(options.readOnly, false);
});

test('options are read in both spellings', () => {
  const options = parseArgs(['--only', 'nat,vpn', '--only=system', '--slow=300', '--headless', '--read-only']);
  assert.deepEqual(options.only, ['nat', 'vpn', 'system']);
  assert.equal(options.slow, 300);
  assert.ok(options.headless && options.readOnly);
});

test('credentials on the command line are refused and not repeated', () => {
  for (const argv of [['--password', 'hunter22'], ['--password=hunter22'], ['-p', 'hunter22'], ['--user=hunter22'], ['hunter22'], ['--hunter22']]) {
    assert.throws(() => parseArgs(argv), (error) => error instanceof UsageError && !error.message.includes('hunter22'), argv.join(' '));
  }
});

test('addresses that would expose the password are refused', () => {
  for (const url of ['http://10.50.0.70/ui/', 'https://admin:secret@10.50.0.70/ui/', 'ftp://localhost/', 'nonsense']) {
    assert.throws(() => parseArgs(['--base-url', url]), UsageError, url);
  }
  assert.equal(parseArgs(['--base-url', 'http://localhost:5173/pfsense-open-ui']).baseUrl, 'http://localhost:5173/pfsense-open-ui/');
});

test('ssh arguments cannot smuggle in ssh options', () => {
  assert.throws(() => parseArgs(['--ssh-user', '-oProxyCommand=x']), UsageError);
  assert.throws(() => parseArgs(['--ssh-key=-oProxyCommand=x']), UsageError);
});

function fakeTerminal() {
  const input = Object.assign(new EventEmitter(), { isTTY: true, raw: false, setRawMode(on) { this.raw = on; }, resume() {}, pause() {} });
  const output = { isTTY: true, text: '', write(chunk) { this.text += chunk; } };
  return { input, output };
}

test('hidden prompt shows nothing of what is typed, not even its length', async () => {
  const { input, output } = fakeTerminal();
  const answer = askHidden('Password', input, output);
  assert.equal(input.raw, true);
  for (const chunk of ['hun', 'x', '\u007f', '\u001b[A', 'ter é', '\r']) input.emit('data', Buffer.from(chunk));
  assert.equal(await answer, 'hunter é');
  assert.equal(output.text, 'Password (hidden): \n');
  assert.equal(input.raw, false);
  assert.equal(input.listenerCount('data'), 0);
});

test('Ctrl+C at the prompt cancels', async () => {
  const { input, output } = fakeTerminal();
  const answer = askHidden('Password', input, output);
  input.emit('data', Buffer.from('abc\u0003'));
  await assert.rejects(answer, PromptCancelled);
  assert.equal(input.raw, false);
});

test('without a terminal the program stops, whatever the environment says', () => {
  const run = fileURLToPath(new URL('../run.mjs', import.meta.url));
  // 192.0.2.1 is a documentation address: if this ever tried to connect, nobody would answer.
  const result = spawnSync(process.execPath, [run, '--base-url', 'https://192.0.2.1/ui/'], {
    encoding: 'utf8',
    input: 'admin\nhunter22\n',
    env: { ...process.env, PFSENSE_PASSWORD: 'hunter22', PASSWORD: 'hunter22' },
    timeout: 10_000,
  });
  assert.equal(result.status, 1);
  assert.match(result.stdout, /interactive terminal/);
  assert.ok(!`${result.stdout}${result.stderr}`.includes('hunter22'));
});
