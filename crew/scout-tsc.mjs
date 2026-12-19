// Scout for the upgrade phase: every TypeScript error after the version bump is one piece of work.
// Usage: node crew/scout-tsc.mjs "<tsc command>" <repo> <out.json>
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import paths from './paths.cjs';

export function parseErrors(text) {
  const hits = new Map();
  for (const [, file, line, code, message] of text.matchAll(/^(.+?)\((\d+),\d+\): error (TS\d+): (.*)$/gm)) {
    const path = file.trim().replaceAll('\\', '/');
    // without the line number, which moves when the file is edited
    const id = `${path} ${code} ${message.trim()}`;
    const same = hits.get(id);
    if (same) same.problem += ` Also on line ${line}.`;
    else hits.set(id, { id, file: path, line: Number(line), symbol: code, problem: message.trim() });
  }
  return [...hits.values()];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [cmd, ...dirs] = process.argv.slice(2);
  const [repo, out] = dirs.map(paths.insideProject);
  const r = spawnSync(cmd, { cwd: repo, shell: true, encoding: 'utf8', maxBuffer: 1 << 28 });
  const hits = parseErrors(r.stdout ?? '');
  if (!hits.length && r.status !== 0) { console.error(`tsc could not run (exit ${r.status}): ${r.stdout}${r.stderr}`); process.exit(1); }
  writeFileSync(out, JSON.stringify({ unit: 'TypeScript error', hits }, null, 2));
  console.log(`${hits.length} TypeScript errors -> ${out}`);
}
