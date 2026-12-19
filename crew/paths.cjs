// Paths from the command line may only point inside the folder the tool was started in.
const path = require('node:path');

exports.insideProject = (input) => {
  const root = process.cwd() + path.sep;
  const full = path.resolve(root, input);
  if (!full.startsWith(root)) throw new Error(`path is outside ${root}: ${input}`);
  return full;
};
