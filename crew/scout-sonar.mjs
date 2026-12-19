// Scout for the last phase: bugs SonarQube already reports on the main branch, under one folder.
// SonarQube identifies an issue by a hash of its line, so whether one is still there can be told without a new scan.
// Usage: node crew/scout-sonar.mjs <project key> <dir/> <repo> <out.json>
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import paths from './paths.cjs';

const lineHash = (line) => createHash('md5').update(line.replace(/\s/g, '')).digest('hex');
const HOW = { 'typescript:S9383': 'If it fails, nobody finds out. Handle the failure where the call is made, with the logger and log format this file or its neighbours already use. Do not silence it with `void`, and do not make the caller wait for something it did not wait for.' };

// In a call that spans lines, a .catch added at the end leaves the first line, and so its hash, unchanged.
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
    const at = lines.findIndex((line, i) => !taken.has(`${file}:${i}`) && lineHash(line) === issue.hash
      && !(issue.rule === 'typescript:S9383' && handled(lines.slice(i).join('\n'))));
    if (at < 0) return [];
    taken.add(`${file}:${at}`);
    return [{ id: issue.key, file, line: at + 1, symbol: issue.rule, problem: `${issue.message} ${HOW[issue.rule] ?? ''}`.trim() }];
  });
}

async function bugs(project) {
  const url = `https://sonarcloud.io/api/issues/search?componentKeys=${encodeURIComponent(project)}&resolved=false&types=BUG&ps=500`;
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
      if (!res.ok) throw new Error(`SonarQube answered ${res.status}`);
      const { issues, total } = await res.json();
      if (total > issues.length) console.error(`only the first ${issues.length} of ${total} bugs were read`);
      return issues;
    } catch (error) {
      if (attempt === 5) throw error;
      await new Promise((r) => setTimeout(r, attempt * 10_000));
    }
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [project, under, ...dirs] = process.argv.slice(2);
  const [repo, out] = dirs.map(paths.insideProject);
  const issues = (await bugs(project)).filter((i) => i.component.startsWith(`${project}:${under}`));
  const hits = stillOpen(issues, (file) => (existsSync(join(repo, file)) ? readFileSync(join(repo, file), 'utf8') : null));
  writeFileSync(out, JSON.stringify({
    unit: 'SonarQube bug', intro: 'SonarQube reports these bugs in this repository. Fix each one at its cause:', subject: 'fix(server): repair', hits,
  }, null, 2));
  console.log(`${hits.length} of ${issues.length} bugs still there -> ${out}`);
}
