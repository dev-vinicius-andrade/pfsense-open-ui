import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEMO_CREDENTIALS, DemoBackend, bridgeModule } from '../lib/demo.mjs';

const moduleUrl = (source) => `data:text/javascript,${encodeURIComponent(source)}`;

/** The module the page gets instead of the app's mock, with its calls answered by the in-memory pfSense. */
async function bridge(t) {
  const backend = await DemoBackend.create();
  const basic = Buffer.from(`${DEMO_CREDENTIALS.username}:${DEMO_CREDENTIALS.password}`).toString('base64');
  const signIn = await backend.request({ method: 'POST', path: '/api/v2/auth/jwt', headers: { authorization: `Basic ${basic}` } });
  const authorization = `Bearer ${JSON.parse(signIn.body.toString()).data.token}`;
  const paths = [];
  t.mock.method(globalThis, 'fetch', async (path, { method, body }) => {
    paths.push(path);
    const answer = await backend.request({ method, path, headers: { authorization }, body: body && Buffer.from(body) });
    return new Response(answer.body, { status: answer.status });
  });
  const original = moduleUrl('export const mockFetch = async (...args) => ({ original: args });');
  const { mockFetch } = await import(moduleUrl(bridgeModule(original)));
  return { mockFetch, paths };
}

test('the demo bridge reads one entry by its id', async (t) => {
  const { mockFetch } = await bridge(t);
  const { data: rules } = await mockFetch('GET', '/firewall/rules');
  assert.ok(rules.length > 1);
  assert.deepEqual((await mockFetch('GET', '/firewall/rule', { id: 1 })).data, rules[1]);
  await assert.rejects(mockFetch('GET', '/firewall/rule', { id: 999 }), (error) => error.response.status === 404);
});

test('the demo bridge puts the parameters of a GET in the address like axios, and of a write in the body', async (t) => {
  const { mockFetch, paths } = await bridge(t);
  await mockFetch('GET', '/firewall/rules');
  await mockFetch('GET', '/firewall/rules', { limit: 5, search: 'a&b', offset: undefined, sort: null });
  await mockFetch('PATCH', '/firewall/rule', { id: 0, descr: 'renamed' });
  assert.deepEqual(paths, ['/api/v2/firewall/rules', '/api/v2/firewall/rules?limit=5&search=a%26b', '/api/v2/firewall/rule']);
});
