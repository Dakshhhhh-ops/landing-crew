// Paths from the command line may only point inside the folder the tool was started in.
const fs = require('node:fs');
const path = require('node:path');

exports.insideProject = require('../packages/scan/src/inside-project.cjs').insideProject;

// A new temporary folder in work/. work/ is git-ignored, so a fresh clone does not have it yet.
exports.tempInWork = (prefix) => {
  const work = path.join(__dirname, '..', 'work');
  fs.mkdirSync(work, { recursive: true });
  return fs.mkdtempSync(path.join(work, prefix));
};
