// Paths from the command line may only point inside the folder the tool was started in.
const fs = require('node:fs');
const path = require('node:path');

exports.insideProject = (input) => {
  // join, not +: started in '/' or 'C:\', the folder already ends in a separator
  const root = path.join(process.cwd(), path.sep);
  const full = path.resolve(root, input);
  if (!full.startsWith(root)) throw new Error(`path is outside ${root}: ${input}`);
  return full;
};

// A new temporary folder in work/. work/ is git-ignored, so a fresh clone does not have it yet.
exports.tempInWork = (prefix) => {
  const work = path.join(__dirname, '..', 'work');
  fs.mkdirSync(work, { recursive: true });
  return fs.mkdtempSync(path.join(work, prefix));
};
