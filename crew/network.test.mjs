import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { test } from 'node:test';

test('an outage is logged once, checked again and again, and over when the line is back', async () => {
  const server = createServer((req, res) => res.end());
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  Object.assign(process.env, { LANDING_CREW_PING: `http://127.0.0.1:${port}`, LANDING_CREW_PING_WAIT: '0.1' });
  const { waitForNetwork } = await import('./network.mjs');
  const events = [];
  const log = (event) => events.push(event);
  assert.equal(await waitForNetwork(log), false);
  server.closeAllConnections();
  await new Promise((r) => server.close(r));
  setTimeout(() => server.listen(port, '127.0.0.1'), 500);
  assert.equal(await waitForNetwork(log), true);
  assert.deepEqual(events, ['network.down', 'network.up']);
  server.closeAllConnections();
  server.close();
});
