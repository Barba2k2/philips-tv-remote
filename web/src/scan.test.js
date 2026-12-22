import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findTv } from './scan.js';

const mockNetwork = (t, hosts) => t.mock.method(globalThis, 'fetch', async (url) => {
  const reply = hosts[new URL(url).hostname];
  if (!reply) throw new TypeError('Failed to fetch');
  return reply();
});

test('returns the host that answers the TV volume call', async (t) => {
  mockNetwork(t, { '192.168.0.153': () => Response.json({ muted: false, current: 30, min: 0, max: 60 }) });
  assert.equal(await findTv('192.168.0'), '192.168.0.153');
});

test('ignores hosts that answer something else', async (t) => {
  mockNetwork(t, {
    '192.168.0.1': () => new Response('<html>router</html>'),
    '192.168.0.2': () => Response.json({ ok: true }),
    '192.168.0.3': () => new Response('', { status: 404 }),
    '192.168.0.254': () => Response.json({ min: 0, max: 60 }),
  });
  assert.equal(await findTv('192.168.0'), '192.168.0.254');
});

test('returns null after trying the whole subnet', async (t) => {
  const calls = mockNetwork(t, {});
  assert.equal(await findTv('10.0.0'), null);
  assert.equal(calls.mock.callCount(), 254);
});
