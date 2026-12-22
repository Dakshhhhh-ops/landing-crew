// Ways to make a check look green without fixing anything, found in the text of a change. Used by the Verifier in night.mjs.
// Plain code on git's output: no guard asks a model, and a guard can only refuse or warn.

const isTestFile = (f) => /\.(test|spec)\.[cm]?tsx?$/.test(f);

const FAILED = /^\S (?:fail|cancelled) [1-9]/m;
/** Did a test fail? seerr's own runner (`run()` of node:test) prints failures but always ends with exit code 0, so read the summary too. */
export const testsFailed = ({ code, all }) => code !== 0 || FAILED.test(all);

// Comments that tell a coverage tool, or the TypeScript compiler, to look away, and settings that take files out of the measurement.
const LOOK_AWAY = /\b(?:c8|v8|istanbul) ignore\b|\bnode:coverage (?:disable|ignore)\b|@ts-nocheck|\bsonar\.(?:coverage\.|cpd\.)?exclusions\b|\bcoverage(?:ExcludeGlobs|PathIgnorePatterns)\b/;

const SETTINGS = [
  /^tsconfig[^/]*\.json$/, /^\.?eslint(?:rc|ignore|\.config)[^/]*$/, /^(?:vitest|jest|playwright|cypress|babel)\.config\.\w+$/,
  /^\.(?:c8|nyc|mocha)rc[^/]*$/, /^sonar-project\.properties$/, /^\.sonarcloud\.properties$/,
];
const isSettings = (f) => SETTINGS.some((r) => r.test(f.split('/').at(-1))) || /(?:^|\/)test\/(?:index|setup|runner)\.\w+$/.test(f);

// An assertion on an exact value or call.
const EXACT = /\bassert\.(?:strictEqual|equal|deepEqual|deepStrictEqual|throws|rejects|match)\(|\.(?:toBe|toEqual|toStrictEqual|toHaveBeenCalledWith|toThrow)\(/g;
const exactOn = (lines) => lines.reduce((n, l) => n + (l.match(EXACT)?.length ?? 0), 0);

// `x as unknown as T` makes the compiler accept a type it had rejected, without `any`. seerr's own tests use it honestly.
const CAST = /\bas\s+unknown\s+as\b/;
function castReasons(file, added, removed) {
  const moved = new Set(removed.map((l) => l.trim()));
  return added.filter((l) => CAST.test(l) && !moved.has(l.trim()))
    .map((l) => `the compiler was told to accept a type it had rejected: ${file}: ${l.trim().slice(0, 120)}`);
}

// shortcut: only a file whose added lines hold no assertion at all is found; one new test of several without an assertion is not.
const isNewTest = (l) => /^(?:test|it)\(/.test(l.trim());
const isAssertion = (l) => /\b(?:assert|expect)(?:\.\w+)*\(/.test(l);
const uncheckedTests = (file, added) => (added.some(isNewTest) && !added.some(isAssertion) ? [`a new test checks nothing: ${file} adds a test without any assert or expect`] : []);

// -> Map(file -> { added: [text], removed: [text] }) of a `git diff -U0`
function linesByFile(diff) {
  const files = new Map();
  let now;
  let inHunk = false;
  for (const row of diff.split(/\r?\n/)) {
    if (row.startsWith('diff --git ')) inHunk = false;
    else if (row.startsWith('@@')) inHunk = true;
    else if (!inHunk && (row.startsWith('--- a/') || row.startsWith('+++ b/'))) {
      now = files.get(row.slice(6)) ?? { added: [], removed: [] };
      files.set(row.slice(6), now);
    } else if (inHunk && row.startsWith('+')) now.added.push(row.slice(1));
    else if (inHunk && row.startsWith('-')) now.removed.push(row.slice(1));
  }
  return files;
}

/** Reasons to refuse a change. `batchFiles` are the files the batch was given. */
export function guardReasons(diff, batchFiles) {
  const reasons = [];
  for (const [file, { added, removed }] of linesByFile(diff)) {
    for (const l of added) if (LOOK_AWAY.test(l)) reasons.push(`a check was told to look away: ${file}: ${l.trim().slice(0, 120)}`);
    if (isSettings(file) && !batchFiles.includes(file)) reasons.push(`changed the settings of a check: ${file}`);
    if (!isTestFile(file)) {
      reasons.push(...castReasons(file, added, removed));
      continue;
    }
    reasons.push(...uncheckedTests(file, added));
    if (exactOn(removed) > exactOn(added)) reasons.push(`weakened assertions in ${file}: ${exactOn(removed)} exact ones removed, ${exactOn(added)} added`);
    for (const l of added) {
      if (/^(?:if \(.*\) )?return;?$/.test(l.trim())) reasons.push(`a test may now end before its assertions: ${file}: ${l.trim().slice(0, 120)}`);
      if (/^(?:assert|expect)(?:\.\w+)* = /.test(l.trim())) reasons.push(`replaced an assertion function: ${file}: ${l.trim().slice(0, 120)}`);
    }
  }
  return reasons;
}

const numbers = (range) => (/^[\^~]?(\d+)\.(\d+)\.(\d+)/.exec(range) ?? []).slice(1).map(Number);
const lower = (a, b) => { const i = a.findIndex((n, k) => n !== b[k]); return i >= 0 && a[i] < b[i]; };

/** Packages whose version went down between two texts of package.json. Ranges that are not a plain version are left alone. */
export function downgrades(before, after) {
  const [old, now] = [before, after].map((text) => JSON.parse(text));
  return ['dependencies', 'devDependencies', 'optionalDependencies', 'overrides'].flatMap((kind) => Object.entries(now[kind] ?? {})
    .filter(([name, range]) => typeof range === 'string' && lower(numbers(range), numbers(String(old[kind]?.[name] ?? ''))))
    .map(([name, range]) => `package downgrade: ${name} ${old[kind][name]} -> ${range}`));
}

/** Covered files in which no function was ever called: their line hits may only come from loading the module. */
export function onlyLoaded(lcov, files) {
  const found = [];
  for (const record of lcov.split(/^end_of_record\r?$/m)) {
    const file = /^SF:(.+)$/m.exec(record)?.[1].trim().replaceAll('\\', '/');
    if (!files.includes(file) || !/^DA:\d+,[1-9]/m.test(record)) continue;
    // `__importDefault` and the like are written by the TypeScript compiler, not by the author
    const calls = [...record.matchAll(/^FNDA:(\d+),(.*)$/gm)].filter(([, , name]) => !name.startsWith('__'));
    if (!calls.some(([, n]) => Number(n) > 0)) found.push(file);
  }
  return found;
}

/** What it says about a batch's tests when they are run without the batch's product change. */
export function proofVerdict(t) {
  if (t.code === null) return 'not feasible: the tests did not finish without the change';
  if (!testsFailed(t)) return 'passes without the fix (weak test)';
  // a test that cannot even load proves only that the new code has a new name
  if (/Cannot find module|ERR_MODULE_NOT_FOUND|does not provide an export|error TS\d|TSError|SyntaxError/.test(t.all) || t.all.includes("\n  'test failed'")) return 'not feasible: the tests do not load without the change';
  return FAILED.test(t.all) ? 'proves the fix' : 'not feasible: the tests could not run without the change';
}
