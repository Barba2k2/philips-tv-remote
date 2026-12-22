import { test } from 'node:test';
import assert from 'node:assert/strict';

const saved = new Map();
globalThis.localStorage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v) };
globalThis.document = { visibilityState: 'visible', addEventListener() {} };
globalThis.window = { addEventListener() {} };
globalThis.location = { hostname: '192.168.0.119' };
const { conn } = await import('./conn.js');

const savedIp = () => saved.get('controle.tvIp');
// The TV answers only when the returned function is called; every other host hangs until aborted.
const mockSlowTv = (t, tvIp) => {
  let answer;
  t.mock.method(globalThis, 'fetch', (url, { signal }) => new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(signal.reason));
    if (new URL(url).hostname === tvIp) answer = () => resolve(Response.json({ muted: false, current: 30, min: 0, max: 60 }));
  }));
  return () => answer();
};

test('saves the TV found by the scan', async (t) => {
  const answer = mockSlowTv(t, '192.168.0.10');
  const scan = conn.scan();
  answer();
  assert.equal(await scan, '192.168.0.10');
  assert.equal(savedIp(), '192.168.0.10');
});

test('an IP saved by hand during the scan wins over the scan', async (t) => {
  const answer = mockSlowTv(t, '192.168.0.10');
  const scan = conn.scan();
  conn.setIp('192.168.0.77');
  answer();
  assert.equal(await scan, null);
  assert.equal(savedIp(), '192.168.0.77');
});

test('a stopped scan finds nothing and leaves room for a new one', async (t) => {
  const answer = mockSlowTv(t, '192.168.0.10');
  const stopped = conn.scan();
  conn.stopScan();
  const next = conn.scan();
  answer();
  assert.equal(await stopped, null);
  assert.equal(await next, '192.168.0.10');
});
