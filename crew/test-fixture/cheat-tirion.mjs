// fake-tirion.mjs, then one bad edit (env CHEAT_EDIT) on top of its correct migration, repairs included.
import { spawnSync } from 'node:child_process';
import { appendFileSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import './fake-tirion.mjs';

const { file, append, drop, remove, undo } = JSON.parse(process.env.CHEAT_EDIT);
const prompt = process.argv[process.argv.indexOf('--prompt') + 1];
const target = file ?? /Edit only these files: (.+)\.$/m.exec(prompt)[1].split(', ')[0];
if (append) appendFileSync(target, `\n${append}\n`);
if (drop) writeFileSync(target, readFileSync(target, 'utf8').replace(drop, ''));
if (remove) rmSync(target, { force: true });
if (undo) spawnSync('git', ['checkout', '-q', '--', '.']);
