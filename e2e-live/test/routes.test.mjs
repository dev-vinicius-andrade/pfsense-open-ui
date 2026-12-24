import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { ROUTES } from '../suites/routes.mjs';

const source = (name) => fs.readFileSync(new URL(`../../src/${name}`, import.meta.url), 'utf8');

test('every route of the app is opened by the suite', () => {
  // Children of `firewall` and `vpn` are written relative to their parent.
  const paths = [...`${source('router/router.tsx')}\n${source('pages/vpn/vpnRoutes.tsx')}`.matchAll(/path: '([^']+)'/g)].map((m) => m[1].replace(/^\//, ''));
  const covered = new Set(ROUTES.flatMap((route) => [route.path, route.pattern ?? route.path]).map((path) => path.replace(/^\//, '').split('?')[0]));
  const missing = paths.filter((path) => path !== 'login' && !['', 'firewall/', 'vpn/'].some((parent) => covered.has(`${parent}${path}`)));
  assert.ok(paths.length > 25);
  assert.deepEqual(missing, []);
});

test('every UI Preferences section is opened', () => {
  const ids = [...source('pages/settings/settingsSections.ts').matchAll(/\{ id: '([^']+)', label/g)].map((m) => m[1]);
  assert.ok(ids.length > 5);
  const covered = ROUTES.map((route) => route.path.split('?tab=')[1]).filter(Boolean);
  assert.deepEqual(ids.filter((id) => !covered.includes(id)), []);
});
