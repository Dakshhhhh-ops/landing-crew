// Stand-in for `tirion --prompt` in keyless tests. Applies the two fixture
// migrations to the files named in the prompt, writes a result-json, and logs
// every call. FAKE_TIRION_HANG=<batch> makes a fresh (non-resumed) call hang.
// FAKE_TIRION_MODES={"<model>":"<mode>"} makes a model fail: quota, quota-once, stall, crash, or in a repair only: repair-down (server error), repair-busy (rate limit, retry in 0s). FAKE_TIRION_SKEPTIC_MODES: the same for the Skeptic.
// FAKE_TIRION_STAGES=add|commit: it stages or commits its work, though told not to.
// FAKE_TIRION_LEAVES_STAGED=<file>: with BAD_FIRST, stages a bad line in this file; the repair takes it back in the working tree only.
// FAKE_TIRION_KILLS_CREW=<marker file>: the first repair kills the crew that started it, then ends.
// FAKE_TIRION_BAD_FIRST=<batch>: its first edit does not compile; the repair is right.
// FAKE_TIRION_BAD_GATE_REPAIR=<batch>: its first repair after a SonarQube finding does not compile.
// FAKE_TIRION_OUTSIDE_FIRST=<batch>: its first edit also writes src/away.ts, a file it was not given; the repair takes it back.
// FAKE_TIRION_PRINTS=<text>: prints this text on stderr, as a tool's output would be.
// FAKE_TIRION_MCP=<tool>,<tool>: a repair after a SonarQube finding calls these sonarqube MCP tools, those its prompt names.
// FAKE_TIRION_PROMPTS=<file>: every prompt it gets is added to this file.
// `sessions export <id> --json --output <file>` writes the tool events of that session, as the real one does.
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const argv = process.argv.slice(2);
const eventsFile = `${process.env.FAKE_TIRION_LOG}.events.jsonl`;
if (argv[0] === 'sessions' && argv[1] === 'export') {
  const events = existsSync(eventsFile) ? readFileSync(eventsFile, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
  writeFileSync(argv[argv.indexOf('--output') + 1], JSON.stringify({ events: events.filter((e) => e.session === argv[2]) }));
  process.exit(0);
}
const arg = (k) => argv[argv.indexOf(k) + 1];
const prompt = arg('--prompt') === '-' ? readFileSync(0, 'utf8') : arg('--prompt');
const batch = /batch (b\d+)/.exec(prompt)?.[1] ?? 'skeptic'; // the Skeptic sends its prompt on stdin
const resumed = argv.includes('--resume');
const model = arg('--build-base-model');
const log = process.env.FAKE_TIRION_LOG;
const earlier = existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
appendFileSync(log, `${JSON.stringify({ batch, resumed, model, configSet: argv.includes('--config-set') ? arg('--config-set') : null })}\n`);
if (process.env.FAKE_TIRION_PROMPTS) appendFileSync(process.env.FAKE_TIRION_PROMPTS, `${JSON.stringify({ batch, resumed, prompt })}\n`);
const session = resumed ? arg('--resume') : `sess_fake${batch}`;
const mode = JSON.parse((batch === 'skeptic' ? process.env.FAKE_TIRION_SKEPTIC_MODES : process.env.FAKE_TIRION_MODES) ?? '{}')[model];

// like the real one: usage.turn is this run, usage.session adds up over every run of the session
const before = earlier.filter((c) => c.batch === batch).length;
const finish = (code, more = {}) => {
  const turn = { input_tokens: 100, output_tokens: 10, estimated_usd_micros: 20, provider_request_attempts: 1 };
  const total = Object.fromEntries(Object.entries(turn).map(([k, v]) => [k, v * (before + 1)]));
  writeFileSync(arg('--result-file'), JSON.stringify({ session_id: session, exit_code: code, exit_classification: code ? 'failure' : 'success', outcome: { status: code ? 'failed' : 'completed' }, effective_model: model, usage: { turn, session: total }, ...more }));
  if (more.error) process.stderr.write(`error: ${more.error}\n`);
  process.exitCode = code;
};
// error texts copied from real Tirion 0.5.0 runs
const quota = `provider request failed: Google rejected request (RESOURCE_EXHAUSTED): You exceeded your current quota, please check your plan and billing details. Quota exceeded for metric: generativelanguage.googleapis.com/generate_content_free_tier_requests, limit: 20, model: ${process.env.FAKE_TIRION_QUOTA_MODEL ?? model}, description: Generate content requests per day limit exceeded on Free Tier. Please retry in ${process.env.FAKE_TIRION_RETRY ?? '6h3m23.17s'}.`;

process.stderr.write(`tirion: session ${session}\n`);
if (process.env.FAKE_TIRION_PRINTS) process.stderr.write(`${process.env.FAKE_TIRION_PRINTS}\n`); // what a tool printed
const killMark = process.env.FAKE_TIRION_KILLS_CREW;
// a hanging one ends when the crew that started it is gone, so tests leave nothing running
// the pid is kept: on Linux process.ppid turns into the new (living) parent once the crew dies
const crew = process.ppid;
const hang = () => setInterval(() => { try { process.kill(crew, 0); } catch { process.exit(1); } }, 200);
if (killMark && prompt.includes('repair.') && !existsSync(killMark)) {
  writeFileSync(killMark, '');
  process.kill(process.ppid, 'SIGKILL');
} else if (process.env.FAKE_TIRION_HANG === batch && !resumed) hang();
else if (mode === 'crash') {
  process.stderr.write("thread 'tokio-rt-worker' has overflowed its stack\n");
  process.exitCode = 101;
} else if (mode === 'repair-down' && prompt.includes('repair.')) finish(1, { error: 'provider request failed: Google rejected request (UNAVAILABLE): The service is currently unavailable.' });
else if (mode === 'repair-busy' && prompt.includes('repair.')) finish(1, { error: 'provider request failed: Google rejected request (RESOURCE_EXHAUSTED): rate limit reached. Please retry in 0s.' });
else if (mode === 'quota' || (mode === 'quota-once' && !earlier.some((c) => c.model === model))) finish(1, { error: quota });
else if (mode === 'stall') {
  process.stderr.write('tirion: provider retry 1, server error, retrying in 0s, The model is overloaded. Please try again later.\n');
  hang();
} else if (process.env.FAKE_TIRION_BAD_FIRST === batch && !resumed) {
  // a first try that does not compile, so the crew has to send it back
  const f = /Edit only these files: (.+)\.$/m.exec(prompt)[1].split(', ')[0];
  writeFileSync(f, `${readFileSync(f, 'utf8')}\nexport const broken: number = 'x';\n`);
  const staged = process.env.FAKE_TIRION_LEAVES_STAGED;
  if (staged) {
    appendFileSync(staged, '\nexport const leftover = 1;\n');
    spawnSync(process.env.GIT_EXE ?? 'git', ['add', '--', staged]);
  }
  finish(0);
} else {
  const files = /Edit only these files: (.+)\.$/m.exec(prompt)[1].split(', ');
  if (process.env.FAKE_TIRION_LEAVES_STAGED && resumed) {
    const file = process.env.FAKE_TIRION_LEAVES_STAGED;
    const orig = spawnSync(process.env.GIT_EXE ?? 'git', ['show', `HEAD:${file}`], { encoding: 'utf8' }).stdout;
    writeFileSync(file, orig);
  }
  if (process.env.FAKE_TIRION_WRITES_TESTS && prompt.includes('no test runs') && prompt.includes('You may also add tests')) writeFileSync(files[0].replace(/\.ts$/, '.test.ts'), `import './${files[0].slice(4, -3)}';\n`);
  for (const f of files) {
    const src = readFileSync(f, 'utf8')
      .replace(/\nexport const broken.*\n/, '')
      .replace(/\bexist\b/g, 'exists')
      .replace(/import \{([^}]*)\}/g, (_, names) => `import { ${[...new Set(names.split(',').map((n) => n.trim()).filter(Boolean))].join(', ')} }`)
      .replace(/relations: \[([^\]]*)\]/g, (_, list) => `relations: { ${list.split(',').map((s) => `${s.trim().replace(/'/g, '')}: true`).join(', ')} }`);
    if (process.env.FAKE_TIRION_STAGES) process.on('exit', () => spawnSync(process.env.GIT_EXE ?? 'git', process.env.FAKE_TIRION_STAGES === 'commit' ? ['commit', '-qam', 'mine'] : ['add', '-A']));
    const broken = process.env.FAKE_TIRION_BAD_GATE_REPAIR === batch ? "\nexport const broken: number = 'x';\n" : '';
    writeFileSync(f, prompt.includes('SonarQube found') ? `${src}// tidied\n${broken}` : src);
  }
  if (process.env.FAKE_TIRION_OUTSIDE_FIRST === batch) {
    if (resumed) rmSync('src/away.ts', { force: true });
    else writeFileSync('src/away.ts', 'export const more = 1;\n');
  }
  const tools = prompt.includes('SonarQube found') ? (process.env.FAKE_TIRION_MCP ?? '').split(',').filter((t) => t && prompt.includes(`mcp__sonarqube__${t}`)) : [];
  for (const tool of ['read_slice', ...tools.map((t) => `mcp__sonarqube__${t}`)]) {
    appendFileSync(eventsFile, `${JSON.stringify({ session, kind: 'tool_started', ts_unix_ms: Date.now(), payload: { tool } })}\n`);
  }
  finish(0);
}
