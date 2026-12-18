// Browser glue: pausable game clock, keyboard-aware viewport height, screen switching, ripples.

/** A clock that only advances while running. The engine reads time from here. */
export function createClock() {
  let base = 0, startedAt = null;
  return {
    now: () => base + (startedAt === null ? 0 : performance.now() - startedAt),
    start() { if (startedAt === null) startedAt = performance.now(); },
    pause() { if (startedAt !== null) { base += performance.now() - startedAt; startedAt = null; } },
    reset() { base = 0; startedAt = null; },
    get running() { return startedAt !== null; },
  };
}

/** Keep #app exactly as tall as the visible viewport, so the answer bar sits above the keyboard. */
export function trackViewport() {
  const root = document.documentElement;
  const vv = window.visualViewport;
  const set = () => {
    const h = vv ? vv.height : window.innerHeight;
    root.style.setProperty('--vvh', `${Math.round(h)}px`);
    if (vv) window.scrollTo(0, 0);
  };
  set();
  (vv || window).addEventListener('resize', set);
  if (vv) vv.addEventListener('scroll', set);
}

/** Show one screen; the others fade out. */
export function showScreen(id) {
  for (const s of document.querySelectorAll('.screen')) {
    const on = s.id === id;
    if (s.classList.contains('on') && !on) s.classList.add('leave-up');
    s.classList.toggle('on', on);
    s.toggleAttribute('inert', !on);
    s.setAttribute('aria-hidden', on ? 'false' : 'true');
    if (on) {
      s.classList.remove('leave-up');
      s.scrollTop = 0;
    }
  }
}

/** Ripple of light on press for .btn elements (pointer only; transform/opacity animation). */
export function enableRipples() {
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.btn');
    if (!b || document.documentElement.classList.contains('rm')) return;
    const r = b.getBoundingClientRect();
    const s = document.createElement('span');
    s.className = 'ripple';
    s.style.left = `${e.clientX - r.left}px`;
    s.style.top = `${e.clientY - r.top}px`;
    b.appendChild(s);
    s.addEventListener('animationend', () => s.remove());
  });
}

export function announce(text) {
  const live = document.getElementById('live');
  if (!live) return;
  live.textContent = '';
  requestAnimationFrame(() => { live.textContent = text; });
}
