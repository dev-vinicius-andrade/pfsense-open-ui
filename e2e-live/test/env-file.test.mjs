import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseEnv, readCredentials } from '../lib/env-file.mjs';

test('keeps # and = inside a password and strips one pair of quotes', () => {
  const values = parseEnv('\uFEFF# note\r\nPFSENSE_USER=someone\r\nPFSENSE_PASSWORD="a#b=c"\r\n');
  assert.deepEqual(values, { PFSENSE_USER: 'someone', PFSENSE_PASSWORD: 'a#b=c' });
});

test('a missing file means: ask in the terminal', async () => {
  assert.equal(await readCredentials(new URL('./no-such-file', import.meta.url)), undefined);
});
