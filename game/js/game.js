'use strict';
// Pocket Powerup Racer — browser shell. Canvas fills the window.
(function () {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const s = SIM.create();
  const keys = {};
  let last = 0;

  function fit() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  fit();
  addEventListener('resize', fit);

  addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (['arrowup','arrowdown','arrowleft','arrowright',' '].includes(k)) e.preventDefault();
    if (!keys[k]) {
      if (s.phase === 'title' && k === 'enter') { s.phase = 'events'; s.sel = 0; }
      else if (s.phase === 'events') {
        if (k === 'arrowup') s.sel = (s.sel + DATA.events.length - 1) % DATA.events.length;
        if (k === 'arrowdown') s.sel = (s.sel + 1) % DATA.events.length;
        if (k === 'enter') { s.eventIdx = s.sel; s.phase = 'cars'; s.sel = 0; }
        if (k === 'escape') s.phase = 'title';
      } else if (s.phase === 'cars') {
        if (k === 'arrowup') s.sel = (s.sel + DATA.cars.length - 1) % DATA.cars.length;
        if (k === 'arrowdown') s.sel = (s.sel + 1) % DATA.cars.length;
        if (k === 'enter') { SIM.startRace(s, s.eventIdx, s.sel); }
        if (k === 'escape') s.phase = 'events';
      } else if (s.phase === 'results') {
        if (k === 'enter') { s.eventIdx = (s.eventIdx + 1) % DATA.events.length; s.phase = 'cars'; s.sel = 0; }
        if (k === 'escape') s.phase = 'title';
      } else if (s.phase === 'race' && (k === 'escape')) { s.phase = 'events'; }
    }
    keys[k] = true;
  });
  addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });

  function frame(ts) {
    requestAnimationFrame(frame);
    if (!last) last = ts;
    const dt = Math.min(0.05, (ts - last) / 1000); last = ts;
    if (s.phase === 'race') {
      SIM.step(s, {
        throttle: keys['arrowup'] || keys['w'],
        brake: keys['arrowdown'] || keys['s'],
        steer: (keys['arrowleft'] || keys['a'] ? -1 : 0) + (keys['arrowright'] || keys['d'] ? 1 : 0),
        fire: keys[' '] || keys['x'] || keys['j'],
      }, dt);
    }
    RENDER.draw(ctx, s, canvas.clientWidth, canvas.clientHeight);
  }
  requestAnimationFrame(frame);
})();
