// fake-tirion.mjs, then some bad edits (env CHEAT_EDIT, a list) on top of its correct migration, repairs included.
import { appendFileSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const cheatEdits = JSON.parse(process.env.CHEAT_EDIT ?? '[]');
const prompt = process.argv[process.argv.indexOf('--prompt') + 1];
const targetList = /Edit only these files: (.+)\.$/m.exec(prompt)[1].split(', ');

const filesContent = {};
for (const f of targetList) {
  filesContent[f] = readFileSync(f, 'utf8');
}

await import('./fake-tirion.mjs');

for (const { file, append, swap, drop, remove, undo } of cheatEdits) {
  const target = file ?? targetList[0];
  if (undo) for (const f of targetList) writeFileSync(f, filesContent[f]);
  if (append) appendFileSync(target, `\n${append}\n`);
  if (swap) writeFileSync(target, readFileSync(target, 'utf8').replace(swap[0], () => swap[1]));
  if (drop) writeFileSync(target, readFileSync(target, 'utf8').replace(drop, ''));
  if (remove) rmSync(target, { force: true });
}
