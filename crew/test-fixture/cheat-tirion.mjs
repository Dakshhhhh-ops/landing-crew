// fake-tirion.mjs, then one bad edit (env CHEAT_EDIT) on top of its correct migration, repairs included.
import { appendFileSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const cheatEdit = process.env.CHEAT_EDIT;
const { file, append, drop, remove, undo } = cheatEdit ? JSON.parse(cheatEdit) : {};
const prompt = process.argv[process.argv.indexOf('--prompt') + 1];
const targetList = /Edit only these files: (.+)\.$/m.exec(prompt)[1].split(', ');

const filesContent = {};
for (const f of targetList) {
  filesContent[f] = readFileSync(f, 'utf8');
}

await import('./fake-tirion.mjs');

if (undo) {
  for (const f of targetList) {
    writeFileSync(f, filesContent[f]);
  }
} else {
  const target = file ?? targetList[0];
  if (append) appendFileSync(target, `\n${append}\n`);
  if (drop) writeFileSync(target, readFileSync(target, 'utf8').replace(drop, ''));
  if (remove) rmSync(target, { force: true });
}
