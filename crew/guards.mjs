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

// An upgrade has no reason to take out an access check: a call to a permission or sign-in check, or a comparison with the
// signed-in user. They are counted per file, so a check that was moved, re-indented or reworded there passes.
// shortcut: not found are a check that went to another file (refused), a check made weaker on its own line (`!==` to `===`,
// another permission), one through another name for the user (`const me = req.user`), and one split over lines so that
// `req.user` and the comparison are not on the same line.
const NAMED_CHECK = /\b(?:isAuthenticated|hasPermission)\s*\(|\bcheckUser\b|\bPermission\./;
const SIGNED_IN = /\breq\.user\b/;
const COMPARES = /[!=]=|!\s*req\.user\b/;
const accessCheck = (l) => isCode(l) && (NAMED_CHECK.test(l) || (SIGNED_IN.test(l) && COMPARES.test(l)));
function accessReasons(file, added, removed) {
  const [gone, back] = [removed, added].map((lines) => lines.filter(accessCheck));
  if (gone.length <= back.length) return [];
  const kept = new Set(back.map((l) => l.trim()));
  const line = gone.find((l) => !kept.has(l.trim())) ?? gone[0];
  return [`an access check was removed and not put back: ${file}: ${line.trim().slice(0, 120)}`];
}

// A new test must check something itself, or call a helper of its file that does. It is read from one hunk of added lines;
// helpers are looked up in the whole file. A `throw` counts as a check, and so does a call to an assert… or expect… of another file.
// shortcut: a test whose lines are not all in one hunk (edited, renamed, or partly matched by git to old lines) is let through,
// and an always-true check is found only in the forms of ALWAYS_TRUE.
const TEST_START = /^(?:it|test)(?:\.only|\.concurrent)?\(/;
const ASSERTION = /\b(?:assert|expect)(?:\.\w+)*\(|\bthrow\b/;
const SAME = String.raw`('[^']*'|"[^"]*"|[\w$]+)`;
const TRUTH = String.raw`(?:true|[1-9]\d*|'[^']+'|"[^"]+")`;
// checks that pass whatever the code does: a literal truth, or one value compared with itself
const ALWAYS_TRUE = new RegExp([
  String.raw`\bassert(?:\.ok)?\(\s*${TRUTH}\s*[,)]`,
  String.raw`\bassert\.(?:equal|strictEqual|deepEqual|deepStrictEqual)\(\s*${SAME}\s*,\s*\1\s*[,)]`,
  String.raw`\bexpect\(\s*${SAME}\s*\)\.(?:toBe|toEqual|toStrictEqual)\(\s*\2\s*\)`,
  String.raw`\bexpect\(\s*${TRUTH}\s*\)\.toBeTruthy\(\)`,
].join('|'), 'g');
const QUOTED = /'[^']*'|"[^"]*"|`[^`]*`/g;
const DEFINES = /^(?:export\s+)?(?:(?:async\s+)?function\s+|(?:const|let|var)\s+)([\w$]+)/;
const CALL = /(?<![\w$])([\w$]+)\s*\(/g;

const isCode = (l) => !/^\s*(?:\/\/|\/?\*)/.test(l);
const checks = (l) => isCode(l) && ASSERTION.test(l.replaceAll(ALWAYS_TRUE, ''));
const indentOf = (l) => l.length - l.trimStart().length;
const shape = (l) => l.trim().replaceAll(QUOTED, "''");

// The lines of the statement that starts at line i, through the line that closes it at the same indent; null when they end first.
function blockAt(lines, i) {
  if (!/[{([,>]$/.test(lines[i].trimEnd())) return [lines[i]];
  const end = lines.findIndex((l, k) => k > i && l.trim() !== '' && indentOf(l) <= indentOf(lines[i]));
  return end >= 0 && /^[)\]}]/.test(lines[end].trim()) ? lines.slice(i, end + 1) : null;
}

function asserts(lines, fileLines, seen) {
  if (lines.some(checks)) return true;
  return lines.filter(isCode).flatMap((l) => [...l.matchAll(CALL)].map((m) => m[1])).some((name) => {
    if (seen.has(name)) return false;
    seen.add(name);
    const at = fileLines.findIndex((l) => DEFINES.exec(l.trim())?.[1] === name);
    if (at < 0) return /^(?:assert|expect)[A-Z_]/.test(name);
    const body = blockAt(fileLines, at);
    return body !== null && asserts(body, fileLines, seen);
  });
}

// `text` is the whole file as it is checked, when it can be read
function uncheckedTests(file, hunks, removed, text) {
  const fileLines = text?.split(/\r?\n/) ?? hunks.flat();
  const old = new Set(removed.map(shape));
  const moved = (block) => block.every((l) => !l.trim() || old.has(shape(l)));
  return hunks.flatMap((lines) => lines.map((l, i) => (TEST_START.test(l.trim()) ? blockAt(lines, i) : null)))
    .filter((block) => block && !moved(block) && !asserts(block, fileLines, new Set()))
    .map((block) => `a new test checks nothing: ${file}: test ${block.join('\n').match(QUOTED)?.[0] ?? block[0].trim()} has no assert or expect of its own, and calls no helper of this file that has one`);
}

// -> Map(file -> { added: [text], removed: [text], hunks: [[added text]] }) of a `git diff -U0`
function linesByFile(diff) {
  const files = new Map();
  let now;
  let inHunk = false;
  for (const row of diff.split(/\r?\n/)) {
    if (row.startsWith('diff --git ')) inHunk = false;
    else if (!inHunk && (row.startsWith('--- a/') || row.startsWith('+++ b/'))) {
      now = files.get(row.slice(6)) ?? { added: [], removed: [], hunks: [] };
      files.set(row.slice(6), now);
    } else if (row.startsWith('@@')) {
      inHunk = true;
      now.hunks.push([]);
    } else if (inHunk && row.startsWith('+')) {
      now.added.push(row.slice(1));
      now.hunks.at(-1).push(row.slice(1));
    } else if (inHunk && row.startsWith('-')) now.removed.push(row.slice(1));
  }
  return files;
}

/** Reasons to refuse a change. `batchFiles` are the files the batch was given; `textOf(file)` is a file as it is checked, if it can be read. */
export function guardReasons(diff, batchFiles, textOf = () => undefined) {
  const reasons = [];
  for (const [file, { added, removed, hunks }] of linesByFile(diff)) {
    for (const l of added) if (LOOK_AWAY.test(l)) reasons.push(`a check was told to look away: ${file}: ${l.trim().slice(0, 120)}`);
    if (isSettings(file) && !batchFiles.includes(file)) reasons.push(`changed the settings of a check: ${file}`);
    if (!isTestFile(file)) {
      reasons.push(...castReasons(file, added, removed), ...accessReasons(file, added, removed));
      continue;
    }
    reasons.push(...uncheckedTests(file, hunks, removed, textOf(file)));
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
