// Runs in the certificate page: plays one night's recorded events. A plain script, not a module, so the page also works when opened from a folder.
// An event is [second, timestamp, lane, who, what, mark, log line, mode].
const [AT, TS, LANE, WHO, WHAT, MARK, LINE, MODE] = [0, 1, 2, 3, 4, 5, 6, 7];
const MODES = {
  unattended: 'Inside the six unattended hours',
  outside: 'Shift 2, outside its six unattended hours',
  supervised: 'Supervised: this shift was watched from outside the crew',
};

/** Index of the last event at or before a second; -1 before the first one. */
const indexAt = (events, second) => events.findLastIndex((e) => e[AT] <= second);

/** The recorded time that belongs to a second of the replay. */
function clockAt(events, second) {
  const e = events[Math.max(0, indexAt(events, second))];
  return `${new Date(Date.parse(e[TS]) + Math.max(0, second - e[AT]) * 1000).toISOString().slice(0, 19).replace('T', ' ')} UTC`;
}

function duration(seconds) {
  const minutes = Math.round(seconds / 60);
  if (minutes < 1) return `${seconds} s`;
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

function start(document) {
  const $ = (id) => document.getElementById(id);
  const make = (tag, className, text) => Object.assign(document.createElement(tag), { className, textContent: text ?? '' });
  const nights = JSON.parse($('replay-data').textContent);
  const percent = (second) => `${(100 * second) / night.length}%`;
  const list = $('r-list');
  let night;
  let second = 0;
  let current;
  let playing = false;
  let covers = [];

  const lineLink = (e, text) => Object.assign(make('a', '', text), { href: `${night.url}#L${e[LINE]}` });
  const laneName = (e) => (e[LANE] ? ` ${night.lanes[e[LANE]]}` : '');

  function show() {
    const i = indexAt(night.events, second);
    const e = night.events[Math.max(0, i)];
    $('r-at').value = second;
    $('r-at').setAttribute('aria-valuetext', clockAt(night.events, second));
    $('r-clock').textContent = clockAt(night.events, second);
    $('r-mode').textContent = MODES[e[MODE]];
    for (const c of covers) c.style.left = percent(second);
    if (i === current) return;
    current = i;
    $('r-now').replaceChildren(make('strong', '', `${e[WHO]}${laneName(e)}`), ` ${e[WHAT]} `, lineLink(e, `log line ${e[LINE]}`));
    list.querySelector('[aria-current]')?.removeAttribute('aria-current');
    const item = list.children[Math.max(0, i)];
    item.setAttribute('aria-current', 'true');
    list.scrollTop = item.offsetTop - list.clientHeight / 2;
  }

  function play(on) {
    playing = on;
    $('r-play').textContent = on ? 'Pause' : 'Play';
    if (!on) return;
    if (second >= night.length) second = 0;
    let before = performance.now();
    const tick = (now) => {
      if (!playing) return;
      second = Math.min(night.length, second + ((now - before) / 1000) * Number(document.querySelector('[name=speed]:checked').value));
      before = now;
      show();
      if (second >= night.length) play(false);
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  function jump(to) {
    play(false);
    second = Math.min(night.length, Math.max(0, to));
    show();
  }

  function step(by) {
    const i = Math.min(night.events.length - 1, Math.max(0, indexAt(night.events, second) + by));
    // events can share a second: going back has to leave it
    const back = by < 0 ? night.events.findLast((e) => e[AT] < night.events[Math.max(0, current)][AT]) : null;
    jump((back ?? night.events[i])[AT]);
  }

  function lane(name, n) {
    const track = make('div', 'track');
    for (const [, role, from, to] of night.bars.filter((b) => b[0] === n)) {
      const bar = make('span', `bar k-${role}`);
      Object.assign(bar.style, { left: percent(from), width: percent(to - from) });
      track.append(bar);
    }
    for (const [at, silent] of night.stops) {
      const stop = make('span', 'stop');
      stop.style.left = percent(at);
      stop.title = `The crew was stopped here. Nothing in the log for ${duration(silent)}.`;
      track.append(stop);
    }
    for (const e of night.events.filter((x) => x[LANE] === n && x[MARK])) {
      const mark = Object.assign(lineLink(e, ''), { className: `mark m-${e[MARK]}`, title: `${e[WHO]} ${e[WHAT]} (log line ${e[LINE]})`, tabIndex: -1 });
      mark.style.left = percent(e[AT]);
      track.append(mark);
    }
    const cover = make('span', 'cover');
    covers.push(cover);
    track.append(cover);
    const line = make('div', 'lane');
    line.append(make('span', 'name', name), track);
    return line;
  }

  function open(i) {
    night = nights[i];
    covers = [];
    current = undefined;
    $('r-at').max = Math.ceil(night.length);
    // the event list below says the same in words
    $('r-lanes').setAttribute('aria-hidden', 'true');
    $('r-lanes').replaceChildren(...night.lanes.map(lane));
    list.replaceChildren(...night.events.map((e) => {
      const item = make('li', e[MARK] ? `m-${e[MARK]}` : '');
      item.append(lineLink(e, `${e[TS].slice(11, 19)}`), make('strong', '', ` ${e[WHO]}${laneName(e)} `), e[WHAT]);
      return item;
    }));
    $('r-left').textContent = `${night.events.length} events. ${night.leftOut} checkpoint and handoff lines of this log are not shown. The crew was stopped ${night.stops.length} times${night.stops.length ? `: ${night.stops.map((s) => duration(s[1])).join(', ')} without a log line` : ''}.`;
    jump(0);
  }

  $('r-night').addEventListener('change', (e) => open(Number(e.target.value)));
  $('r-play').addEventListener('click', () => play(!playing));
  $('r-back').addEventListener('click', () => step(-1));
  $('r-next').addEventListener('click', () => step(1));
  $('r-at').addEventListener('input', (e) => jump(Number(e.target.value)));
  $('replay').hidden = false;
  open(Number($('r-night').value));
}

globalThis.nightReplay = { indexAt, clockAt, duration }; // for crew/certificate.test.mjs
// Reviews are local to this open page. They cannot approve or merge a PR.
function reviewChecklist(doc) {
  const boxes = [...doc.querySelectorAll('.asks input')];
  const count = doc.getElementById('review-count');
  const update = () => {
    count.textContent = boxes.filter(box => box.checked).length + ' / ' + boxes.length + ' reviewed';
  };
  boxes.forEach(box => box.addEventListener('change', update));
  update();
  count.hidden = false;
}

function evidenceFilter(doc) {
  const input = doc.getElementById('find');
  const rows = [...doc.querySelectorAll('.sources tbody tr')];
  const filter = () => {
    const query = input.value.trim().toLowerCase();
    for (const row of rows) row.hidden = !row.textContent.toLowerCase().includes(query);
    doc.getElementById('matches').textContent = rows.filter(r => !r.hidden).length + ' of ' + rows.length;
  };
  input.parentElement.hidden = false;
  input.addEventListener('input', filter);
  filter();
  // Direct evidence links must always reveal their target even after a previous search.
  function reveal() {
    const row = doc.getElementById(location.hash.slice(1));
    if (row?.hidden && rows.includes(row)) {
      input.value = '';
      filter();
      row.scrollIntoView();
    }
  }
  window.addEventListener('hashchange', reveal);
  doc.addEventListener('click', event => {
    if (event.target.closest('a[href^="#c-"]')) {
      input.value = '';
      filter();
    }
  });
  reveal();
}

function reportNavigation(doc) {
  const items = [...doc.querySelectorAll('nav ol a')];
  const sections = [...doc.querySelectorAll('main > section')];
  let current;
  function highlight() {
    const last = sections.findLastIndex(section => section.getBoundingClientRect().top <= 100);
    const active = items[Math.max(0, last)];
    if (current === active) return;
    current?.removeAttribute('aria-current');
    active.setAttribute('aria-current', 'location');
    current = active;
  }
  window.addEventListener('scroll', highlight, { passive: true });
  highlight();
}

if (globalThis.document) {
  const doc = globalThis.document;
  start(doc);
  reviewChecklist(doc);
  evidenceFilter(doc);
  reportNavigation(doc);
}
