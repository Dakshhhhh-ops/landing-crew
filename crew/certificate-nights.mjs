// The nights shown on the certificate page, and their logs as a short event list for the replay.
export const nights = [
  { id: 'shift2-deprecations', shift: 2, name: 'Shift 2: deprecated calls' },
  { id: 'shift2-compile-errors', shift: 2, name: 'Shift 2: compile errors' },
  { id: 'shift2-behaviour', shift: 2, name: 'Shift 2: behaviour' },
  { id: 'shift2-sonar-bugs', shift: 2, name: 'Shift 2: SonarQube bugs' },
  { id: 'shift3-behaviour', shift: 3, name: 'Shift 3: behaviour' },
  { id: 'shift3-sonar-bugs', shift: 3, name: 'Shift 3: SonarQube bugs' },
];

/** One object per log line, with its line number. */
export const readLog = (text) => text.split('\n').flatMap((l, i) => {
  if (!l.trim()) return [];
  // a kill can leave a half-written line
  try { return [{ ...JSON.parse(l), line: i + 1 }]; } catch { return []; }
});

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const LEFT_OUT = new Set(['checkpoint', 'handoff']);

// [who, what the page says]. A third value marks the event on the timeline.
const SAY = {
  'scout.planned': (e) => ['Scout', `planned ${plural(e.deprecatedUses, 'item')} in ${e.batches} ${e.batches === 1 ? 'batch' : 'batches'}`],
  'night.started': () => ['Omega', 'started the night'],
  'night.resumed': (e) => ['Omega', `resumed the night and skipped ${plural(e.skipping.filter((s) => s !== 'input').length, 'finished step')}`],
  'night.finished': (e) => ['Omega', `ended the night (${e.status})`],
  'migrate.started': (e) => ['Tirion', `${e.resume ? 'goes on in the same session' : 'starts'}, call ${e.attempt}, ${plural(e.files.length, 'file')}, model ${e.model}`],
  'migrate.session': (e) => ['Tirion', `opened ${e.session}`],
  'migrate.done': (e) => ['Tirion', `finished its edit (exit ${e.exit})`],
  'migrate.skip': (e) => ['Omega', `skipped the edit: ${e.reason}`],
  'migrate.retryable': (e) => ['Tirion', `lost this call (${e.outcome}); it is tried again`, 'no'],
  'tirion.interrupted': () => ['Omega', 'found the Tirion call that the stop had cut off'],
  'repair.done': (e) => ['Tirion', `finished a repair (exit ${e.exit})`],
  'handoff.resumed': (e) => ['Omega', `picked up the open handoff to the ${e.role} again`],
  'verify.not-tested': (e) => ['Verifier', `ran no tests: ${e.reason}`],
  'verify.fail': (e) => ['Verifier', `said no: ${e.reasons.join(' | ')}`, 'no'],
  'verify.repair': () => ['Verifier', 'sent the batch back to Tirion'],
  'verify.pass': () => ['Verifier', 'passed the batch'],
  'land.committed': (e) => ['Lander', `committed ${e.sha.slice(0, 8)}`, 'commit'],
  'land.refused': () => ['Lander', 'refused the batch; nothing was committed', 'no'],
  'gate.pull-request': (e) => ['Gate', `uses pull request #${e.number}`],
  'gate.started': () => ['Gate', 'started a SonarQube scan'],
  'gate.done': (e) => (e.status === 'OK' ? ['Gate', `SonarQube passed it, ${plural(e.issues, 'issue')}`, 'pass'] : ['Gate', e.reason, 'no']),
  'sonar.measured': (e) => ['Herald', `read the project's SonarQube figures (${e.when})`],
  'tests.full.started': () => ['Verifier', "started seerr's whole test suite"],
  'tests.full': (e) => ['Verifier', `whole test suite ${e.status}`, e.status === 'passed' ? 'pass' : 'no'],
  'report.written': (e) => ['Herald', `wrote the morning report: ${e.verdict}`],
};
// Who holds the batch after an event; null means nobody does.
const HOLDS = {
  'migrate.started': 'Tirion', 'migrate.done': 'Verifier', 'repair.done': 'Verifier', 'verify.pass': 'Lander', 'verify.fail': null,
  'land.committed': 'Gate', 'gate.started': 'Gate', 'gate.done': null, 'land.refused': null, 'tests.full.started': 'Verifier', 'tests.full': null,
};
const ROLES = { migrator: 'Tirion', verifier: 'Verifier', lander: 'Lander', gate: 'Gate' };
const holder = (e) => (e.event === 'handoff.resumed' ? ROLES[e.role] : HOLDS[e.event]);

function modeOf(shift, ts, sixHours) {
  if (shift === 3) return 'supervised';
  return ts >= sixHours.from && ts <= sixHours.to ? 'unattended' : 'outside';
}

/** Events and work bars on one clock, in seconds. Time in which the crew was stopped is taken out and listed in `stops`. */
export function replay({ shift, name, events }, sixHours) {
  const repo = events.find((e) => e.repo)?.repo ?? '';
  const clean = (s) => {
    const short = (repo ? s.replaceAll(`${repo}\\`, '') : s).replace(/\s+/g, ' ');
    return short.length > 220 ? `${short.slice(0, 220)}...` : short;
  };
  const ids = [...new Set(events.map((e) => e.batch).filter((b) => /^b\d+$/.test(b ?? '')))].sort((a, b) => a.localeCompare(b));
  const lanes = ['night', ...ids];
  const out = { name, lanes, stops: [], bars: [], events: [], leftOut: events.filter((e) => LEFT_OUT.has(e.event)).length };
  const open = new Map();
  let clock = 0;
  let last = Date.parse(events[0].ts);
  const hold = (lane, role) => {
    const bar = open.get(lane);
    if (bar && bar.role === role) return;
    if (bar && clock > bar.from) out.bars.push([lane, bar.role, bar.from, clock]);
    if (role) open.set(lane, { role, from: clock });
    else open.delete(lane);
  };
  for (const e of events) {
    const passed = Math.max(0, Date.parse(e.ts) - last) / 1000;
    last = Date.parse(e.ts);
    if (e.event === 'night.resumed') {
      for (const lane of [...open.keys()]) hold(lane, null);
      out.stops.push([clock, Math.round(passed)]);
    } else clock = Math.round((clock + passed) * 10) / 10;
    if (LEFT_OUT.has(e.event)) continue;
    const lane = Math.max(0, lanes.indexOf(e.batch));
    if (holder(e) !== undefined) hold(lane, holder(e));
    const [who, what, mark = ''] = SAY[e.event]?.(e) ?? ['Crew', e.event];
    out.events.push([clock, e.ts, lane, who, clean(what), mark, e.line, modeOf(shift, e.ts, sixHours)]);
  }
  for (const lane of [...open.keys()]) hold(lane, null);
  return { ...out, length: clock };
}
