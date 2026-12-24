import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { Secrets } from '../lib/secrets.mjs';
import { readZip, writeZip } from '../lib/zip.mjs';
import { scrubTrace } from '../lib/browser.mjs';

const PASSWORD = 'c0rrect "horse" & bättery';
const BASIC = Buffer.from(`someone:${PASSWORD}`).toString('base64');
const TOKEN = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ4In0.c2lnbmF0dXJl';

function known() {
  const secrets = new Secrets();
  secrets.addCredentials('someone', PASSWORD);
  return secrets;
}

test('password, encoded credentials and tokens are masked in every spelling', () => {
  const secrets = known();
  const text = [PASSWORD, JSON.stringify({ password: PASSWORD }), encodeURIComponent(PASSWORD), `Authorization: Basic ${BASIC}`, `Bearer ${TOKEN}`, TOKEN].join('\n');
  const masked = secrets.redact(text);
  for (const secret of ['horse', BASIC, TOKEN]) assert.ok(!masked.includes(secret), secret);
  assert.equal(secrets.foundIn(Buffer.from(masked)), false);
});

test('a common word as password is not masked, which would point at it', () => {
  const secrets = new Secrets();
  secrets.addCredentials('admin', 'pfsense');
  assert.equal(secrets.passwordSearchable, false);
  assert.equal(secrets.redact('pfSense UI, pfsense'), 'pfSense UI, pfsense');
  assert.ok(!secrets.redact('{"password":"pfsense"}').includes('pfsense'));
  assert.ok(!secrets.redact(Buffer.from('admin:pfsense').toString('base64')).includes('YWRt'));
});

test('zip files survive a round trip', () => {
  const entries = [{ name: 'a.txt', data: Buffer.from('hello '.repeat(500)) }, { name: 'dir/ü.bin', data: Buffer.from([0, 1, 2, 255]) }, { name: 'empty', data: Buffer.alloc(0) }];
  assert.deepEqual(readZip(writeZip(entries)), entries);
});

test('a trace keeps its actions and pictures, but no network data', () => {
  const secrets = known();
  const trace = writeZip([
    { name: 'trace.network', data: Buffer.from(`{"headers":["Authorization","Bearer ${TOKEN}"]}`) },
    { name: 'trace.trace', data: Buffer.from(`{"type":"before","value":${JSON.stringify(PASSWORD)}}`) },
    { name: 'resources/abc.json', data: Buffer.from('{"privatekey":"x"}') },
    { name: 'resources/shot.jpeg', data: Buffer.from('picture') },
  ]);
  const scrubbed = readZip(scrubTrace(trace, secrets));
  assert.deepEqual(scrubbed.map((e) => e.name), ['trace.network', 'trace.trace', 'resources/shot.jpeg']);
  assert.equal(scrubbed[0].data.length, 0);
  assert.equal(scrubbed[1].data.toString(), '{"type":"before","value":"[redacted]"}');
});

test('files that still hold a secret are deleted, also inside zips', () => {
  const secrets = known();
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'uitest-'));
  try {
    fs.mkdirSync(path.join(dir, 'traces'));
    fs.writeFileSync(path.join(dir, 'fine.md'), 'all good');
    fs.writeFileSync(path.join(dir, 'bad.md'), `x ${PASSWORD} y`);
    fs.writeFileSync(path.join(dir, 'traces', 'bad.zip'), writeZip([{ name: 'a', data: Buffer.from(TOKEN) }]));
    fs.writeFileSync(path.join(dir, 'traces', 'broken.zip'), 'not a zip');
    fs.writeFileSync(path.join(dir, 'traces', 'fine.zip'), writeZip([{ name: 'a', data: Buffer.from('ok') }]));
    assert.deepEqual(secrets.purge(dir).sort(), ['bad.md', path.join('traces', 'bad.zip'), path.join('traces', 'broken.zip')]);
    assert.ok(fs.existsSync(path.join(dir, 'fine.md')) && fs.existsSync(path.join(dir, 'traces', 'fine.zip')));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
