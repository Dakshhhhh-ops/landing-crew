import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { discordMessage, sendToDiscord } from './discord.mjs';

const summary = { verdict: 'READY FOR REVIEW', committed: 2, refused: 1, deferred: 0, unfinished: 1 };
const boxes = {
  proven: ['- proven one', '- proven two'],
  notProven: ['- not proven one'],
  decisions: ['- decide one'],
};

test('Discord message includes the three boxes, report link and batch total', () => {
  const message = discordMessage({ night: 'night0', summary, boxes, reportUrl: 'https://example.test/report' });
  assert.match(message, /^\*\*READY FOR REVIEW\*\* night0: 2 of 4 batches landed/);
  assert.ok(message.includes('**Proven**\n- proven one'));
  assert.ok(message.includes('**Not proven**\n- not proven one'));
  assert.ok(message.includes('**Your decision**\n- decide one'));
  assert.ok(message.endsWith('https://example.test/report'));
});

test('Discord message lists at most five lines per box and caps the whole message', () => {
  const many = { ...boxes, proven: Array.from({ length: 8 }, (_, i) => `- proven ${i}`) };
  const cutOff = discordMessage({ night: 'night0', summary, boxes: many });
  assert.match(cutOff, /and 3 more/);

  const long = discordMessage({ night: 'night0', summary, boxes, reportUrl: `https://example.test/${'x'.repeat(3000)}` });
  assert.ok(long.length <= 1900);
  assert.ok(long.endsWith('...'));
});

test('sendToDiscord posts without allowed mentions and returns the response status', async () => {
  let received;
  const server = createServer((req, res) => {
    let body = '';
    req.setEncoding('utf8');
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      received = { method: req.method, body: JSON.parse(body) };
      res.writeHead(204).end();
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const { port } = server.address();
    assert.equal(await sendToDiscord(`http://127.0.0.1:${port}/webhook`, 'hello @everyone'), true);
    assert.deepEqual(received, {
      method: 'POST',
      body: { content: 'hello @everyone', allowed_mentions: { parse: [] } },
    });
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});

test('sendToDiscord returns false on an HTTP error and a closed port', async () => {
  let requests = 0;
  const server = createServer((req, res) => {
    requests += 1;
    req.resume();
    res.writeHead(500).end();
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  try {
    assert.equal(await sendToDiscord(`http://127.0.0.1:${port}/webhook`, 'hello'), false);
    assert.equal(requests, 1);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
  assert.equal(await sendToDiscord(`http://127.0.0.1:${port}/webhook`, 'hello'), false);
});
