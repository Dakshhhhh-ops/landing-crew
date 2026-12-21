// The Skeptic: a second, read-only Tirion session tries to break a finished change with requests nobody wrote for it.
// It only proposes. This file sends each proposal to the app before and after the change, and the answers decide.
// Usage: node --env-file=<keys> crew/behaviour/skeptic.mjs <repo before> <repo after> <diff file> <out.json> [--model <free model>] [--requests <saved proposals.json>]
import { execFile, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import paths from '../paths.cjs';
import { classify as tirionOutcome, routesOf } from '../providers.mjs';
import { classify, differences, normalise } from './compare.mjs';

const here = fileURLToPath(new URL('.', import.meta.url));
const MAX = 12;

// The model's answer is untrusted text: keep only short lists of plain API requests.
export function readProposals(text) {
  const start = text.indexOf('[');
  const end = text.lastIndexOf(']');
  if (start < 0 || end < start) throw new Error('the Skeptic gave no list');
  const good = (r) => r && ['GET', 'POST', 'PUT', 'DELETE'].includes(r.method) && /^\/[\w\-/?=&.%]*$/.test(r.url) && [1, 2, 3].includes(r.user ?? 1);
  const all = JSON.parse(text.slice(start, end + 1));
  const proposals = all.filter((p) => Array.isArray(p?.requests) && p.requests.length > 0 && p.requests.length <= 3 && p.requests.every(good)).slice(0, MAX)
    .map((p, i) => ({ id: `skeptic-${i + 1}`, why: String(p.why ?? '').slice(0, 300), requests: p.requests.map(({ method, url, body, user = 1 }) => ({ method, url, body, user })) }));
  return { proposals, refused: all.length - proposals.length };
}

// An attempt the app already refused before the change, and still refuses, tested nothing behind that refusal.
export const refusedBefore = (answer) => !answer.error && answer.result.every((r) => r.status >= 400);

// Smallest counterexample first: fewest requests, then shortest.
export function counterexamples(proposals, before, after) {
  return proposals.map((p) => {
    const [old, now] = [before[p.id], after[p.id]];
    return { ...p, ...classify({ production: old, old, new: now, patched: now }), ...(({ old: was, new: is }) => ({ before: was, after: is }))(differences(old, now)) };
  }).filter((p) => !p.same)
    .sort((a, b) => a.requests.length - b.requests.length || JSON.stringify(a.requests).length - JSON.stringify(b.requests).length)
    .map(({ id, why, requests, kind, before: was, after: is }) => ({ id, why, requests, kind, before: was, after: is }));
}

const question = (diff, seed) => `You are the Skeptic. Another agent changed the code of a web API and says that it still behaves as before. Try to prove that wrong.

Do not edit any file and do not run any command. You may read files. Answer with a JSON list only, 8 to ${MAX} entries that try different things:
[{"why": "<what could be different>", "requests": [{"method": "POST", "url": "/issue/1/comment", "body": {}, "user": 2}]}]

- Each entry is one attempt on a fresh database: 1 to 3 requests, sent in order. Fewer is better.
- url starts after /api/v1. user is who sends it: 1 is the admin, 2 and 3 are normal users. Leave body out when there is none.
- Users 2 and 3 are allowed very little. When a route needs a permission, let the admin give it first: POST /user/3/settings/permissions with {"permissions": <number>}; the numbers are in server/lib/permissions.ts. Read the changed route to see which one it needs.
- Aim at the changed lines: wrong or missing input, somebody who may not do this, empty and duplicate rows, paging, deleted parents. A request that also failed before the change is no proof.

The database is filled like this before every attempt:
${seed}

The change:
${diff}
`;

function ask(repo, prompt, model) {
  const [route] = routesOf({ models: [model] });
  const out = mkdtempSync(join(here, '../../work/skeptic-'));
  const result = join(out, 'tirion.json');
  const { SONAR_TOKEN: _sonar, OPENAI_API_KEY: _openai, ...env } = process.env;
  // the night's TIRION_CMD: "|" separates a program from its leading args
  const [cmd, ...pre] = (process.env.TIRION_CMD ?? process.env.TIRION ?? 'tirion').split('|');
  const r = spawnSync(cmd, [...pre, '--prompt', '-', '--mode', 'ask', '--prompt-permission-mode', 'fail-on-ask', '--format', 'result-json', '--result-file', result,
    '--timeout', '600', '--max-model-requests', '12', '--no-subagents', '--no-memory-auto-save', ...route.args], { cwd: repo, input: prompt, env: { ...env, TIRION_ROUTING_ENABLED: 'false', ...route.env }, encoding: 'utf8', timeout: 660_000, maxBuffer: 1 << 28 });
  const res = existsSync(result) ? JSON.parse(readFileSync(result, 'utf8')) : {};
  rmSync(out, { recursive: true, force: true, maxRetries: 5 });
  if (!res.final_text) throw new Error(`the Skeptic did not answer (${tirionOutcome(r, res).outcome}): ${(r.error?.message ?? r.stderr ?? '').slice(-500)}`);
  return { session: res.session_id, model, text: res.final_text };
}

async function answers(variant, repo, requests, tmp) {
  const out = join(tmp, `${variant}.json`);
  const config = join(tmp, variant);
  mkdirSync(config);
  const stderr = await new Promise((done) => {
    execFile(process.execPath, ['--no-warnings', join(here, 'child.cjs'), variant, repo, out], { env: { ...process.env, NODE_ENV: 'test', CONFIG_DIRECTORY: config, BEHAVIOUR_REQUESTS: requests }, maxBuffer: 1 << 28 }, (_error, _stdout, text) => done(text));
  });
  // child.cjs writes its answers last. On Windows, Node can still abort while it exits, so the file decides.
  if (!existsSync(out)) throw new Error(`the requests could not run on ${variant}: ${stderr.slice(-1500)}`);
  return normalise(JSON.parse(readFileSync(out, 'utf8')), new Date().getUTCFullYear());
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { model: { type: 'string', default: 'gemini-3.5-flash-lite' }, requests: { type: 'string' } } });
  if (positionals.length !== 4) { console.error('usage: skeptic.mjs <repo before> <repo after> <diff file> <out.json>'); process.exit(2); }
  const [before, after, diffFile, out] = positionals.map(paths.insideProject);
  const scenarios = readFileSync(join(here, 'scenarios.cjs'), 'utf8');
  const seed = scenarios.slice(scenarios.indexOf('async function seed'), scenarios.indexOf('const TYPEORM_CASCADE_REASON'));
  const asked = values.requests ? { session: null, model: null, text: readFileSync(paths.insideProject(values.requests), 'utf8') } : ask(after, question(readFileSync(diffFile, 'utf8'), seed), values.model);
  const { proposals, refused } = readProposals(asked.text);
  const tmp = mkdtempSync(join(here, '../../work/skeptic-'));
  try {
    const list = join(tmp, 'requests.json');
    writeFileSync(list, JSON.stringify(proposals));
    const [old, now] = await Promise.all([answers('production', before, list, tmp), answers('worktree', after, list, tmp)]);
    const found = counterexamples(proposals, old, now);
    const refusedAlready = proposals.filter((p) => refusedBefore(old[p.id]) && !found.some((f) => f.id === p.id)).length;
    writeFileSync(out, JSON.stringify({ session: asked.session, model: asked.model, tried: proposals.length, refusedBefore: refusedAlready, refused, counterexamples: found, proposals }, null, 2));
    console.log(`${proposals.length} attempts, ${found.length} answered differently, ${refusedAlready} were refused before the change too -> ${out}`);
    for (const c of found) console.log(`${c.requests.map((r) => `${r.method} ${r.url} (user ${r.user})`).join(', then ')}\n  before: ${c.before}\n  after:  ${c.after}`);
  } finally { rmSync(tmp, { recursive: true, force: true, maxRetries: 5 }); }
}
