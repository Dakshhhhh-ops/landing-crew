// Renders the morning report of an old night again, from its own records and with today's report code,
// without writing into its run folder. Usage: node crew/report-again.mjs <run dir> <out.md>
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import paths from './paths.cjs';
import { readRun, renderReport } from './report.mjs';
import { BUDGET_REACHED } from './budget.mjs';

const rel = (from, to) => relative(from, to).replaceAll('\\', '/') || '.';
const longDate = (d) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

// What the night itself recorded fills the meta the report command did not keep
export function metaFrom(events, journals = [], meta = {}) {
  const pr = events.findLast((e) => e.event === 'gate.pull-request' && e.repo);
  const head = events.findLast((e) => e.event === 'tests.full' && e.head)?.head;
  const budget = events.findLast((e) => e.event === 'budget.settled');
  return {
    ...(pr && { repoUrl: `https://github.com/${pr.repo}` }),
    ...(head && { headSha: head }),
    // counted as crew/night.mjs counts it: the batches the budget refused
    ...(budget && { budget: { used: budget.used, limit: budget.limit, notStarted: journals.filter((j) => j.landed?.reasons?.includes(BUDGET_REACHED)).length } }),
    ...meta,
  };
}

// run: readRun(dir, ...); out: where the report will be written, so its links are relative to that
export function renderAgain(run, { dir, out, today = new Date() }) {
  const here = dirname(out);
  const original = join(dir, 'morning-report.md');
  const hasOriginal = existsSync(original);
  const comicPath = join(dir, 'morning-comic.svg');
  // the impact map would come from today's checkout, not from that night, so it is not made again
  const notCheckedNote = hasOriginal && /^## Not checked\r?$/m.test(readFileSync(original, 'utf8')) ? 'The impact map was not made again; see the original report.' : undefined;
  const reproductions = Object.fromEntries(Object.entries(run.reproductions ?? {}).map(([id, path]) => [id, rel(here, join(dir, path))]));
  const { markdown } = renderReport({
    ...run, reproductions, meta: metaFrom(run.events, run.journals, run.meta), impact: undefined, notCheckedNote,
    comic: existsSync(comicPath) ? rel(here, comicPath) : null,
  });
  const source = hasOriginal ? ` The original: [morning-report.md](<${rel(here, original)}>).` : ' This night never wrote a report of its own.';
  return `> Made again on ${longDate(today)} from this night's records in [runs/${run.night}](<${rel(here, dir)}>), with newer report code.${source}\n\n${markdown}`;
}

export async function again(dir, out, today = new Date()) {
  const inside = relative(resolve(dir), resolve(out));
  if (!inside.startsWith('..') && !isAbsolute(inside)) throw new Error('write the report outside the run folder');
  const markdown = renderAgain(await readRun(dir, join(dir, 'reproduce')), { dir, out, today });
  writeFileSync(out, markdown);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [runDir, out] = process.argv.slice(2);
  if (!runDir || !out) { console.error('usage: node crew/report-again.mjs <run dir> <out.md>'); process.exit(2); }
  await again(paths.insideProject(runDir), paths.insideProject(out));
  console.log(`wrote ${out}`);
}
