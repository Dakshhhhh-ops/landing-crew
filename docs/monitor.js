// Only GitHub checks are live. Historical shifts remain available if GitHub is unavailable.
(() => {
  const panel = document.querySelector('.checks');
  const refresh = document.querySelector('#refresh');
  const updated = document.querySelector('#updated');
  const api = 'https://api.github.com/repos/Dakshhhhh-ops/landing-crew/commits/main/check-runs';
  let visible = false;
  let lastRequest = 0;

  function status(id, text, state = '') {
    const label = document.querySelector('#' + id + ' b');
    label.textContent = text + ' ↗';
    label.dataset.state = state;
  }

  function render(runs) {
    const tests = runs.filter(run => run.name.startsWith('test ('));
    const passed = tests.filter(run => run.conclusion === 'success').length;
    const sonar = runs.find(run => run.name === 'SonarCloud Code Analysis');
    if (!tests.length) status('ci', 'No jobs reported');
    else status('ci', passed + '/' + tests.length + ' passed', passed === tests.length ? 'ok' : 'warn');
    status('sonar', sonar ? sonar.conclusion || sonar.status.replaceAll('_', ' ') : 'No check reported',
      sonar?.conclusion === 'success' ? 'ok' : 'warn');
    const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const pending = runs.some(run => run.status !== 'completed');
    updated.textContent = (runs[0]?.head_sha.slice(0, 7) || 'main') + ' · Checked ' + stamp + (pending ? ' · In progress' : '');
  }

  function badge(id, url, alt) {
    const label = document.querySelector('#' + id + ' b');
    const img = new Image();
    img.alt = alt;
    img.height = 20;
    img.addEventListener('load', () => {
      if (!label.dataset.state) label.replaceChildren(img);
    });
    img.src = url;
  }

  async function load() {
    if (refresh.disabled) return;
    refresh.disabled = true;
    lastRequest = Date.now();
    updated.textContent = 'Reading GitHub checks…';
    try {
      const response = await fetch(api, { signal: AbortSignal.timeout(8000), credentials: 'omit' });
      if (!response.ok) throw new Error('GitHub returned ' + response.status);
      render((await response.json()).check_runs);
    } catch {
      status('ci', 'Open GitHub');
      status('sonar', 'Open project');
      updated.textContent = 'Detailed checks unavailable. Open the project links for current results.';
      badge('ci', 'https://github.com/Dakshhhhh-ops/landing-crew/actions/workflows/test.yml/badge.svg?branch=main', 'Open test workflow status');
      badge('sonar', 'https://sonarcloud.io/api/project_badges/measure?project=Dakshhhhh-ops_landing-crew&metric=alert_status', 'Open SonarQube quality gate status');
    } finally {
      refresh.disabled = false;
    }
  }

  function updateWhenVisible() {
    if (visible && !document.hidden && Date.now() - lastRequest >= 120000) load().catch(() => { updated.textContent = 'Detailed checks unavailable.'; });
  }
  refresh.hidden = false;
  refresh.addEventListener('click', load);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    updateWhenVisible();
  }).observe(panel);
  document.addEventListener('visibilitychange', updateWhenVisible);
  setInterval(updateWhenVisible, 15000);
})();

// Match the overview counts to the decision in each original shift log.
function renderExplorer(events) {
  const shift = document.getElementById('which-shift');
  const status = document.getElementById('which-result');
  const list = document.getElementById('batch-list');
  const base = 'https://github.com/Dakshhhhh-ops/landing-crew/blob/main/runs/';
  const text = (tag, value) => Object.assign(document.createElement(tag), { textContent: value });
  const entries = events.map(event => {
    const mark = document.createElement('i');
    const label = event.ist + ' · ' + event.phase + ' / ' + event.batch + ' · ' + event.reason;
    const url = base + 'shift' + event.shift + '/night-shift.log#L' + event.line;
    const link = text('a', '');
    link.href = url;
    link.title = label;
    link.tabIndex = -1;
    link.setAttribute('aria-label', label);
    link.className = event.status.toLowerCase();
    link.style.left = (event.seconds / (8 * 3600 + 4 * 60 + 33) * 100) + '%';
    link.append(mark);
    document.getElementById('shift-' + event.shift).append(link);
    const row = document.createElement('li');
    const source = text('a', '');
    source.href = url;
    const outcome = text('strong', event.status);
    outcome.className = link.className;
    source.append(text('time', '0' + event.shift + ' · ' + event.ist), outcome,
      text('span', event.phase + ' / ' + event.batch), text('span', event.reason + ' ↗'));
    row.append(source);
    list.append(row);
    return { event, row, link };
  });

  function filter() {
    let count = 0;
    for (const { event, row, link } of entries) {
      const hide = Boolean((shift.value && shift.value !== String(event.shift)) ||
        (status.value && status.value !== event.status));
      row.hidden = hide;
      link.hidden = hide;
      if (!hide) count++;
    }
    document.getElementById('how-many').textContent = count + ' of ' + events.length + ' batches';
    document.getElementById('all-batches').hidden = count === 0;
  }
  shift.addEventListener('change', filter);
  status.addEventListener('change', filter);
  filter();
  document.getElementById('explorer').hidden = false;
}
if (typeof recordedBatches !== 'undefined') renderExplorer(recordedBatches);
