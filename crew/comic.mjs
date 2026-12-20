// The morning comic: one panel per batch, drawn from the same run data as the morning report. Nothing is made up:
// each speech bubble is a real Omega mailbox handoff, or for a batch from before the mailbox, its batch journal.
// Usage: node crew/comic.mjs <runDir>   (writes <runDir>/morning-comic.svg)
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Mailbox } from './handoffs.mjs';
import { loadRun } from './journey.mjs';
import paths from './paths.cjs';
import { renderReport, stateOf } from './report.mjs';

const W = 340; const H = 420; const GAP = 18; const COLS = 4; const MAX_BATCHES = 16; const ROWS = 6;
const CAST = { scout: ['Scout', '#f4a261'], migrator: ['Tirion', '#6c5ce7'], verifier: ['Verifier', '#00b894'], lander: ['Lander', '#0984e3'], gate: ['Gate', '#e17055'], herald: ['Herald', '#e1b12c'], human: ['You', '#636e72'] };
const STAMP = { committed: ['LANDED', '#00a383'], refused: ['REFUSED', '#d63031'], deferred: ['DEFERRED', '#e17055'], unfinished: ['UNFINISHED', '#636e72'], 'not started': ['NOT STARTED', '#636e72'] };
const SAD = /fail|refus|broken|error|deferred|back to tirion/i;
const FONT = 'font-family="Comic Sans MS, Comic Neue, Chalkboard SE, sans-serif"';

const plain = (v) => String(v ?? '').replace(/[\p{Cc}\s]+/gu, ' ').trim();
const esc = (v) => plain(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : word.endsWith('ch') ? 'es' : 's'}`;
function wrap(text, width, max) {
  const out = [''];
  for (let word of plain(text).split(' ')) {
    if (word.length > width) word = `${word.slice(0, width - 1)}…`;
    if (`${out.at(-1)} ${word}`.trim().length > width) out.push(word); else out[out.length - 1] = `${out.at(-1)} ${word}`.trim();
  }
  return out.length > max ? [...out.slice(0, max - 1), `${out[max - 1].slice(0, width - 1)}…`] : out;
}
const text = (x, y, lines, size, more = '') =>
  `<text x="${x}" y="${y}" font-size="${size}" ${FONT} ${more}>${lines.map((l, i) => `<tspan x="${x}" dy="${i ? size + 3 : 0}">${esc(l)}</tspan>`).join('')}</text>`;

function person(role, x, y, sad) {
  const [name, colour] = CAST[role] ?? [role, '#b2bec3'];
  const mouth = sad ? `M${x - 5} ${y + 7} Q${x} ${y + 2} ${x + 5} ${y + 7}` : `M${x - 5} ${y + 4} Q${x} ${y + 10} ${x + 5} ${y + 4}`;
  // Tirion is the only model on the crew, so it is the one with an antenna
  const antenna = role === 'migrator' ? `<line x1="${x}" y1="${y - 13}" x2="${x}" y2="${y - 20}" stroke="#2d3436" stroke-width="2"/><circle cx="${x}" cy="${y - 21}" r="3" fill="#fd79a8"/>` : '';
  return `${antenna}<circle cx="${x}" cy="${y}" r="13" fill="${colour}" stroke="#2d3436" stroke-width="2"/><circle cx="${x - 4}" cy="${y - 3}" r="1.8" fill="#2d3436"/><circle cx="${x + 4}" cy="${y - 3}" r="1.8" fill="#2d3436"/><path d="${mouth}" fill="none" stroke="#2d3436" stroke-width="1.8"/>${text(x, y + 24, [name], 9, 'text-anchor="middle"')}`;
}

// What each role said about this batch: the mailbox chain, else the batch journal (nights before the mailbox).
function beats(b, j, handoffs) {
  const chain = handoffs.filter((h) => h.batch === b.id && h.from !== 'scout' && h.to !== 'human');
  if (chain.length) return chain.map((h) => ({ role: h.from, text: h.to === 'migrator' ? `Back to Tirion: ${h.text}` : h.text }));
  const { migrated: m, verified: v, landed: l, sonar: s } = j;
  return [
    m && { role: 'migrator', text: m.changedFiles ? `${plural(m.changedFiles.length, 'file')} changed` : `Tirion exit ${m.exit}` },
    v && { role: 'verifier', text: v.ok ? `checks passed${v.tests?.files?.length ? `, ${plural(v.tests.files.length, 'test file')} run` : ''}` : `${plural(v.reasons?.length ?? 0, 'check')} failed: ${v.reasons?.[0] ?? ''}` },
    l && { role: 'lander', text: l.status === 'committed' ? `commit ${String(l.sha).slice(0, 8)}` : `${l.status}: ${(l.reasons ?? []).join('; ') || 'no reason recorded'}` },
    s && { role: 'gate', text: `SonarQube ${s.status}${s.reason ? `: ${s.reason}` : ''}` },
  ].filter(Boolean);
}

function frame(x, y, fill, body) {
  return `<g><rect class="panel" x="${x}" y="${y}" width="${W}" height="${H}" rx="14" fill="${fill}" stroke="#2d3436" stroke-width="3"/>${body}</g>`;
}

function batchPanel(x, y, b, j, handoffs, unit) {
  let rows = beats(b, j, handoffs);
  if (rows.length > ROWS) rows = [...rows.slice(0, 2), { skip: rows.length - 5 }, ...rows.slice(-3)];
  const state = stateOf(j);
  const [word, colour] = STAMP[state];
  const stamp = state === 'committed' && j.landed.sha ? `${word} ${String(j.landed.sha).slice(0, 8)}` : word;
  const body = rows.map((r, i) => {
    const top = y + 80 + i * 46;
    if (r.skip) return text(x + W / 2, top + 20, [`… ${plural(r.skip, 'more handoff')} …`], 11, 'text-anchor="middle" font-style="italic" fill="#636e72"');
    const left = i % 2 === 0;
    const sad = SAD.test(r.text);
    const bx = left ? x + 50 : x + 12;
    const tail = left ? `${bx},${top + 12} ${bx - 9},${top + 16} ${bx},${top + 22}` : `${bx + W - 62},${top + 12} ${bx + W - 53},${top + 16} ${bx + W - 62},${top + 22}`;
    return `${person(r.role, left ? x + 28 : x + W - 28, top + 14, sad)}<rect x="${bx}" y="${top}" width="${W - 62}" height="36" rx="10" fill="${sad ? '#ffeaea' : '#fff'}" stroke="#2d3436" stroke-width="1.5"/><polygon points="${tail}" fill="${sad ? '#ffeaea' : '#fff'}" stroke="#2d3436" stroke-width="1.5"/>${text(bx + 8, top + 15, wrap(r.text, 44, 2), 11)}`;
  }).join('');
  const work = b.hits ? `Scout: ${plural(b.hits.length, unit)} in ${plural(b.files?.length ?? 0, 'file')}` : 'Scout: work not recorded';
  return frame(x, y, '#fffdf6', `${text(x + 14, y + 28, [b.id], 18, 'font-weight="bold"')}<rect x="${x + 12}" y="${y + 40}" width="${W - 24}" height="28" fill="#ffeaa7" stroke="#2d3436" stroke-width="1.5"/>${text(x + 20, y + 59, wrap(work, 48, 1), 12)}${body}${!rows.length ? text(x + W / 2, y + 190, [state === 'not started' ? 'The night ended before this batch.' : 'Nothing recorded.'], 12, 'text-anchor="middle" fill="#636e72"') : ''}<g transform="rotate(-6 ${x + W - 90} ${y + H - 26})"><rect x="${x + W - 190}" y="${y + H - 44}" width="170" height="32" rx="6" fill="none" stroke="${colour}" stroke-width="3"/>${text(x + W - 105, y + H - 22, [stamp], 15, `text-anchor="middle" font-weight="bold" fill="${colour}"`)}</g>`);
}

export function renderComic(run) {
  const { night, plan, journals = [], events = [], handoffs = [] } = run;
  const { summary } = renderReport(run);
  const byId = new Map(journals.map((j) => [j.id, j]));
  const batches = plan?.batches ?? [];
  const unit = plan?.unit ?? 'deprecated use';
  const shown = batches.slice(0, MAX_BATCHES);
  const panels = shown.length + 2;
  const cols = Math.min(COLS, panels);
  const width = cols * W + (cols + 1) * GAP;
  const height = Math.ceil(panels / cols) * (H + GAP) + GAP + 26;
  const at = (i) => [GAP + (i % cols) * (W + GAP), GAP + Math.floor(i / cols) * (H + GAP)];

  const start = events.find((e) => e.ts)?.ts;
  const stars = [[40, 60], [290, 40], [250, 120], [70, 170], [300, 210], [30, 300]].map(([sx, sy]) => `<circle cx="${at(0)[0] + sx}" cy="${at(0)[1] + sy}" r="2" fill="#ffeaa7"/>`).join('');
  const [tx, ty] = at(0);
  const title = frame(tx, ty, '#2d3561', `${stars}<circle cx="${tx + W - 60}" cy="${ty + 70}" r="30" fill="#ffeaa7"/><circle cx="${tx + W - 48}" cy="${ty + 62}" r="27" fill="#2d3561"/>`
    + text(tx + 24, ty + 70, ['Night shift'], 30, 'font-weight="bold" fill="#fff"')
    + text(tx + 24, ty + 110, wrap(night, 30, 2), 16, 'fill="#ffeaa7"')
    + text(tx + 24, ty + 160, [plural(batches.length, 'batch'), `${summary.committed} landed`, start ? `started ${start.slice(0, 16).replace('T', ' ')} UTC` : 'start not recorded'], 14, 'fill="#fff"')
    + `<rect x="${tx + 14}" y="${ty + 250}" width="${W - 28}" height="80" rx="12" fill="#3d4b7a"/>`
    + Object.keys(CAST).filter((r) => r !== 'human').map((r, i) => person(r, tx + 44 + i * 50, ty + 282, false)).join('')
    + text(tx + 24, ty + 366, ['The crew'], 12, 'fill="#dfe6e9"'));

  const lastCommit = events.findLastIndex((e) => e.event === 'land.committed');
  const suite = events.findLast((e, i) => e.event === 'tests.full' && i > lastCommit);
  const tokens = journals.reduce((n, j) => n + (j.migrated?.usage?.input ?? 0) + (j.migrated?.usage?.output ?? 0), 0);
  const toHuman = handoffs.findLast((h) => h.to === 'human');
  const [mx, my] = at(panels - 1);
  const morning = frame(mx, my, '#fff4d6', `<circle cx="${mx + W - 60}" cy="${my + 64}" r="32" fill="#fdcb6e" stroke="#e1b12c" stroke-width="3"/>`
    + text(mx + 20, my + 46, ['Good morning'], 24, 'font-weight="bold"')
    + person('herald', mx + 40, my + 120, summary.verdict !== 'READY FOR REVIEW')
    + `<rect x="${mx + 66}" y="${my + 96}" width="${W - 80}" height="62" rx="10" fill="#fff" stroke="#2d3436" stroke-width="1.5"/>`
    + text(mx + 76, my + 116, wrap(toHuman?.text ?? `${summary.verdict}: ${summary.committed} of ${batches.length} landed`, 38, 3), 11)
    + text(mx + 20, my + 200, [
      ...wrap(`Verdict: ${summary.verdict}`, 44, 1),
      ...(summary.reasons ?? []).slice(0, 2).flatMap((r) => wrap(`• ${r}`, 44, 2)),
      !summary.committed ? 'Full test suite: nothing landed to test' : suite ? `Full test suite: ${suite.status}${suite.exit === undefined ? '' : ` (exit ${suite.exit})`}` : 'Full test suite: not run',
      tokens ? `Tirion tokens: ${tokens.toLocaleString('en-US')}` : 'Tirion tokens: not measured',
      batches.length > shown.length ? `+${batches.length - shown.length} batches not drawn, see the report` : 'Details: morning-report.md',
    ], 12));

  const body = shown.map((b, i) => batchPanel(...at(i + 1), b, byId.get(b.id) ?? { id: b.id }, handoffs, unit)).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="#f5f0e1"/>${title}${body}${morning}${text(GAP, height - 14, [`Every bubble is a real handoff or journal entry from runs/${night}. Tirion is the only model; the rest of the crew is code.`], 11, 'fill="#636e72"')}</svg>\n`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!process.argv[2]) { console.error('usage: node crew/comic.mjs <runDir>'); process.exit(2); }
  const dir = paths.insideProject(process.argv[2]);
  const run = await loadRun(dir);
  writeFileSync(join(dir, 'morning-comic.svg'), renderComic({ ...run, handoffs: await new Mailbox(dir, run.night).timeline() }));
  console.log('wrote morning-comic.svg');
}
