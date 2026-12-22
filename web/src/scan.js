// Finds the TV by asking every host of the subnet for its volume, the same call the remote polls:
// a host that answers it is not just alive, it is controllable.
async function isTv(ip, signal) {
  const ctl = new AbortController();
  const stop = () => ctl.abort();
  const t = setTimeout(stop, 2500);
  signal.addEventListener('abort', stop);
  try {
    const res = await fetch(`http://${ip}:1925/6/audio/volume`, { signal: ctl.signal });
    return res.ok && Number.isFinite((await res.json()).max);
  } catch { return false; } finally { clearTimeout(t); signal.removeEventListener('abort', stop); }
}

// subnet: first three octets, e.g. "192.168.0". Resolves to the TV IP or null.
// ctl: aborted here once the TV answers, or by the caller to give up.
// ponytail: assumes a /24 home network and returns the first TV that answers; add a picker if a second TV shows up.
export async function findTv(subnet, ctl) {
  let host = 0;
  let found = null;
  const worker = async () => {
    while (!ctl.signal.aborted && host < 254) {
      host += 1;
      const ip = `${subnet}.${host}`;
      if (await isTv(ip, ctl.signal)) { found = ip; ctl.abort(); }
    }
  };
  // 64 at a time: about 10 s in the worst case without flooding the phone's Wi-Fi.
  await Promise.all(Array.from({ length: 64 }, worker));
  return found;
}
