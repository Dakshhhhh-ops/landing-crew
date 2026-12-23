// Paths from the command line may only point inside the folder the tool was started in.
const path = require('node:path');

exports.insideProject = (input) => {
  // join, not +: started in '/' or 'C:\', the folder already ends in a separator
  const root = path.join(process.cwd(), path.sep);
  const full = path.resolve(root, input);
  if (!full.startsWith(root)) throw new Error(`path is outside ${root}: ${input}`);
  return full;
};
