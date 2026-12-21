// Zod 3 -> 4 behaviour check for PlayCanvas editor-mcp-server. Sends fixed tool calls through the project's own MCP tools
// and records what the client gets back and what would have been sent to the editor. No editor, network or key is used.
//   node crew/zod-behaviour/run.mjs --save <repo>        once, on Zod 3: freezes zod3.json and its SHA-256
//   node crew/zod-behaviour/run.mjs <repo> <out.json>    compares with it; same output as the other scouts, for night.mjs --scout
import { createHash } from 'node:crypto';
import { existsSync, globSync, readFileSync, writeFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { differences } from '../behaviour/compare.mjs';
import paths from '../paths.cjs';
import { cases } from './cases.mjs';

const BASELINE = fileURLToPath(new URL('zod3.json', import.meta.url));
const LIST_SOURCE = 'src/tools/entity.ts:15'; // the first of the two z.custom() values in a tool input
const sha256 = (text) => createHash('sha256').update(text).digest('hex');

// refused: turned away before the tool ran. wording: refused before and after, only the text differs.
export function kindOf(before, after) {
  if (isDeepStrictEqual(before, after)) return null;
  return before.refused && after.refused ? 'wording' : 'behaviour';
}

async function answers(repo) {
  const load = (file) => import(pathToFileURL(join(repo, file)).href);
  const sdk = (file) => load(`node_modules/@modelcontextprotocol/sdk/dist/esm/${file}`);
  const [{ McpServer }, { Client }, { InMemoryTransport }] = await Promise.all([sdk('server/mcp.js'), sdk('client/index.js'), sdk('inMemory.js')]);
  let sent = [];
  const reply = (isError, text) => ({ ...(isError && { isError }), content: [{ type: 'text', text }] });
  const editor = { // stands in for the browser editor on the other end of the project's WebSocket
    call: (...args) => { sent.push(args); return reply(false, 'ok'); },
    raw: (...args) => { sent.push(args); return Promise.resolve({ data: {} }); },
    fail: (name, message) => reply(true, `${name}: ${message}`),
  };
  const server = new McpServer({ name: 'check', version: '0' });
  for (const file of globSync('src/tools/**/*.ts', { cwd: repo }).sort()) (await load(file)).register?.(server, editor);
  const client = new Client({ name: 'check', version: '0' });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(a), client.connect(b)]);

  const calls = {};
  for (const { id, tool, args } of cases) {
    sent = [];
    const r = await client.callTool({ name: tool, arguments: args }).catch((e) => reply(true, `threw: ${e.message}`));
    calls[id] = { refused: Boolean(r.isError), text: r.content[0].text, sent };
  }
  // what the server tells an AI client about each tool's input
  const { tools, error } = await client.listTools().catch((e) => ({ tools: [], error: e.message }));
  await client.close();
  return {
    zod: JSON.parse(readFileSync(join(repo, 'node_modules/zod/package.json'), 'utf8')).version,
    calls,
    toolSchemas: Object.fromEntries(tools.map((t) => [t.name, t.inputSchema])),
    ...(error && { listError: error }),
  };
}

async function save(repo) {
  if (existsSync(BASELINE)) throw new Error('the baseline is frozen; it is not written twice');
  const text = `${JSON.stringify(await answers(repo), null, 1)}\n`;
  writeFileSync(BASELINE, text);
  writeFileSync(`${BASELINE}.sha256`, `${sha256(text)}  zod3.json\n`);
  console.log(`${cases.length} cases saved, SHA-256 ${sha256(text)}`);
}

async function compare(repo, out) {
  const text = readFileSync(BASELINE, 'utf8').replaceAll('\r\n', '\n'); // git may check it out with Windows line ends
  if (sha256(text) !== readFileSync(`${BASELINE}.sha256`, 'utf8').split(' ')[0]) throw new Error('zod3.json does not match its SHA-256');
  const before = JSON.parse(text);
  const after = JSON.parse(JSON.stringify(await answers(repo)));
  const hits = [];
  const needsHuman = [];
  for (const { id, tool, source, args } of cases) {
    const kind = kindOf(before.calls[id], after.calls[id]);
    if (!kind) continue;
    const d = differences({ result: before.calls[id] }, { result: after.calls[id] });
    const [file, line] = source.split(':');
    const behaviour = { id, kind: 'silent', seerrSource: source, old: d.old, new: d.new };
    if (kind === 'wording') { needsHuman.push({ ...behaviour, decision: 'Still refused, but Zod words the error differently. Keep the old text or accept the new one?' }); continue; }
    hits.push({
      id, file, line: Number(line), symbol: id, behaviour,
      problem: `The MCP tool ${tool} answers differently after the upgrade. Before: ${d.old}. Now: ${d.new}. Make it behave as before. Input: ${JSON.stringify(args)}.`,
    });
  }
  const names = Object.keys(before.toolSchemas);
  if (after.listError) {
    const now = `tools/list fails with "${after.listError}", so a client sees no tools`;
    const [file, line] = LIST_SOURCE.split(':');
    hits.unshift({
      id: 'tool-list', file, line: Number(line), symbol: 'tool-list', behaviour: { id: 'tool-list', kind: 'loud', seerrSource: LIST_SOURCE, old: `${names.length} tools listed`, new: now },
      problem: `The server can no longer list its tools. Before: ${names.length} tools listed. Now: ${now}. Find every schema that cannot be written as JSON Schema and give it one that can, without changing which inputs it accepts.`,
    });
  }
  const changedToolSchemas = after.listError ? null : names.filter((n) => !isDeepStrictEqual(before.toolSchemas[n], after.toolSchemas[n]));
  writeFileSync(out, JSON.stringify({ unit: 'behaviour change', hits, needsHuman, zod: after.zod, answers: after.calls, changedToolSchemas }, null, 2));
  console.log(`zod ${before.zod} -> ${after.zod}: ${cases.length} cases, ${hits.length} to fix, ${needsHuman.length} with new wording only; ${changedToolSchemas ? `${changedToolSchemas.length} of ${names.length} published tool schemas differ` : 'the tool list fails'} -> ${out}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args[0] === '--save') await save(paths.insideProject(args[1]));
  else await compare(...args.map(paths.insideProject));
}
