// Movement for the home page. Without this script, or with reduced motion, the page shows its finished state.
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  const all = selector => [...document.querySelectorAll(selector)];

  // Runs an action once, when the element comes into view.
  function onView(element, action, threshold = 0.2) {
    if (!element) return;
    new IntersectionObserver((entries, observer) => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      action();
    }, { threshold }).observe(element);
  }

  // Only what is still below the screen waits, so nothing on screen disappears.
  for (const block of all('.split > *, .regression, .outcome, .checks, .history, main .questions, .judge-links')) {
    if (block.getBoundingClientRect().top < innerHeight) continue;
    block.classList.add('wait');
    onView(block, () => {
      block.classList.add('shown');
      block.classList.remove('wait');
    }, 0.08);
  }

  // Counts up to the number already on the page and ends on the exact original text.
  function countUp(element) {
    const original = element.textContent;
    const [first] = original.match(/^\d+/) || [];
    if (!first) return;
    const start = performance.now();
    function frame(now) {
      const t = Math.min(1, Math.max(0, now - start) / 1300);
      element.textContent = t === 1 ? original : Math.round(first * (1 - (1 - t) ** 3)) + original.slice(first.length);
      if (t < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  for (const number of all('.outcome strong, .history tbody td:nth-child(n+3):nth-child(-n+5)')) onView(number, () => countUp(number), 1);

  // The repair of batch b03, one step after the other.
  const steps = all('.sequence li');
  steps.forEach(step => step.classList.add('dim'));
  onView(document.querySelector('.sequence'), () => steps.forEach((step, i) => setTimeout(() => {
    steps[i - 1]?.classList.remove('lit');
    step.classList.remove('dim');
    step.classList.add('lit');
  }, 500 + i * 900)), 0.35);

  // The batches of the three runs, in the order of their clock.
  const chart = document.querySelector('.chart');
  addEventListener('load', () => {
    const marks = all('.strip a');
    marks.forEach(mark => mark.classList.add('late'));
    onView(chart, () => marks.forEach(mark => setTimeout(() => mark.classList.remove('late'), parseFloat(mark.style.left) * 28)), 0.4);
  });

  // Stars over the runway, and a shooting star now and then.
  const sky = document.querySelector('.backdrop');
  const canvas = document.createElement('canvas');
  canvas.id = 'stars';
  canvas.setAttribute('aria-hidden', 'true');
  sky.prepend(canvas);
  const pen = canvas.getContext('2d');
  const spread = (i, step) => (i * step) % 1;
  const stars = Array.from({ length: 110 }, (_, i) => ({ x: spread(i, 0.6180339), y: spread(i, 0.7548776) * 0.56, size: 0.5 + spread(i, 0.3819) * 1.5, pace: 0.6 + spread(i, 0.2718) * 1.9 }));
  let onScreen = true;
  let frameId;
  function resize() {
    canvas.width = sky.clientWidth;
    canvas.height = sky.clientHeight;
  }
  function draw(now) {
    const { width, height } = canvas;
    const seconds = now / 1000;
    pen.clearRect(0, 0, width, height);
    pen.fillStyle = '#e8f0ff';
    for (const { x, y, size, pace } of stars) {
      pen.globalAlpha = 0.15 + 0.75 * Math.abs(Math.sin(seconds * pace + x * 40));
      pen.beginPath();
      pen.arc(x * width, y * height, size, 0, 7);
      pen.fill();
    }
    const t = (seconds % 7) / 1.1;
    if (t < 1) {
      const turn = Math.floor(seconds / 7);
      const x = (0.35 + spread(turn, 0.618) * 0.5 + t * 0.16) * width;
      const y = (0.05 + spread(turn, 0.377) * 0.15 + t * 0.12) * height;
      const tail = pen.createLinearGradient(x, y, x - 130, y - 60);
      tail.addColorStop(0, '#ffffff');
      tail.addColorStop(1, '#ffffff00');
      pen.globalAlpha = Math.sin(Math.PI * t);
      pen.strokeStyle = tail;
      pen.lineWidth = 2;
      pen.beginPath();
      pen.moveTo(x, y);
      pen.lineTo(x - 130, y - 60);
      pen.stroke();
    }
    if (onScreen) frameId = requestAnimationFrame(draw);
  }
  resize();
  addEventListener('resize', resize);
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    cancelAnimationFrame(frameId);
    if (onScreen) frameId = requestAnimationFrame(draw);
  }).observe(sky);
})();
