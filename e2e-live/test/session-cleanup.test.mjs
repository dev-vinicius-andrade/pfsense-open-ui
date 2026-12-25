import assert from 'node:assert/strict';
import { X509Certificate, createPrivateKey } from 'node:crypto';
import https from 'node:https';
import { test } from 'node:test';
import { Secrets } from '../lib/secrets.mjs';
import { LabBackend, Session, SignInRefused, readServerCertificate } from '../lib/session.mjs';
import { WriteGuard } from '../lib/guard.mjs';
import { cleanup } from '../lib/cleanup.mjs';
import { LabBox, leftovers } from '../lib/box.mjs';
import { DEMO_CREDENTIALS, DemoBackend } from '../lib/demo.mjs';
import { selfSignedCertificate } from '../lib/pem.mjs';
import { findAll, parseXml } from '../lib/xml.mjs';
import { freeAddress } from '../lib/net.mjs';

const json = (status, value) => ({ status, contentType: 'application/json', body: Buffer.from(JSON.stringify(value)) });
const jwt = (exp) => `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({ exp })).toString('base64url')}.c2ln`;

function fakeBackend({ accept = true } = {}) {
  const backend = { signIns: 0, valid: undefined, seen: [] };
  backend.request = async ({ path, headers }) => {
    if (path === '/api/v2/auth/jwt') {
      backend.signIns += 1;
      if (!accept) return json(401, {});
      backend.valid = jwt(Math.floor(Date.now() / 1000) + 3600 + backend.signIns);
      return json(200, { data: { token: backend.valid } });
    }
    backend.seen.push(headers.authorization);
    return headers.authorization === `Bearer ${backend.valid}` ? json(200, { data: [1] }) : json(401, {});
  };
  return backend;
}
const newSession = (backend) => new Session({ backend, username: 'someone', password: 'long-secret', secrets: new Secrets() });

test('a refused token is renewed once and the call repeated', async () => {
  const backend = fakeBackend();
  const session = newSession(backend);
  assert.deepEqual(await session.list('/x'), [1]);
  backend.valid = 'expired on the server';
  assert.deepEqual(await Promise.all([session.list('/a'), session.list('/b')]), [[1], [1]]);
  assert.equal(backend.signIns, 2, 'calls that fail together share one sign-in');
});

test('a token about to expire is renewed before it is used', async () => {
  const backend = fakeBackend();
  const session = newSession(backend);
  await session.list('/x');
  await session.send({ method: 'GET', path: '/api/v2/x' }, Date.now() + 3_400_000);
  assert.equal(backend.signIns, 2);
});

test('a refused sign-in is never repeated, so pfSense does not lock the address out', async () => {
  const backend = fakeBackend({ accept: false });
  const session = newSession(backend);
  for (let i = 0; i < 3; i += 1) await assert.rejects(session.list('/x'), SignInRefused);
  assert.equal(backend.signIns, 1);
});

test('credentials are not reachable from the session object', () => {
  const session = newSession(fakeBackend());
  assert.ok(!JSON.stringify(session).includes('long-secret'));
  assert.ok(!Object.values(session).some((value) => value === 'long-secret'));
});

test('the lab certificate is pinned: another one is refused before anything is sent', async () => {
  const first = selfSignedCertificate('first');
  const second = selfSignedCertificate('second');
  let requests = 0;
  let certificateInUse = first;
  const start = (port = 0) =>
    new Promise((resolve) => {
      const server = https.createServer({ cert: certificateInUse.certificate, key: certificateInUse.privateKey }, (_, res) => {
        requests += 1;
        res.setHeader('content-type', 'application/json');
        res.end('{"data":"hello"}');
      });
      server.listen(port, '127.0.0.1', () => resolve(server));
    });
  let server = await start();
  const { port } = server.address();
  const url = `https://127.0.0.1:${port}/ui/`;
  const certificate = await readServerCertificate(url);
  assert.equal(certificate.trusted, false);
  assert.equal(certificate.fingerprint, new X509Certificate(first.certificate).fingerprint256);
  const backend = new LabBackend(url, certificate);
  assert.equal((await backend.request({ method: 'GET', path: '/' })).status, 200);
  backend.close();
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));

  certificateInUse = second;
  server = await start(port);
  const again = new LabBackend(url, certificate);
  await assert.rejects(again.request({ method: 'GET', path: '/' }), /certificate/);
  again.close();
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  assert.equal(requests, 1);
});

test('the throwaway certificate is a valid one and fits its key', () => {
  const { certificate, privateKey } = selfSignedCertificate('uitest_cert');
  const parsed = new X509Certificate(certificate);
  assert.equal(parsed.subject, 'CN=uitest_cert');
  assert.ok(parsed.verify(parsed.publicKey) && parsed.checkPrivateKey(createPrivateKey(privateKey)));
  assert.equal(parsed.ca, false);
  const authority = new X509Certificate(selfSignedCertificate('uitest_ca', { authority: true }).certificate);
  assert.ok(authority.ca && authority.verify(authority.publicKey));
});

test('the box is recognised by the certificate in its config.xml', async () => {
  const mine = selfSignedCertificate('lab').certificate;
  const other = selfSignedCertificate('other').certificate;
  const box = new LabBox({ host: '192.0.2.1', user: 'admin', key: 'none' });
  const crt = Buffer.from(mine.replace(/\n/g, '\r\n')).toString('base64');
  box.config = async () => parseXml(`<pfsense><cert><descr>GUI</descr><crt>${crt}</crt></cert></pfsense>`);
  assert.equal(await box.hasCertificate(mine), true);
  assert.equal(await box.hasCertificate(other), false);
});

test('leftovers are found anywhere in config.xml, except in the change log', () => {
  const find = (xml) => leftovers(parseXml(`<pfsense>${xml}</pfsense>`));
  assert.deepEqual(find('<revision><description>deleted uitest_rule</description></revision>'), []);
  assert.deepEqual(find('<aliases><alias><name>uitest_a</name></alias></aliases>'), ['alias']);
  assert.equal(find('<system><something>uitest_x</something></system>').length, 1);
});

test('cleanup removes every test object and nothing else', async () => {
  const backend = await DemoBackend.create();
  const session = new Session({ backend, ...DEMO_CREDENTIALS, secrets: new Secrets() });
  const guard = new WriteGuard({ readOnly: false, fetchList: (path) => session.list(path) });
  const before = backend.renderConfig();
  for (const n of [1, 2]) await session.call('POST', '/firewall/alias', { body: { name: `uitest_${n}`, type: 'host', address: ['192.0.2.1'] } });
  await session.call('POST', '/firewall/rule', { body: { type: 'pass', descr: 'uitest_r', disabled: true, interface: ['lan'], ipprotocol: 'inet', source: 'any', destination: 'any' } });
  await session.call('POST', '/system/certificate', { body: { descr: 'uitest_c', crt: 'x', prv: 'y' } });
  await session.call('POST', '/interface/lagg', { body: { descr: 'uitest_l', members: ['em4'], proto: 'none' } });
  await session.call('POST', '/interface/gre', { body: { descr: 'uitest_g', if: 'opt1', remote_addr: '192.0.2.90', tunnel_local_addr: '198.51.100.1', tunnel_remote_addr: '198.51.100.2' } });
  await session.call('POST', '/interface/group', { body: { ifname: 'uitest_ifgroup' } });
  // The route and the group use the gateway, so they have to go first.
  await session.call('POST', '/routing/gateway', { body: { name: 'uitest_gw', disabled: true, ipprotocol: 'inet', interface: 'wan', gateway: '192.0.2.1' } });
  await session.call('POST', '/routing/static_route', { body: { network: '198.51.100.0/24', gateway: 'uitest_gw', descr: 'uitest_route', disabled: true } });
  await session.call('POST', '/routing/gateway/group', { body: { name: 'uitest_group', priorities: [{ gateway: 'uitest_gw', tier: 1 }] } });
  await session.call('POST', '/system/certificate_authority', { body: { descr: 'uitest_ca', crt: 'x' } });
  const { refid } = (await session.list('/system/certificate_authorities')).find((ca) => ca.descr === 'uitest_ca');
  await session.call('POST', '/vpn/openvpn/client', {
    body: {
      description: 'uitest_c', disable: true, mode: 'p2p_tls', dev_mode: 'tun', protocol: 'UDP4', interface: 'wan', server_addr: '192.0.2.80', server_port: '1194',
      caref: refid, data_ciphers: ['AES-256-GCM'], data_ciphers_fallback: 'AES-256-GCM', digest: 'SHA256',
    },
  });
  const result = await cleanup({ session, guard, box: backend });
  assert.deepEqual(result.problems, []);
  assert.deepEqual(result.removed.slice(-2), ['certificate', 'certificateAuthority']);
  assert.equal(result.removed.length, 12);
  assert.equal(backend.renderConfig(), before);
});

test('the stand-in for the API ignores or refuses what the API does', async () => {
  const session = new Session({ backend: await DemoBackend.create(), ...DEMO_CREDENTIALS, secrets: new Secrets() });
  const refused = (method, path, body) => assert.rejects(session.call(method, path, { body }), { status: 400 });
  await refused('POST', '/services/cron/job', { minute: '0', hour: '0', day_of_month: '1', month: '1', day_of_week: '1', user: 'nobody', command: 'uitest_' });
  await refused('POST', '/interface/vlan', { if: 'em1', tag: '4090' });
  await refused('PATCH', '/user', { name: 'uitest_user', descr: 'x' });
  await refused('POST', '/firewall/nat/port_forward', { descr: 'uitest_f' });
  const alias = await session.call('POST', '/firewall/alias', { body: { name: 'uitest_a', type: 'host', description: 'x' } });
  assert.ok(!('description' in alias));
  const user = await session.call('POST', '/user', { body: { name: 'uitest_u', password: 'made up here' } });
  assert.ok(!('password' in user));
});

test('config.xml is read with entities, CDATA and repeated tags', () => {
  const config = parseXml('<?xml version="1.0"?><pfsense><filter><rule><descr><![CDATA[a & <b>]]></descr><disabled></disabled></rule><rule><descr>x &amp; y</descr><disabled/></rule></filter></pfsense>');
  assert.deepEqual(findAll(config, 'filter/rule/descr').map((n) => n.text), ['a & <b>', 'x & y']);
  assert.equal(findAll(config, 'filter/rule/disabled').length, 2);
  assert.throws(() => parseXml('<a><b></a>'));
});

test('the DHCP test address is outside the pool and unused', () => {
  const subnet = { address: '192.168.1.1', prefix: 24, from: '192.168.1.100', to: '192.168.1.254' };
  assert.equal(freeAddress(subnet), '192.168.1.99');
  assert.equal(freeAddress({ ...subnet, taken: ['192.168.1.99', '192.168.1.98'] }), '192.168.1.97');
});
