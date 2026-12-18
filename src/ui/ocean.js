// Marine snow: slow drifting particles on one canvas. Cheap by design:
// capped count, capped pixel ratio, no blur, paused when hidden, static under reduced motion.

export function createOcean(canvas) {
  const ctx = canvas.getContext('2d', { alpha: true });
  let w = 0, h = 0, dpr = 1, parts = [], raf = 0, last = 0;
  let enabled = true, reduced = false;

  function size() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const target = Math.round(Math.min(w < 700 ? 55 : 110, (w * h) / 9000));
    while (parts.length < target) parts.push(spawn(true));
    parts.length = target;
    if (!raf) draw(0);
  }

  function spawn(anywhere) {
    const z = Math.random(); // depth layer: far particles are small, dim, slow
    return {
      x: Math.random() * w,
      y: anywhere ? Math.random() * h : -4,
      r: 0.5 + z * 1.6,
      a: 0.12 + z * 0.4,
      vy: 4 + z * 10,            // px per second, sinking
      sway: 6 + Math.random() * 14,
      phase: Math.random() * Math.PI * 2,
      glow: Math.random() < 0.06, // a few bioluminescent specks
    };
  }

  function draw(dt) {
    ctx.clearRect(0, 0, w, h);
    const t = performance.now() / 1000;
    for (const p of parts) {
      if (dt) {
        p.y += p.vy * dt;
        if (p.y > h + 4) Object.assign(p, spawn(false));
      }
      const x = p.x + Math.sin(t * 0.4 + p.phase) * p.sway;
      ctx.beginPath();
      ctx.arc(x, p.y, p.glow ? p.r + 0.8 : p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.glow ? `rgba(111,243,226,${p.a + 0.25})` : `rgba(200,235,245,${p.a})`;
      ctx.fill();
    }
  }

  function frame(ts) {
    const dt = last ? Math.min((ts - last) / 1000, 0.05) : 0;
    last = ts;
    draw(dt);
    raf = requestAnimationFrame(frame);
  }

  function update() {
    cancelAnimationFrame(raf);
    raf = 0;
    last = 0;
    canvas.style.display = enabled ? '' : 'none';
    if (!enabled) return;
    if (reduced || document.hidden) { draw(0); return; } // a still, quiet sea
    raf = requestAnimationFrame(frame);
  }

  const ro = new ResizeObserver(size);
  ro.observe(canvas);
  document.addEventListener('visibilitychange', update);
  size();
  update();

  return {
    setEnabled(on) { enabled = on; update(); },
    setReduced(on) { reduced = on; update(); },
  };
}
