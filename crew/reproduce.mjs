// One small file per behaviour difference of a finished night, so a person can check it without the crew.
// Usage: node crew/reproduce.mjs <run folder> <out folder>   (writes <out folder>/<id>.md)
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import paths from './paths.cjs';
import { behaviourState } from './report.mjs';
import { scenarios } from './behaviour/scenarios.cjs';
import variants from './behaviour/variants.cjs';

const SCENARIOS = 'crew/behaviour/scenarios.cjs';
const lines = readFileSync(new URL('behaviour/scenarios.cjs', import.meta.url), 'utf8').split('\n');
// the id becomes a file name
const SAFE_ID = /^[\w-]{1,100}$/;

// What the morning report counts as different: open or fixed, from the journals and from plan.json's needsHuman.
export function differencesOf(plan, journals) {
  const found = journals.flatMap((j) => (j.behaviour ?? []).map((s) => ({ ...s, state: behaviourState(s), journal: j })));
  for (const s of plan?.needsHuman ?? []) found.push({ ...s, state: 'open' });
  return found.filter((s) => s.state === 'open' || s.state === 'fixed');
}

function question(s, scenario) {
  if (s.decision) return s.decision;
  if (scenario?.decided) return `A person decided that this must answer ${scenario.decided.status}: does it now?`;
  if (s.state === 'fixed') return 'The night says this answers as before the upgrade again: is that true?';
  return 'The answer changed with the upgrade: is the new answer acceptable, or must it answer as before?';
}

function requestLines(s, scenario) {
  if (!scenario) return [`No scenario with the id \`${s.id}\` in ${SCENARIOS}, so there is no request to show.`];
  const line = lines.findIndex((l) => l.includes(`'${s.id}'`)) + 1;
  // an id built from a template is not written out in the file
  const where = line ? `${SCENARIOS} line ${line}` : SCENARIOS;
  if (!scenario.request) return [`Not a plain request: the scenario calls seerr's code itself. See ${where}.`];
  const { method, url, body, user = 1 } = scenario.request;
  return [
    `- method: \`${method}\``,
    `- path: \`/api/v1${url}\``,
    `- body: ${body === undefined ? 'none' : `\`${JSON.stringify(body)}\``}`,
    `- user: ${user} (the X-API-User header; 1 is the admin)`,
    ...(scenario.prepare ? ['', `Not a plain request: the scenario changes the app before it sends this. See ${where}.`] : []),
  ];
}

function answer(label, value) {
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  return [`${label}:`, '```text', text ?? 'not recorded', '```'];
}

function attemptLines(j) {
  if (!j) return ['No Tirion session: the night left this for a person (needsHuman in plan.json).'];
  const models = (j.modelsTried ?? []).map((m) => `${m.model} (${m.outcome})`).join(', then ');
  return [
    `- batch: ${j.id}`,
    `- Tirion session: \`${j.sessionId ?? 'not recorded'}\``,
    `- attempts: ${j.attempts ?? 'not recorded'}${models ? `; models: ${models}` : ''}`,
    `- result: ${j.landed?.status ?? 'not landed'}${j.landed?.sha ? ` as commit ${j.landed.sha}` : ''}`,
  ];
}

function commandLines(id, scenario) {
  if (!scenario) return ['None: the crew has no scenario with this id.'];
  return [
    'From the Landing Crew folder, with seerr and its node_modules in work/seerr:',
    '```',
    `node crew/behaviour/run.mjs work/seerr work/reproduce/${id} ${id}`,
    '```',
    'It runs only this scenario, on TypeORM 0.3.31 (production, before) and 1.1.4 (new, after), and on the two other variants of run.mjs.',
    "The 1.1.4 code is the codemod commit with the edits in crew/behaviour/variants.cjs, not the night's commits.",
  ];
}

export function reproduction(s) {
  if (!SAFE_ID.test(s.id)) throw new Error(`the id ${JSON.stringify(s.id)} is not a safe file name`);
  const scenario = scenarios.find((c) => c.id === s.id);
  return [
    `# \`${s.id}\``,
    '',
    `Question: ${question(s, scenario)}`,
    '',
    '## Request',
    ...requestLines(s, scenario),
    '',
    '## Answers',
    ...answer('Before', s.old),
    ...answer('After the upgrade', s.new),
    ...(s.patched === undefined ? [] : answer("After the night's fix", s.patched)),
    '',
    '## Source',
    s.seerrSource ? `\`${s.seerrSource}\` in seerr, at the 0.3.31 base commit ${variants.production.ref}.` : 'Not recorded.',
    '',
    '## Attempts so far',
    ...attemptLines(s.journal),
    '',
    '## Run it',
    ...commandLines(s.id, scenario),
    '',
  ].join('\n');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.length !== 4) { console.error('usage: node crew/reproduce.mjs <run folder> <out folder>'); process.exit(2); }
  const [dir, out] = process.argv.slice(2).map(paths.insideProject);
  const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
  const batches = join(dir, 'batches');
  const journals = existsSync(batches) ? readdirSync(batches).filter((f) => /^[^.]+\.json$/.test(f)).sort().map((f) => json(join(batches, f))) : [];
  const found = differencesOf(existsSync(join(dir, 'plan.json')) ? json(join(dir, 'plan.json')) : null, journals);
  mkdirSync(out, { recursive: true });
  for (const s of found) writeFileSync(join(out, `${s.id}.md`), reproduction(s));
  console.log(`${found.length} behaviour differences -> ${out}`);
}
