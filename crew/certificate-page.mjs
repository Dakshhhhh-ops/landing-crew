// Draws the certificate as one self-contained HTML page. No figure is written here: they all come from certificate.mjs.
const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ESCAPES[c]);

// Everything put into html`...` is escaped, except what html`...` itself made.
class Safe { constructor(text) { this.text = text; } }
function put(v) {
  if (v instanceof Safe) return v.text;
  if (Array.isArray(v)) return v.map(put).join('');
  return v === null || v === undefined || v === false ? '' : esc(v);
}
const html = (parts, ...values) => new Safe(parts.reduce((all, part, i) => all + put(values[i - 1]) + part));

const a = ({ label, url }) => html`<a href="${/^https:\/\//.test(url ?? '') ? url : '#'}">${label}</a>`;
const links = (list) => html`<span class="links">${list.map(a)}</span>`;
const evidence = (id, label = 'evidence') => html`<a class="ev" href="#c-${id}">${label}</a>`;

// Tables turn into stacked cards on a phone, so each cell repeats its column name.
const table = (caption, heads, rows) => html`<div class="scroll"><table><caption>${caption}</caption><thead><tr>${heads.map((h) => html`<th scope="col">${h}</th>`)}</tr></thead>
<tbody>${rows.map(({ id, cells }) => html`<tr${id ? html` id="${id}"` : ''}>${cells.map((c, i) => html`<td data-label="${heads[i]}">${c}</td>`)}</tr>`)}</tbody></table></div>`;

const SECTIONS = [
  ['briefing', 'Morning briefing'], ['nearly', 'What nearly broke'], ['impact', 'Migration impact'], ['timeline', 'Agent timeline'],
  ['results', 'Verification results'], ['map', 'Migration map'], ['decisions', 'Human decisions'], ['evidence', 'Evidence index'],
];
const heading = (id) => {
  const n = SECTIONS.findIndex(([s]) => s === id);
  return html`<h2 id="${id}"><span class="no">${n + 1}</span> ${SECTIONS[n][1]}</h2>`;
};

function decisionList(d) {
  const claim = (id) => d.claims.find((c) => c.id === id);
  const risk = (id) => d.risks.find((r) => r.id === id);
  const decided = d.map.filter((m) => m.result.startsWith('now '));
  return [
    { short: 'Merge the upgrade?', ask: 'Do we merge pull request #5?', why: d.verdict,
      choices: [['Merge', 'Move TypeORM and the SQLite driver together after review. Back up the database first.'], ['Wait', 'Nothing changes. seerr stays on the old version, and the pull request has to be kept up to date.']], sources: [{ label: 'pull request #5', url: d.pullRequest }] },
    { short: 'Does this deployment need Postgres?', ask: 'Will this version run on Postgres?', why: risk('postgres').detail,
      choices: [['Yes', 'Run the scenarios and the database check on Postgres before the merge. Nothing here covers it.'], ['No, SQLite only', 'The evidence on this page covers your database.']], sources: risk('postgres').sources },
    { short: 'Who will check permissions?', ask: 'Will a person read the permission checks in the changed routes?', why: 'We took out an owner check on purpose, and every check still passed.',
      choices: [['Yes', 'One reviewer compares who may edit what, before and after. This is the one security gap we know our checks have.'], ['No', 'You accept that a lost permission check in these files may have gone unnoticed.']], sources: risk('missed').sources.slice(0, 1) },
    { short: 'Is 400 the right answer in two cases?', ask: `Should ${decided.map((m) => m.id).join(' and ')} answer 400?`, why: 'Before the upgrade these requests used some other row in the database. A person on our side chose 400. The seerr team has not confirmed it.',
      choices: [['Keep 400', 'A client that leaves the field out gets a clear error.'], ['Choose another answer', 'Change the two routes and the two scenarios before the merge.']], sources: claim('behaviour').sources.slice(1) },
    { short: 'Which batches lack a related test?', ask: `Will a person read the ${risk('untested').what}?`.replace(' had no related test', ' that had no related test'), why: risk('untested').detail,
      choices: [['Read them', 'They are small. The batch table links each commit.'], ['Skip them', 'You rely on types, lint and the full suite for these files.']], sources: risk('untested').sources },
  ];
}

function briefing(d, decisions) {
  const claim = (id) => d.claims.find((c) => c.id === id);
  const figures = [['types', 'TypeScript errors'], ['tests', 'Tests passed'], ['sonar-new_coverage', 'New code coverage'], ['sonar', 'SonarQube gate']];
  const risk = (id) => d.risks.find((r) => r.id === id);
  const metric = (c) => c.result.replace(' -> ', ' → ').replace(/^(\d+) of (\d+) passed$/, '$1 / $2');
  return html`<section class="brief">
<div class="overview">
<div><p class="kicker">seerr &nbsp; / &nbsp; TypeORM 0.3 → 1.1</p>
<h1>${d.ready ? 'Ready for human review' : 'Not ready for review'}</h1>${heading('briefing')}
<p class="verdict">${d.verdict}</p></div>
<div class="revision"><a class="primary" href="${d.pullRequest}">Review PR #5 ↗</a>
<a href="${d.pullRequest}/commits/${d.final}">Commit <code>${d.final.slice(0, 8)}</code></a></div>
</div>
<dl class="stats">${figures.filter(([id]) => claim(id)).map(([id, name]) => html`<div><dt>${name}</dt><dd><a href="#c-${id}">${metric(claim(id))} <span aria-hidden="true">↗</span></a></dd></div>`)}</dl>
<div class="brief-grid">
<div>
<h3>Final checks</h3>
<ul class="summary-list">
<li><a href="#c-behaviour">Behavior comparison</a><p>${claim('behaviour').result}. Two responses changed by decision, and one synthetic case still differs.</p></li>
<li><a href="#c-database">Existing SQLite database</a><p>${claim('database').result}.</p></li>
<li><a href="#timeline">Agent timeline</a><p>${claim('unattended').result}. Tirion wrote the fixes, Omega recorded progress and SonarQube checked the PR.</p></li>
</ul>
</div>
<div class="risk-list">
<h3>Where to look closer</h3>
<ul class="summary-list">
<li><a href="#nearly-setting">A reviewer had to intervene</a><p>Shift 3 called this ready with an unsafe database setting. A person removed it before the final checks.</p></li>
<li><a href="#results">${risk('missed').what}</a><p>One planted bug removed an ownership check. Review who can change each record.</p></li>
<li><a href="#d2">${risk('postgres').what}</a><p>${risk('untested').what}. Check those changes by hand.</p></li>
</ul></div></div>
<div class="review">
<div class="review-top"><h3>Review checklist</h3><span id="review-count" role="status" hidden></span></div>
<p class="quiet" id="review-note">Compare the options for each question. This checklist is local and never approves a PR.</p>
<ol class="asks">${decisions.map((q, i) => html`<li><input type="checkbox" aria-label="Reviewed — ${q.short}" value="d${i + 1}"><a href="#d${i + 1}">${q.short}</a></li>`)}</ol>
</div></section>`;
}

const status = (s) => /result\.status = (\d{3})/.exec(s)?.[1];
const answers = (caption, steps) => html`<figure><figcaption>${caption}</figcaption><ol class="steps">${steps.map(([when, said, kind, source]) => html`<li class="${kind}"><span class="when">${when}</span>${status(said) ? html`<strong>${status(said)}</strong>` : ''}<code>${said}</code>${source ? a(source) : ''}</li>`)}</ol></figure>`;

function nearly(d) {
  const { blocklist, firstTry, approve, remove } = d.nearMisses;
  const setting = d.humanEdits[0];
  return html`<section>${heading('nearly')}
<p>These changes compile. The answers below are the ones the night recorded; only the fields that differ are kept.</p>
<h3>A duplicate got the wrong answer</h3>
<p>Adding a title that is already blocklisted should say so. The new database driver reports errors in another shape, so seerr no longer recognised the duplicate.</p>
${answers(blocklist.where, [['Before the upgrade', blocklist.before, 'ok'], ['After the upgrade', blocklist.after, 'no'], ["After Tirion's repair", blocklist.repaired, 'ok', blocklist.source]])}
<h3>Deleted requests lost their season ids</h3>
<p>TypeORM 1.1 reads <code>cascade: true</code> as "also remove". The app still answered, but the season id was gone from the answer. The first attempt in shift 2 did not fix it and was refused. Shift 3 fixed it.</p>
${answers(`${approve.id}, ${approve.where}`, [['Before the upgrade', approve.before, 'ok'], ['After the upgrade', approve.after, 'no'], ['Repair in shift 2, refused', firstTry.repaired, 'no', firstTry.source], ['Repair in shift 3, landed', approve.repaired, 'ok', approve.source]])}
${answers(`${remove.id}, ${remove.where}`, [['Before the upgrade', remove.before, 'ok'], ['After the upgrade', remove.after, 'no'], ['Repair in shift 3, landed', remove.repaired, 'ok', remove.source]])}
<h3 id="nearly-setting">An unsafe setting got past the crew</h3>
<p>${setting.detail}</p><p>${links(setting.sources)}</p></section>`;
}

function impact(d) {
  const claim = (id) => d.claims.find((c) => c.id === id);
  return html`<section>${heading('impact')}
<dl class="figures">${['versions', 'size', 'deprecated', 'types', 'batches', 'sessions'].map((id) => html`<div><dt>${claim(id).what}</dt><dd>${claim(id).result}</dd><dd>${evidence(id)}</dd></div>`)}</dl>
<details><summary>All ${d.batches.length} batches, with Tirion session, commit and SonarQube analysis</summary>
${table('Batches of shifts 2 and 3', ['Batch', 'Work', 'Files', 'Tirion', 'Result', 'SonarQube analysis'], d.batches.map((b) => ({ cells: [
    `${b.night} ${b.id}`, `${b.items} ${b.unit}${b.items === 1 ? '' : 's'}`, html`${b.files.map((f) => html`<code>${f}</code> `)}`,
    html`<code>${b.session}</code> ${b.calls} ${b.calls === 1 ? 'call' : 'calls'}`, html`${b.state} ${a({ label: b.commit ? b.commit.slice(0, 8) : 'record', url: b.url })}`, html`<code>${b.analysis ?? 'not measured'}</code>`] })))}</details></section>`;
}

const SPEEDS = [1, 10, 60, 300];
function timeline(d) {
  const first = d.replay.findIndex((r) => r.id === 'shift2-behaviour');
  return html`<section>${heading('timeline')}
<p><strong>Replay of recorded logs.</strong> Nothing here is live. Every event links to its line in the log. Time in which the crew was stopped is cut out and marked.</p>
<div id="replay" hidden>
<div class="controls">
<label>Night <select id="r-night">${d.replay.map((r, i) => html`<option value="${i}"${i === first ? html` selected` : ''}>${r.name}</option>`)}</select></label>
<span class="buttons"><button type="button" id="r-back">Previous</button><button type="button" id="r-play" class="main">Play</button><button type="button" id="r-next">Next</button></span>
<fieldset><legend>Speed</legend>${SPEEDS.map((s) => html`<label><input type="radio" name="speed" value="${s}"${s === 60 ? html` checked` : ''}> ${s}x</label>`)}</fieldset>
</div>
<label class="scrub">Position <input type="range" id="r-at" min="0" step="1" value="0"></label>
<p class="clock"><span id="r-clock"></span> <span id="r-mode"></span></p>
<p class="now" id="r-now"></p>
<ul class="legend"><li class="k-Tirion">Tirion edits</li><li class="k-Verifier">Verifier checks</li><li class="k-Lander">Lander commits</li><li class="k-Gate">SonarQube scans</li><li class="m-commit">commit</li><li class="m-pass">passed</li><li class="m-no">said no or failed</li><li class="m-stop">crew stopped</li></ul>
<div id="r-lanes" class="lanes"></div>
<h3>Events</h3>
<ol id="r-list" class="events" aria-label="Events of this night"></ol>
<p id="r-left" class="quiet"></p>
</div>
<noscript><p>The replay needs JavaScript. The logs are here:</p></noscript>
<p>${links(d.replay.map((r) => ({ label: `${r.id} log`, url: r.url })))}</p></section>`;
}

function results(d) {
  const claim = (id) => d.claims.find((c) => c.id === id);
  const caught = d.planted.filter((b) => b.caughtBy.length);
  const missed = d.planted.filter((b) => !b.caughtBy.length);
  const changed = d.map.filter((m) => m.fix);
  return html`<section>${heading('results')}
<h3>Caught</h3>
<ul>
<li>${changed.length} answers that changed with the upgrade, all fixed or decided: ${changed.map((m) => m.id).join(', ')}. ${evidence('behaviour')}</li>
<li>Batches landed in shift 2: ${claim('batches').result}. ${evidence('batches')}</li>
<li>${caught.length} of ${d.planted.length} bugs we planted: ${caught.map((b, i) => html`${i ? '; ' : ''}${b.id} (${b.caughtBy.join(', ')})`)}. ${evidence('planted')}</li>
</ul>
<h3>Missed</h3>
<p>${claim('planted').scope}</p>
<ul>${missed.map((b) => html`<li><strong>${b.id}</strong>, <code>${b.file}</code>: ${b.bug} ${a(b.source)}</li>`)}
<li><strong>The setting in shift 3.</strong> The crew committed it and called the result ready. <a href="#nearly-setting">What happened</a></li></ul>
<h3>Unresolved</h3>
<ul>${d.risks.map((r) => html`<li><strong>${r.what}.</strong> ${r.detail} ${links(r.sources)}</li>`)}</ul></section>`;
}

function map(d) {
  const rows = (list) => list.map((m) => ({ cells: [
    m.route ? html`<code>${m.route}</code>` : m.id,
    m.code ? a({ label: m.file, url: m.code }) : m.file,
    m.entities.join(', ') || 'none imported directly',
    a({ label: m.id, url: m.check }),
    html`${m.result}${m.fix ? html` ${a(m.fix)}` : ''}`] }));
  const heads = ['Route or job', 'Code', 'Entities', 'Check', 'Result'];
  const [changed, same] = [d.map.filter((m) => m.changed), d.map.filter((m) => !m.changed)];
  return html`<section>${heading('map')}
<p>From the route, to the database entities its file imports, to the scenario that checks it. Code links show the version before the upgrade.</p>
${table(`${changed.length} scenarios that did not stay the same`, heads, rows(changed))}
<details><summary>${same.length} scenarios that answer as before</summary>${table('Same before and after', heads, rows(same))}</details></section>`;
}

const decide = (decisions, d) => html`<section>${heading('decisions')}
${decisions.map((q, i) => html`<article class="ask" id="d${i + 1}"><h3>${i + 1}. ${q.ask}</h3><p>${q.why}</p><dl>${q.choices.map(([c, means]) => html`<div><dt>${c}</dt><dd>${means}</dd></div>`)}</dl><p>${links(q.sources)}</p></article>`)}
<h3>Done by hand, outside the crew</h3>
<p>Part of this was done with a coding assistant. ${a({ label: 'The tools table in the README', url: 'https://github.com/Dakshhhhh-ops/landing-crew#tools-used' })} says which part.</p>
<ul>${d.humanEdits.map((h) => html`<li><strong>${h.what}.</strong> ${h.detail} ${links(h.sources)}</li>`)}</ul></section>`;

const REPLAY_COMMANDS = `git clone https://github.com/Dakshhhhh-ops/landing-crew && cd landing-crew
npm ci --ignore-scripts
npm run judge-verify   # public records, private worker sessions excluded
npm run certificate    # reads the sources again and rewrites this page
npm run check-claims   # recounts the batches, the six hours and the planted bugs
npm run plug-test      # kills the crew again and again, no keys needed`;

const index = (d) => html`<section class="sources">${heading('evidence')}
<p>Every claim on this page, with its limits. A script reads the results from the linked files. If a file is missing the script stops, and a value it cannot find says "not measured". The same data is in <a href="seerr-typeorm.json">seerr-typeorm.json</a>.</p>
<label class="search" hidden>Find evidence <input type="search" id="find" placeholder="Try coverage, SQLite or a commit" autocomplete="off"><span role="status" id="matches"></span></label>
${table(`${d.claims.length} claims`, ['Claim', 'Result', 'Scope and limits', 'Revision', 'How it was measured', 'Source'], d.claims.map((c) => ({ id: `c-${c.id}`, cells: [
    html`<strong>${c.what}</strong>`, c.result, c.scope, c.revision, c.how, links(c.sources)] })))}
<h3>Check it yourself</h3>
<p>No keys needed.</p>
<pre><code>${REPLAY_COMMANDS}</code></pre></section>`;

export function renderPage(d, { css }) {
  const decisions = decisionList(d);
  // "<" cannot close the script element once it is written as an escape
  const data = new Safe(JSON.stringify(d.replay).replaceAll('<', String.raw`\u003c`));
  return html`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark">
<title>${d.title}, morning report</title>
<style>${new Safe(css)}</style>
</head>
<body>
<a class="skip" href="#briefing">Skip to the report</a>
<header><a class="brand" href="../"><svg aria-hidden="true" width="32" height="30" viewBox="0 0 44 40" fill="currentColor"><path d="M0 5h42L23 36l-5-10 13-14H6zM7 16h17l-9 9z"/></svg> Landing Crew</a><span>Morning report</span><a href="seerr-typeorm.json" class="export" download>Export JSON ↓</a></header>
<div class="layout">
<nav aria-label="Sections"><p class="kicker">Report</p><ol>${SECTIONS.map(([id, name], i) => html`<li><a href="#${id}"><span aria-hidden="true">0${i + 1}</span> ${name}</a></li>`)}</ol>
<a href="../#monitor" class="back">← Run monitor</a><a href="../morning/">All three nights ↗</a></nav>
<main>${briefing(d, decisions)}${nearly(d)}${impact(d)}${timeline(d)}${results(d)}${map(d)}${decide(decisions, d)}${index(d)}</main></div>
<script type="application/json" id="replay-data">${data}</script>
<script src="replay.js"></script>
</body>
</html>
`.text;
}
