// Which changed lines does no test run? Compares the added lines of a git diff with an lcov report.
const norm = (f) => f.trim().replaceAll('\\', '/');

// -> Map(file -> Map(line -> hits))
export function readLcov(text) {
  const files = new Map();
  let lines;
  for (const row of text.split(/\r?\n/)) {
    if (row.startsWith('SF:')) {
      const f = norm(row.slice(3));
      if (!files.has(f)) files.set(f, new Map());
      lines = files.get(f);
    } else if (row.startsWith('DA:')) {
      const [line, hits] = row.slice(3).split(',').map(Number);
      lines.set(line, (lines.get(line) ?? 0) + hits);
    }
  }
  return files;
}

// diff: output of `git diff -U0`. -> [{ file, line }]
export function addedLines(diff) {
  const added = [];
  let file;
  for (const row of diff.split(/\r?\n/)) {
    if (row.startsWith('+++ ')) file = row.slice(4).replace(/^b\//, '');
    const hunk = /^@@ -\S+ \+(\d+)(?:,(\d+))? @@/.exec(row);
    if (hunk) for (let i = 0; i < Number(hunk[2] ?? 1); i += 1) added.push({ file, line: Number(hunk[1]) + i });
  }
  return added;
}

// The parts of an lcov report about files that `isCurrent` accepts: after a later edit the line numbers are wrong.
export const currentRecords = (text, isCurrent) => text.split(/(?<=^end_of_record\r?\n)/m)
  .filter((record) => { const sf = /^SF:(.+)$/m.exec(record); return sf && isCurrent(norm(sf[1])); }).join('');

// Only lines the report knows about count: types, comments and brackets cannot be run.
export function changedLineCoverage(diff, lcov) {
  const files = readLcov(lcov);
  const known = addedLines(diff).map((x) => ({ ...x, hits: files.get(x.file)?.get(x.line) })).filter((x) => x.hits !== undefined);
  return { total: known.length, uncovered: known.filter((x) => x.hits === 0).map(({ file, line }) => `${file}:${line}`) };
}
