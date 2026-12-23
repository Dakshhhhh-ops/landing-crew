// Recorded highlights. Each entry points at its start in the unmodified UTC log.
// The on-screen spacing and playback speed follow the story, not elapsed wall time.
(() => {
  const events = [
    [76, '18:10', 'Omega resumes the shift', 'Work picks up on the TypeORM migration. The next six hours run unattended.'],
    [142, '19:31', '72 deprecated uses removed', 'All nine batches in this phase pass the gate. Next come the version bump and compile fixes.'],
    [191, '20:27', 'A repair goes back to Tirion', 'The blocklist fix leaves new lines untested. The Verifier asks the same session for tests.'],
    [206, '20:41', 'SonarQube passes the repair', 'After two retries, the blocklist handler returns 412 again. The scan reports zero issues.'],
    [229, '21:01', 'Behavior report · NOT READY', 'One batch is refused. Three differences remain open. The crew moves on to server bugs.'],
    [403, '02:14', 'The run stops mid-scan', 'The log breaks off after 8h 04m. A manual restart follows. The upgrade needs a supervised follow-up.']
  ];
  const get = id => document.getElementById(id);
  const course = get('course');
  const length = course.getTotalLength();
  const last = events.length - 1;
  const play = get('play');
  const source = get('source');
  const log = source.href.split('#')[0];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let current = -1;
  let position = 0;
  let timer;
  let animation;

  function move(fraction) {
    position = fraction;
    const at = fraction * length;
    const point = course.getPointAtLength(at);
    const before = course.getPointAtLength(at - 1);
    const after = course.getPointAtLength(at + 1);
    const angle = Math.atan2(after.y - before.y, after.x - before.x) * 180 / Math.PI;
    get('aircraft').setAttribute('transform', `translate(${point.x} ${point.y}) rotate(${angle})`);
    get('trail').setAttribute('stroke-dasharray', `${at} ${length}`);
  }

  function travel(target) {
    cancelAnimationFrame(animation);
    if (reduced.matches || target === 0) return move(target);
    const from = position;
    const start = performance.now();
    function frame(time) {
      const t = Math.min(1, Math.max(0, time - start) / 950);
      move(from + (target - from) * (1 - Math.cos(Math.PI * t)) / 2);
      if (t < 1) animation = requestAnimationFrame(frame);
    }
    animation = requestAnimationFrame(frame);
  }

  function show(index) {
    current = index;
    const [line, time, title, detail] = events[index];
    get('stamp').textContent = time + ' IST';
    get('event-name').textContent = title;
    get('detail').textContent = detail;
    source.href = log + '#L' + line;
    source.setAttribute('aria-label', 'Open original log at line ' + line);
    buttons.forEach((button, i) => {
      if (i === index) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
      button.classList.toggle('past', i < index);
    });
    travel(index / last);
  }

  function pause() {
    clearTimeout(timer);
    timer = undefined;
    play.classList.remove('playing');
    get('play-label').textContent = current < 0 || current === last ? 'Replay the night' : 'Resume replay';
  }

  function advance(index) {
    show(index);
    if (index === last) return pause();
    timer = setTimeout(() => advance(index + 1), 4400);
    play.classList.add('playing');
    get('play-label').textContent = 'Pause replay';
  }

  // Keep the log and route together on short screens without scrolling on every event.
  function revealLog() {
    const panel = get('replay');
    if (panel.getBoundingClientRect().bottom > window.innerHeight) {
      panel.scrollIntoView({ block: 'end' });
    }
  }

  function seek(index) {
    revealLog();
    show(index);
    pause();
  }

  const buttons = events.map(([,time,title], index) => {
    const point = course.getPointAtLength(length * index / last);
    const button = document.createElement('button');
    button.className = 'stop';
    button.style.left = (point.x / 600 * 100) + '%';
    button.style.top = (point.y / 270 * 100) + '%';
    button.setAttribute('aria-label', time + ' IST · ' + title);
    button.appendChild(document.createElement('span')).textContent = time;
    button.addEventListener('click', () => seek(index));
    get('stops').append(button);
    return button;
  });
  play.addEventListener('click', () => {
    if (timer !== undefined) return pause();
    revealLog();
    if (current < 0 || current === last) advance(0);
    else advance(current + 1);
  });
  get('prev').addEventListener('click', () => seek(current <= 0 ? last : current - 1));
  get('next').addEventListener('click', () => seek(current === last ? 0 : current + 1));
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  document.querySelector('.route').hidden = false;
  get('step-controls').hidden = false;
  play.hidden = false;
  move(.31);
})();

// Offer the same scan preview as the walkthrough. The command remains selectable offline.
if (navigator.clipboard?.writeText) {
  const copy = document.getElementById('copy');
  copy.hidden = false;
  copy.addEventListener('click', async () => {
    const command = document.getElementById('scan');
    try {
      await navigator.clipboard.writeText(command.textContent);
      copy.textContent = 'Copied';
    } catch {
      window.getSelection()?.selectAllChildren(command);
      copy.textContent = 'Select text';
    }
  });
}
