// Finds the TV by asking every host of the subnet for its volume, the same call the remote polls:
// a host that answers it is not just alive, it is controllable.
async function isTv(ip, signal) {
  try {
    const res = await fetch(`http://${ip}:1925/6/audio/volume`, { signal: AbortSignal.any([signal, AbortSignal.timeout(2500)]) });
    return res.ok && Number.isFinite((await res.json()).max);
  } catch { return false; }
}

// subnet: first three octets, e.g. "192.168.0". Resolves to the TV IP or null.
// ponytail: assumes a /24 home network and returns the first TV that answers; add a picker if a second TV shows up.
export async function findTv(subnet) {
  const ctl = new AbortController();
  let host = 0;
  let found = null;
  const worker = async () => {
    while (!found && host < 254) {
      host += 1;
      const ip = `${subnet}.${host}`;
      if (await isTv(ip, ctl.signal)) { found = ip; ctl.abort(); }
    }
  };
  // 64 at a time: about 10 s in the worst case without flooding the phone's Wi-Fi.
  await Promise.all(Array.from({ length: 64 }, worker));
  return found;
}
