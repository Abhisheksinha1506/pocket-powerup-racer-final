'use strict';
/**
 * Canvas helpers shared by the renderer: sharp full-window scaling, cached
 * layers, soft light, particles, text and panels. Drawing only; it never
 * touches game rules. Coordinates are stage units (the size given to begin()).
 */
(function (root) {
  const TAU = Math.PI * 2;
  const MAX_PIXEL_RATIO = 2;
  const MAX_PARTICLES = 420;
  const MAX_FRAME = 0.05;
  const calmQuery = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  const view = { x: 0, y: 0, w: 0, h: 0, k: 1, t: 0, dt: 0, calm: false };
  const layers = new Map();
  const glows = new Map();
  const memory = new WeakMap();
  let parts = [];
  let last = 0;

  /**
   * Starts a frame. Sizes the canvas to the window and maps a vw x vh stage to
   * its centre. The returned view covers the whole window, so backdrops can be
   * drawn past the stage edges instead of leaving bars.
   */
  function begin(ctx, vw, vh) {
    const c = ctx.canvas, ratio = Math.min(MAX_PIXEL_RATIO, root.devicePixelRatio || 1);
    const pw = Math.max(1, Math.round(root.innerWidth * ratio)), ph = Math.max(1, Math.round(root.innerHeight * ratio));
    if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; layers.clear(); }
    const now = performance.now() / 1000;
    view.dt = Math.min(MAX_FRAME, last ? now - last : 0); last = now;
    view.t += view.dt;
    view.calm = calmQuery.matches;
    view.k = Math.min(pw / vw, ph / vh);
    view.w = pw / view.k; view.h = ph / view.k;
    view.x = (vw - view.w) / 2; view.y = (vh - view.h) / 2;
    ctx.setTransform(view.k, 0, 0, view.k, -view.x * view.k, -view.y * view.k);
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.textBaseline = 'alphabetic';
    return view;
  }

  /** Draws `paint` once into an offscreen canvas and reuses it until the window size changes. */
  function layer(key, w, h, paint, scale) {
    let c = layers.get(key);
    if (!c) {
      const k = scale || view.k;
      c = document.createElement('canvas');
      c.width = Math.ceil(w * k); c.height = Math.ceil(h * k);
      const g = c.getContext('2d');
      g.scale(k, k); g.lineJoin = 'round'; g.lineCap = 'round';
      paint(g, w, h);
      layers.set(key, c);
    }
    return c;
  }

  /** Drawing state tied to a game object, such as smoothed position. Freed with the object. */
  function mem(obj) {
    let m = memory.get(obj);
    if (!m) { m = {}; memory.set(obj, m); }
    return m;
  }

  /** Repeatable pseudo-random number in [0, 1) for a seed. */
  function rnd(n) { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); }
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  /** Frame-rate independent smoothing factor. */
  const ease = rate => 1 - Math.exp(-rate * view.dt);

  /** Additive soft light. */
  function glow(ctx, x, y, r, color, alpha) {
    let c = glows.get(color);
    if (!c) {
      c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, color); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
      glows.set(color, c);
    }
    const a = ctx.globalAlpha, op = ctx.globalCompositeOperation;
    ctx.globalAlpha = a * (alpha === undefined ? 1 : alpha); ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(c, x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = a; ctx.globalCompositeOperation = op;
  }

  function shadow(ctx, x, y, rx, ry, alpha) {
    ctx.fillStyle = `rgba(0,0,0,${alpha === undefined ? 0.35 : alpha})`;
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill();
  }

  /** Fills the current path and gives it a dark outline. */
  function ink(ctx, fill, width, line) {
    ctx.fillStyle = fill; ctx.fill();
    if (width !== 0) { ctx.strokeStyle = line || '#17110f'; ctx.lineWidth = width || 1.5; ctx.stroke(); }
  }

  /** Builds a path from flat coordinates; `close` defaults to true. */
  function poly(ctx, pts, close) {
    ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    if (close !== false) ctx.closePath();
  }

  function disc(ctx, x, y, rx, ry) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry === undefined ? rx : ry, 0, 0, TAU); }

  function box(ctx, x, y, w, h, r) {
    const q = Math.min(r || 0, w / 2, h / 2);
    ctx.beginPath(); ctx.moveTo(x + q, y);
    ctx.arcTo(x + w, y, x + w, y + h, q); ctx.arcTo(x + w, y + h, x, y + h, q);
    ctx.arcTo(x, y + h, x, y, q); ctx.arcTo(x, y, x + w, y, q); ctx.closePath();
  }

  function fade(ctx, x0, y0, x1, y1, stops) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    stops.forEach((s, i) => Array.isArray(s) ? g.addColorStop(s[0], s[1]) : g.addColorStop(i / (stops.length - 1), s));
    return g;
  }

  /**
   * Text. Options: size, color, align, weight, font, line (outline colour),
   * width (outline width), fit (largest width in stage units).
   */
  function text(ctx, str, x, y, o) {
    let size = o.size || 16;
    const font = () => `${o.weight || 700} ${size}px ${o.font || "'Trebuchet MS','Segoe UI',sans-serif"}`;
    ctx.font = font(); ctx.textAlign = o.align || 'center'; ctx.textBaseline = o.base || 'middle';
    if (o.fit) { const w = ctx.measureText(str).width; if (w > o.fit) { size *= o.fit / w; ctx.font = font(); } }
    if (o.line) { ctx.lineJoin = 'round'; ctx.strokeStyle = o.line; ctx.lineWidth = o.width || size * 0.16; ctx.strokeText(str, x, y); }
    ctx.fillStyle = o.color || '#fff'; ctx.fillText(str, x, y);
  }

  /** Progress bar with a glossy fill. `pct` is clamped to 0..1. */
  function bar(ctx, x, y, w, h, pct, colors) {
    box(ctx, x, y, w, h, h / 2); ink(ctx, 'rgba(8,6,12,.78)', 1.5, 'rgba(255,255,255,.28)');
    const p = clamp(pct, 0, 1);
    if (p <= 0) return;
    ctx.save(); box(ctx, x + 2, y + 2, w - 4, h - 4, h / 2 - 2); ctx.clip();
    ctx.fillStyle = fade(ctx, 0, y, 0, y + h, colors); ctx.fillRect(x + 2, y + 2, (w - 4) * p, h - 4);
    ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(x + 2, y + 2, (w - 4) * p, (h - 4) * 0.38);
    ctx.restore();
  }

  /** Darkens the window edges. */
  function vignette(ctx, alpha, color) {
    const c = layer('vignette' + (color || ''), 256, 256, g => {
      const gr = g.createRadialGradient(128, 128, 70, 128, 128, 182);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, color || '#000');
      g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    }, 1);
    ctx.save(); ctx.globalAlpha = alpha; ctx.drawImage(c, view.x, view.y, view.w, view.h); ctx.restore();
  }

  /**
   * Adds a particle. Fields: x, y, vx, vy, life, size, color, g (gravity),
   * drag, grow, kind ('dot' | 'spark' | 'smoke' | 'chunk' | 'ring' | 'text'), str.
   */
  function emit(p) {
    if (parts.length >= MAX_PARTICLES) parts.shift();
    p.max = p.life; p.rot = p.rot || Math.random() * TAU; p.spin = p.spin === undefined ? (Math.random() - 0.5) * 12 : p.spin;
    parts.push(p);
  }

  /** Emits `n` copies in random directions. `speed` is the largest launch speed. */
  function burst(n, speed, base) {
    const count = view.calm ? Math.ceil(n / 3) : n;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU, v = speed * (0.35 + Math.random() * 0.65);
      emit(Object.assign({}, base, { vx: Math.cos(a) * v + (base.vx || 0), vy: Math.sin(a) * v + (base.vy || 0),
        life: base.life * (0.6 + Math.random() * 0.6), size: base.size * (0.6 + Math.random() * 0.8) }));
    }
  }

  /** Moves and draws all particles in the current coordinate space. */
  function particles(ctx) {
    const dt = view.dt;
    parts = parts.filter(p => (p.life -= dt) > 0);
    for (const p of parts) {
      const drag = Math.exp(-(p.drag || 0) * dt);
      p.vx = (p.vx || 0) * drag; p.vy = (p.vy || 0) * drag + (p.g || 0) * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.spin * dt; p.size += (p.grow || 0) * dt;
      const f = p.life / p.max, size = Math.max(0.1, p.size);
      ctx.save();
      if (p.kind === 'spark') {
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, f * 1.6);
        const len = Math.hypot(p.vx, p.vy) || 1, l = Math.min(26, len * 0.05 + size);
        ctx.strokeStyle = p.color; ctx.lineWidth = size * f; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx / len * l, p.y - p.vy / len * l); ctx.stroke();
      } else if (p.kind === 'smoke') {
        ctx.globalAlpha = f * (p.alpha || 0.35); ctx.fillStyle = p.color; disc(ctx, p.x, p.y, size); ctx.fill();
      } else if (p.kind === 'chunk') {
        ctx.globalAlpha = Math.min(1, f * 2.5); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = p.color; ctx.fillRect(-size, -size * 0.6, size * 2, size * 1.2);
        ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(-size, 0, size * 2, size * 0.6);
      } else if (p.kind === 'ring') {
        ctx.globalAlpha = f; ctx.strokeStyle = p.color; ctx.lineWidth = (p.width || 5) * f; disc(ctx, p.x, p.y, size); ctx.stroke();
      } else if (p.kind === 'text') {
        ctx.globalAlpha = Math.min(1, f * 2);
        text(ctx, p.str, p.x, p.y, { size, color: p.color, line: 'rgba(0,0,0,.75)' });
      } else {
        ctx.globalAlpha = Math.min(1, f * 2); ctx.fillStyle = p.color; disc(ctx, p.x, p.y, size * (0.4 + f * 0.6)); ctx.fill();
      }
      ctx.restore();
    }
  }

  function clear() { parts = []; }

  root.FX = { TAU, view, begin, layer, mem, rnd, lerp, clamp, ease, glow, shadow, ink, poly, disc, box, fade, text, bar, vignette, emit, burst, particles, clear };
})(window);
