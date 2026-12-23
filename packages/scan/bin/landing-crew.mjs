#!/usr/bin/env node
// landing-crew scan [folder] --pkg <name>: what a night would do with a TypeScript repo. Reads only, sends nothing.
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { ScanError, formatText, scan } from '../src/scan.mjs';

const USAGE = `usage: landing-crew scan [folder] --pkg <name> [--tsconfig tsconfig.json] [--json]
       landing-crew --help | --version`;

function fail(message, code) {
  console.error(message);
  process.exit(code);
}

function args() {
  try {
    return parseArgs({
      allowPositionals: true,
      options: { pkg: { type: 'string' }, tsconfig: { type: 'string' }, json: { type: 'boolean' }, help: { type: 'boolean' }, version: { type: 'boolean' } },
    });
  } catch (e) {
    return fail(`${e.message}\n${USAGE}`, 2);
  }
}

const { values, positionals } = args();
if (values.help) {
  console.log(USAGE);
} else if (values.version) {
  console.log(JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version);
} else {
  const [command, folder, ...rest] = positionals;
  if (command !== 'scan' || rest.length) fail(`unknown command: ${positionals.join(' ') || '(none)'}\n${USAGE}`, 2);
  if (!values.pkg) fail(`--pkg is missing: name the package whose deprecated uses to count\n${USAGE}`, 2);
  try {
    const result = scan({ folder, pkg: values.pkg, tsconfig: values.tsconfig });
    console.log(values.json ? JSON.stringify(result, null, 2) : formatText(result));
  } catch (e) {
    fail(e instanceof ScanError ? e.message : `scan failed: ${e.message}`, 1);
  }
}
