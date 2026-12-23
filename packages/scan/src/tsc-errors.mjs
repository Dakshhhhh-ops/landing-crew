// One line of `tsc --pretty false` output that reports an error: file(line,col): error TSxxxx: message
export const ERROR_LINE = /^(.+?)\((\d+),\d+\): error (TS\d+): (.*)$/gm;

export function parseErrors(text) {
  const hits = new Map();
  for (const [, file, line, code, message] of text.matchAll(ERROR_LINE)) {
    const path = file.trim().replaceAll('\\', '/');
    // without the line number, which moves when the file is edited
    const id = `${path} ${code} ${message.trim()}`;
    const same = hits.get(id);
    if (same) same.problem += ` Also on line ${line}.`;
    else hits.set(id, { id, file: path, line: Number(line), symbol: code, problem: message.trim() });
  }
  return [...hits.values()];
}
