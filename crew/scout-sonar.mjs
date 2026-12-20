// Scout for the last phase: bugs SonarQube already reports on the main branch, under one folder.
// An issue is still there if the line SonarQube flagged is still in the file, so no new scan is needed to tell.
// Usage: node crew/scout-sonar.mjs <project key> <dir/> [<issue filter, default types=BUG>] <repo> <out.json>
// e.g. rules=typescript:S8786,typescript:S2310 for those rules' open issues of any type
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import paths from './paths.cjs';

const bare = (line) => line.replace(/\s/g, '');
const HOW = { 'typescript:S9383': 'If it fails, nobody finds out. Handle the failure where the call is made, with the logger and log format this file or its neighbours already use. Do not silence it with `void`, and do not make the caller wait for something it did not wait for.' };

// In a call that spans lines, a .catch added at the end leaves the first line unchanged.
// shortcut: counts brackets without reading strings, upgrade to the TypeScript parser if a call holds an unbalanced one
function handled(text) {
  let depth = 0;
  for (let i = text.indexOf('('); i >= 0 && i < text.length; i++) {
    if (text[i] === '(') depth++;
    else if (text[i] === ')' && --depth === 0) return /^\s*\.(catch|then)\(/.test(text.slice(i + 1));
  }
  return false;
}

export function stillOpen(issues, read) {
  const taken = new Set();
  return issues.flatMap((issue) => {
    const file = issue.component.slice(issue.component.indexOf(':') + 1);
    const lines = read(file)?.split(/\r?\n/) ?? [];
    const at = lines.findIndex((line, i) => !taken.has(`${file}:${i}`) && bare(line) === bare(issue.flagged)
      && !(issue.rule === 'typescript:S9383' && handled(lines.slice(i).join('\n'))));
    if (at < 0) return [];
    taken.add(`${file}:${at}`);
    return [{ id: issue.key, file, line: at + 1, symbol: issue.rule, problem: `${issue.message} ${HOW[issue.rule] ?? ''}`.trim() }];
  });
}

async function ask(path) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(`https://sonarcloud.io/api/${path}`, { signal: AbortSignal.timeout(30_000) });
      if (!res.ok) throw new Error(`SonarQube answered ${res.status}`);
      return await res.json();
    } catch (error) {
      if (attempt === 5) throw error;
      await new Promise((r) => setTimeout(r, attempt * 10_000));
    }
  }
}

// shortcut: reads the first 500 bugs, add paging if a project has more
async function bugs(project, under, repo, filter = 'types=BUG') {
  const extra = new URLSearchParams(filter);
  const { issues } = await ask(`issues/search?componentKeys=${encodeURIComponent(project)}&resolved=false&${extra}&ps=500`);
  const { analyses: [scan] } = await ask(`project_analyses/search?project=${encodeURIComponent(project)}&ps=1`);
  const wanted = issues.filter((i) => i.component.startsWith(`${project}:${under}`));
  const scanned = new Map();
  for (const { component } of wanted) {
    if (scanned.has(component)) continue;
    const r = spawnSync(process.env.GIT_EXE ?? 'git', ['show', `${scan.revision}:${component.slice(project.length + 1)}`], { cwd: repo, encoding: 'utf8' });
    if (r.status !== 0) throw new Error('the commit SonarQube scanned is not in this clone; fetch it first');
    scanned.set(component, r.stdout.split(/\r?\n/));
  }
  return wanted.map((i) => ({ ...i, flagged: scanned.get(i.component)[i.line - 1] }));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [project, under, ...rest] = process.argv.slice(2);
  const filter = rest.length === 3 ? rest.shift() : undefined;
  const [repo, out] = rest.map(paths.insideProject);
  const issues = await bugs(project, under, repo, filter);
  const hits = stillOpen(issues, (file) => (existsSync(join(repo, file)) ? readFileSync(join(repo, file), 'utf8') : null));
  writeFileSync(out, JSON.stringify({
    unit: filter ? 'SonarQube issue' : 'SonarQube bug', intro: `SonarQube reports these ${filter ? 'issues' : 'bugs'} in this repository. Fix each one at its cause:`, subject: 'fix(server): repair', hits,
  }, null, 2));
  console.log(`${hits.length} of ${issues.length} ${filter ? 'issues' : 'bugs'} still there -> ${out}`);
}
