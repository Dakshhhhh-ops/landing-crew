import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { shAsync, testEnv, relatedTests } from '../crew/night.mjs';

export function applyBug(text, bug) {
  const normalized = text.replaceAll('\r\n', '\n');
  const findText = bug.find.replaceAll('\r\n', '\n');
  const replaceText = bug.replace.replaceAll('\r\n', '\n');

  const firstIndex = normalized.indexOf(findText);
  if (firstIndex === -1) {
    throw new Error(`Bug find string not found: ${bug.id}`);
  }
  const secondIndex = normalized.indexOf(findText, firstIndex + 1);
  if (secondIndex !== -1) {
    throw new Error(`Bug find string occurs multiple times: ${bug.id}`);
  }

  return normalized.replace(findText, replaceText);
}

export function bugLines(appliedText, bug) {
  const text = appliedText.replaceAll('\r\n', '\n');
  const replaceText = bug.replace.replaceAll('\r\n', '\n');
  const firstIndex = text.indexOf(replaceText);
  if (firstIndex === -1) {
    throw new Error(`Bug replacement text not found: ${bug.id}`);
  }

  const before = text.slice(0, firstIndex);
  const startLine = before.split('\n').length;
  const replaceLines = replaceText.split('\n');
  const numLines = replaceLines.length;
  const effectiveLines = (replaceText.endsWith('\n') && replaceLines.length > 1) ? numLines - 1 : numLines;
  const endLine = startLine + effectiveLines - 1;
  return [startLine, Math.max(startLine, endLine)];
}

export function clearOld(outFile) {
  rmSync(outFile, { force: true });
}

export async function runChecks(checkout, bug, outFile, baselineHitIds) {
  const file = bug.file;

  const [tscRes, lintRes, behaviourRes] = await Promise.all([
    shAsync('pnpm -s typecheck:server', checkout),
    shAsync(`pnpm -s exec eslint "${file}"`, checkout),
    (async () => {
      clearOld(outFile);
      return shAsync(`node crew/behaviour/scout.mjs "${checkout}" "${outFile}"`, process.cwd());
    })()
  ]);

  const typesFailed = tscRes.code !== 0;
  const lintFailed = lintRes.code !== 0;

  let behaviourFailed = false;
  let behaviourReason = '';
  if (behaviourRes.code !== 0) {
    behaviourFailed = true;
    behaviourReason = (behaviourRes.all || '').slice(-300);
  } else {
    let bugHits = [];
    if (existsSync(outFile)) {
      try { bugHits = JSON.parse(readFileSync(outFile, 'utf8')).hits || []; } catch {}
    }
    const newHit = bugHits.find(h => !baselineHitIds.has(h.id));
    behaviourFailed = !!newHit;
    behaviourReason = newHit ? `New hit found: ${newHit.id}` : 'No new hit';
  }

  const relTests = relatedTests({ repo: checkout, tsconfig: 'server/tsconfig.json' }, [file]);

  let testsFailed = false;
  let testsReason = '';
  if (relTests.length === 0) {
    testsFailed = 'no tests';
    testsReason = 'No related test files found';
  } else {
    const testRes = await shAsync(`pnpm -s test ${relTests.join(' ')}`, checkout, undefined, testEnv({ testFilesAtOnce: 4, testPrivateDir: 'CONFIG_DIRECTORY' }));
    testsFailed = testRes.code !== 0;
    testsReason = (testRes.all || '').slice(-300);
  }

  return {
    types: { failed: typesFailed, reason: (tscRes.all || '').slice(-300) },
    lint: { failed: lintFailed, reason: (lintRes.all || '').slice(-300) },
    behaviour: { failed: behaviourFailed, reason: behaviourReason },
    tests: { failed: testsFailed, reason: testsReason }
  };
}

export function renderResults(bugs, results, checkout, dateStr, commitSha) {
  const missedBugs = bugs.filter((b) => {
    const r = results[b.id];
    if (!r) return true;
    return Object.values(r.checks).every((c) => c.caught === false || c.caught === 'no tests');
  });

  const totalCaught = bugs.filter((b) => {
    const r = results[b.id];
    if (!r || !r.checks) return false;
    return Object.entries(r.checks).some(([key, c]) => c.caught === true);
  }).length;

  let md = `Evaluation with bugs planted on purpose. Not part of any night run.\n`;
  md += `${totalCaught} of ${bugs.length} caught\n\n`;

  md += `## Missed Bugs\n`;
  if (missedBugs.length === 0) {
    md += `None.\n\n`;
  } else {
    for (const b of missedBugs) {
      md += `- **${b.id}** (${b.file}): ${b.bug}\n`;
    }
    md += `\n`;
  }

  md += `| Bug ID | File | Types | Lint | Tests | Behaviour | Sonar |\n`;
  md += `|---|---|---|---|---|---|---|\n`;
  for (const b of bugs) {
    const r = results[b.id] || { checks: {} };
    const fmt = (k) => {
      const c = r.checks[k];
      if (!c) return 'not run';
      if (c.caught === true) return 'caught';
      if (c.caught === false) return 'missed';
      if (c.caught === 'no tests') return 'no tests';
      return String(c.caught);
    };
    md += `| ${b.id} | ${b.file} | ${fmt('types')} | ${fmt('lint')} | ${fmt('tests')} | ${fmt('behaviour')} | ${fmt('sonar')} |\n`;
  }

  md += `\nCheckout commit: ${commitSha} at ${dateStr}\n`;
  return md;
}

const GIT = process.env.GIT_EXE ?? 'git'; // set it to pin one git binary
const git = (cwd, ...args) => spawnSync(GIT, args, { cwd, encoding: 'utf8' });

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  async function main() {
    const args = process.argv.slice(2);
    const checkout = args[0];
    const outDir = args[1];
    let sonarFile = null;
    const sonarIdx = args.indexOf('--sonar');
    if (sonarIdx !== -1) {
      sonarFile = args[sonarIdx + 1];
    }

    if (!checkout || !outDir) {
      console.error('Usage: node evaluation/planted-bugs.mjs <clean seerr checkout> <out dir> [--sonar <issues.json>]');
      process.exit(1);
    }

    const status = git(checkout, 'status', '--porcelain');
    if (status.stdout.trim() !== '') {
      console.error('Refusing to start: git status of checkout is not empty.');
      process.exit(1);
    }

    const bugs = JSON.parse(readFileSync(resolve('evaluation/planted-bugs.json'), 'utf8'));

    let sonarIssues = [];
    if (sonarFile && existsSync(sonarFile)) {
      sonarIssues = JSON.parse(readFileSync(sonarFile, 'utf8'));
    }

    mkdirSync(outDir, { recursive: true });
    const resultsJsonPath = join(outDir, 'results.json');
    let results = {};
    if (existsSync(resultsJsonPath)) {
      try { results = JSON.parse(readFileSync(resultsJsonPath, 'utf8')); } catch {}
    }

    const gitHead = git(checkout, 'rev-parse', 'HEAD').stdout.trim();
    const gitDate = git(checkout, 'log', '-1', '--format=%ci').stdout.trim();

    if (!results.baseline) {
      console.log('Running baseline...');
      const baselineTemp = join(outDir, 'baseline-hits.json');
      const uniqueFiles = [...new Set(bugs.map(b => b.file))];
      const env = testEnv({ testFilesAtOnce: 4, testPrivateDir: 'CONFIG_DIRECTORY' });
      const [tscB, ...lintBs] = await Promise.all([
        shAsync('pnpm -s typecheck:server', checkout, undefined, env),
        ...uniqueFiles.map(f => shAsync(`pnpm -s exec eslint "${f}"`, checkout, undefined, env))
      ]);
      const scoutB = await shAsync(`node crew/behaviour/scout.mjs "${checkout}" "${baselineTemp}"`, process.cwd(), undefined, env);
      
      let baselineHits = [];
      if (existsSync(baselineTemp)) {
        try { baselineHits = JSON.parse(readFileSync(baselineTemp, 'utf8')).hits || []; } catch {}
      }

      if (tscB.code !== 0 || lintBs.some(l => l.code !== 0) || scoutB.code !== 0) {
        console.error('Baseline checks failed; stopping run.');
        process.exit(1);
      }

      const uniqueBugFiles = [...new Set(bugs.map(b => b.file))];
      const baselineRelTests = relatedTests({ repo: checkout, tsconfig: 'server/tsconfig.json' }, uniqueBugFiles);
      if (baselineRelTests.length > 0) {
        const baselineTestRes = await shAsync(`pnpm -s test ${baselineRelTests.join(' ')}`, checkout, undefined, env);
        if (baselineTestRes.code !== 0) {
          console.error('Baseline related tests failed; stopping run. Failed check: baseline related tests');
          process.exit(1);
        }
      }

      results.baseline = {
        hits: baselineHits.map(h => h.id)
      };
      writeFileSync(resultsJsonPath, JSON.stringify(results, null, 2), 'utf8');
    }

    const baselineHitIds = new Set(results.baseline.hits || []);

    for (const bug of bugs) {
      if (results[bug.id]) {
        console.log(`Skipping already completed bug: ${bug.id}`);
        continue;
      }

      console.log(`Evaluating bug: ${bug.id}`);
      const filePath = join(checkout, bug.file);
      let origText;
      try {
        origText = readFileSync(filePath, 'utf8');
      } catch (err) {
        console.error(`Failed to read file for bug ${bug.id}:`, err);
        process.exit(1);
      }

      let applied;
      try {
        applied = applyBug(origText, bug);
      } catch (err) {
        console.error(`Failed to apply bug ${bug.id}:`, err);
        process.exit(1);
      }

      writeFileSync(filePath, applied, 'utf8');

      const bugTemp = join(outDir, `${bug.id}-hits.json`);
      let checkRes;
      try {
        checkRes = await runChecks(checkout, bug, bugTemp, baselineHitIds);
      } finally {
        git(checkout, 'checkout', '--', bug.file);
        const postStatus = git(checkout, 'status', '--porcelain');
        if (postStatus.stdout.trim() !== '') {
          console.error(`git status is not empty after restoring ${bug.file}`);
          process.exit(1);
        }
      }

      const checks = {
        types: { caught: checkRes.types.failed, reason: checkRes.types.reason },
        lint: { caught: checkRes.lint.failed, reason: checkRes.lint.reason },
        tests: { caught: checkRes.tests.failed, reason: checkRes.tests.reason },
        behaviour: { caught: checkRes.behaviour.failed, reason: checkRes.behaviour.reason }
      };

      results[bug.id] = { checks };
      writeFileSync(resultsJsonPath, JSON.stringify(results, null, 2), 'utf8');
    }

    if (sonarFile) {
      for (const bug of bugs) {
        const filePath = join(checkout, bug.file);
        let origText;
        try {
          origText = readFileSync(filePath, 'utf8');
        } catch (err) {
          continue;
        }
        let applied;
        try {
          applied = applyBug(origText, bug);
        } catch (err) {
          continue;
        }
        const [startL, endL] = bugLines(applied, bug);
        const matched = sonarIssues.find(iss => 
          iss.file === bug.file && iss.line >= startL && iss.line <= endL
        );
        let caught = !!matched;
        let reason = matched ? `${matched.rule}: ${matched.message}` : 'no issue on these lines';
        if (results[bug.id] && results[bug.id].checks) {
          results[bug.id].checks.sonar = { caught, reason };
        }
      }
      writeFileSync(resultsJsonPath, JSON.stringify(results, null, 2), 'utf8');
    }

    const mdContent = renderResults(bugs, results, checkout, gitDate, gitHead);
    writeFileSync(join(outDir, 'results.md'), mdContent, 'utf8');
    console.log('Evaluation complete.');
  }

  await main();
}
