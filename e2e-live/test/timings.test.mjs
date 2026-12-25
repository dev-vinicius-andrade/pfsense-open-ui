import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarizeTimings } from '../lib/timings.mjs';

test('groups calls by request and puts the slowest first', () => {
  const call = (path, ms) => ({ method: 'GET', path, ms });
  assert.deepEqual(summarizeTimings([call('/a', 10), call('/b', 900), call('/a', 30), call('/a', 20)]), [
    { request: 'GET /b', count: 1, median: 900, max: 900 },
    { request: 'GET /a', count: 3, median: 20, max: 30 },
  ]);
});
