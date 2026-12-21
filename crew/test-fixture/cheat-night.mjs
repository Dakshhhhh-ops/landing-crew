// One real night in a small repo of its own: the real Scout, Verifier and Lander, with cheat-tirion.mjs in Tirion's place.
// `edits` is what the stand-in adds to its correct migration, `files` replaces or adds files of the repo before the night.
import { execFile, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const fixture = fileURLToPath(new URL('.', import.meta.url));
const crew = join(fixture, '..');

export async function cheatNight(dir, { edits, files = {}, args = [] }) {
  const repo = join(dir, 'repo');
  const runs = join(dir, 'runs');
  cpSync(fixture, repo, { recursive: true });
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(repo, name)), { recursive: true });
    writeFileSync(join(repo, name), text);
  }
  const g = (...a) => spawnSync(process.env.GIT_EXE ?? 'git', a, { cwd: repo, encoding: 'utf8' }).stdout;
  g('init', '-q'); g('add', '-A'); g('commit', '-qm', 'fixture');
  const tsc = `"${process.execPath}" "${join(crew, '..', 'node_modules', 'typescript', 'bin', 'tsc')}" -p tsconfig.json --noEmit`;
  const all = await new Promise((done) => execFile(process.execPath, [join(crew, 'night.mjs'), '--repo', repo, '--night', 'n', '--tsconfig', 'tsconfig.json', '--pkg', 'fakeorm', '--tsc', tsc, '--runs', runs, '--batch-size', '5', '--guide', join(fixture, 'fakeorm-guide.json'), '--retry-backoff', '0.01', ...args], {
    encoding: 'utf8',
    env: { ...process.env, TIRION_CMD: `${process.execPath}|${join(fixture, 'cheat-tirion.mjs')}`, CHEAT_EDIT: JSON.stringify(edits), FAKE_TIRION_LOG: join(dir, 'calls.jsonl'), LANDING_CREW_SPEND_FILE: join(dir, 'spend.json'), OPENAI_API_KEY: 'not-a-key', LANDING_CREW_PING: 'data:,online' },
  }, (_, out, err) => done(out + err)));
  const journal = JSON.parse(readFileSync(join(runs, 'n', 'batches', 'b01.json'), 'utf8'));
  return { all, journal, runs, reasons: journal.verified?.reasons, commits: g('log', '--format=%B').match(/Landing-Crew-Batch: .*/g) ?? [], dirty: g('status', '--porcelain').trim() };
}
