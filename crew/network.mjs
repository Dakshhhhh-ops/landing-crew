// Is the internet there? After a failed model call, push or scan the crew looks every 30 seconds and goes on when it is back.
const urls = () => (process.env.LANDING_CREW_PING ?? 'https://github.com https://sonarcloud.io').split(' ');
const EVERY = Number(process.env.LANDING_CREW_PING_WAIT ?? 30) * 1000;

async function online() {
  for (const url of urls()) {
    try { await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(10_000) }); return true; } catch { /* try the next one */ }
  }
  return false;
}

// Returns true when it had to wait. log gets 'network.down' once and 'network.up' once.
export async function waitForNetwork(log) {
  if (await online()) return false;
  const since = Date.now();
  log('network.down', { checking: `every ${EVERY / 1000} s` });
  do await new Promise((r) => setTimeout(r, EVERY)); while (!await online());
  log('network.up', { downSeconds: Math.round((Date.now() - since) / 1000) });
  return true;
}
