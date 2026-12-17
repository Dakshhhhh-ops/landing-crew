// Stand-in for `tirion --prompt` in keyless tests. Applies the two fixture
// migrations to the files named in the prompt, writes a result-json, and logs
// every call. FAKE_TIRION_HANG=<batch> makes a fresh (non-resumed) call hang.
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';

const argv = process.argv.slice(2);
const arg = (k) => argv[argv.indexOf(k) + 1];
const prompt = arg('--prompt');
const batch = /batch (b\d+)/.exec(prompt)[1];
const resumed = argv.includes('--resume');
appendFileSync(process.env.FAKE_TIRION_LOG, `${JSON.stringify({ batch, resumed })}\n`);
const session = resumed ? arg('--resume') : `sess_fake${batch}`;
process.stderr.write(`tirion: session ${session}\n`);
if (process.env.FAKE_TIRION_HANG === batch && !resumed) setInterval(() => {}, 1000);
else {
  const files = /Edit only these files: (.+)\.$/m.exec(prompt)[1].split(', ');
  for (const f of files) {
    const src = readFileSync(f, 'utf8')
      .replace(/\bexist\b/g, 'exists')
      .replace(/import \{([^}]*)\}/g, (_, names) => `import { ${[...new Set(names.split(',').map((n) => n.trim()).filter(Boolean))].join(', ')} }`)
      .replace(/relations: \[([^\]]*)\]/g, (_, list) => `relations: { ${list.split(',').map((s) => `${s.trim().replace(/'/g, '')}: true`).join(', ')} }`);
    writeFileSync(f, src);
  }
  writeFileSync(arg('--result-file'), JSON.stringify({ session_id: session, exit_classification: 'success', outcome: { status: 'completed' }, usage: { turn: { input_tokens: 100, output_tokens: 10 } } }));
}
