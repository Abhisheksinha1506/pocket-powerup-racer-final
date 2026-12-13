/* fx.js — shared 2D drawing helpers: color utils, glow sprites, particles,
   vignette/lighting, outlined text, bars, reduced-motion flag.
   Vanilla JS, no dependencies. Each game ships its own copy. */
(function (root) {
  'use strict';
  const FX = {};

  // ---------- math ----------
  FX.clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  FX.lerp = (a, b, t) => a + (b - a) * t;
  FX.dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);
  FX.angLerp = (a, b, t) => {
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return a + d * t;
  };

  // ---------- color ----------
  function parseHex(c) {
    c = (c || '#888').replace('#', '');
    if (c.length === 3) c = c.split('').map(ch => ch + ch).join('');
    const n = parseInt(c, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  FX.rgb = parseHex;
  FX.rgba = (c, a) => { const [r, g, b] = parseHex(c); return `rgba(${r},${g},${b},${a})`; };
  FX.mix = (c1, c2, t) => {
    const a = parseHex(c1), b = parseHex(c2);
    return `rgb(${Math.round(FX.lerp(a[0], b[0], t))},${Math.round(FX.lerp(a[1], b[1], t))},${Math.round(FX.lerp(a[2], b[2], t))})`;
  };
  // f: -1 darken .. +1 lighten (mix toward black/white)
  FX.shade = (c, f) => f < 0 ? FX.mix(c, '#000000', -f) : FX.mix(c, '#ffffff', f);

  // ---------- rng ----------
  FX.rng = function (seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  // ---------- reduced motion ----------
  let rmOverride = null;
  try { rmOverride = root.localStorage && root.localStorage.getItem('fx:rm'); } catch (e) { }
  FX.reducedMotion = function () {
    if (rmOverride === '1') return true;
    if (rmOverride === '0') return false;
    return typeof root.matchMedia === 'function' &&
      root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  };
  FX.motion = function () { return FX.reducedMotion() ? 0 : 1; };
  if (typeof root.addEventListener === 'function') {
    root.addEventListener('keydown', function (e) {
      if (e.key !== 'm' && e.key !== 'M') return;
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      try {
        root.localStorage.setItem('fx:rm', FX.reducedMotion() ? '0' : '1');
        rmOverride = root.localStorage.getItem('fx:rm');
      } catch (err) { }
    });
  }

  // ---------- glow sprites (cached radial gradients) ----------
  const glowCache = new Map();
  function glowSprite(color) {
    let c = glowCache.get(color);
    if (c) return c;
    const S = 64, cv = root.document ? root.document.createElement('canvas') : null;
    if (!cv) return null;
    cv.width = cv.height = S;
    const g = cv.getContext('2d');
    const grad = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    grad.addColorStop(0, FX.rgba(color, 1));
    grad.addColorStop(0.35, FX.rgba(color, 0.55));
    grad.addColorStop(1, FX.rgba(color, 0));
    g.fillStyle = grad; g.fillRect(0, 0, S, S);
    c = cv; glowCache.set(color, c); return c;
  }
  // additive-ish soft light; alpha 0..1, r = radius px
  FX.glow = function (ctx, x, y, r, color, alpha) {
    if (alpha <= 0 || r <= 0) return;
    const sp = glowSprite(color);
    if (!sp) { ctx.fillStyle = FX.rgba(color, alpha); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); return; }
    ctx.save();
    ctx.globalAlpha = FX.clamp(alpha, 0, 1);
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(sp, x - r, y - r, r * 2, r * 2);
    ctx.restore();
  };

  // ---------- particles ----------
  // shape: {x,y,vx,vy,life,ttl,r,color,kind?}
  FX.burst = function (parts, x, y, n, opt) {
    opt = opt || {};
    const sp = opt.speed || 160, life = opt.life || 0.5;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = sp * (0.3 + Math.random() * 0.9);
      parts.push({
        x, y,
        vx: Math.cos(a) * v + (opt.vx || 0), vy: Math.sin(a) * v + (opt.vy || 0) - (opt.lift || 0),
        life: life * (0.6 + Math.random() * 0.7), ttl: life,
        r: (opt.r || 3) * (0.6 + Math.random() * 0.8),
        color: Array.isArray(opt.color) ? opt.color[(Math.random() * opt.color.length) | 0] : (opt.color || '#ffd977'),
        kind: opt.kind || 'dot', drag: opt.drag != null ? opt.drag : 0.9, grav: opt.grav || 0
      });
    }
  };
  FX.stepParts = function (parts, dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life -= dt; if (p.life <= 0) { parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= Math.pow(p.drag, dt * 60); p.vy = p.vy * Math.pow(p.drag, dt * 60) + p.grav * dt;
    }
  };
  FX.drawParts = function (ctx, parts, opt) {
    opt = opt || {};
    const additive = opt.additive !== false;
    for (const p of parts) {
      const a = FX.clamp(p.life / (p.ttl || p.life || 1), 0, 1);
      if (p.kind === 'spark') {
        ctx.save(); ctx.globalCompositeOperation = additive ? 'lighter' : 'source-over';
        ctx.globalAlpha = a; ctx.strokeStyle = p.color; ctx.lineWidth = Math.max(1, p.r * 0.5);
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); ctx.stroke();
        ctx.restore();
      } else if (p.kind === 'smoke') {
        ctx.save(); ctx.globalAlpha = a * 0.35;
        ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1.6 - a * 0.6), 0, 7); ctx.fill();
        ctx.restore();
      } else if (p.kind === 'glow') {
        FX.glow(ctx, p.x, p.y, p.r * (0.5 + a), p.color, a * (opt.alpha || 0.8));
      } else {
        ctx.save(); ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.5, p.r * (0.5 + a * 0.5)), 0, 7); ctx.fill();
        ctx.restore();
      }
    }
  };

  // ---------- text / bars ----------
  FX.text = function (ctx, str, x, y, size, color, o) {
    o = o || {};
    ctx.save();
    ctx.font = (o.bold ? 'bold ' : '') + size + 'px ' + (o.font || "'Trebuchet MS','Segoe UI',sans-serif");
    ctx.textAlign = o.align || 'center';
    ctx.textBaseline = o.baseline || 'middle';
    if (o.alpha != null) ctx.globalAlpha = o.alpha;
    if (o.stroke) {
      ctx.lineWidth = o.strokeWidth || Math.max(2, size / 7);
      ctx.strokeStyle = o.strokeColor || 'rgba(0,0,0,0.75)';
      ctx.lineJoin = 'round';
      ctx.strokeText(str, x, y);
    }
    if (o.shadow) {
      ctx.shadowColor = o.shadowColor || 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = o.shadowBlur || size / 3;
      ctx.shadowOffsetY = o.shadowOffsetY != null ? o.shadowOffsetY : size / 10;
    }
    ctx.fillStyle = color || '#f0e6d2';
    ctx.fillText(str, x, y);
    ctx.restore();
  };

  FX.bar = function (ctx, x, y, w, h, pct, o) {
    o = o || {};
    pct = FX.clamp(pct, 0, 1);
    const r = o.radius != null ? o.radius : h / 2;
    ctx.save();
    ctx.fillStyle = o.bg || 'rgba(0,0,0,0.55)';
    roundRect(ctx, x, y, w, h, r); ctx.fill();
    if (pct > 0) {
      const grad = ctx.createLinearGradient(x, y, x, y + h);
      grad.addColorStop(0, o.fg2 || o.fg || '#7ee08a');
      grad.addColorStop(1, o.fg || '#4a9a55');
      ctx.fillStyle = grad;
      roundRect(ctx, x + 1.5, y + 1.5, Math.max(3, (w - 3) * pct), h - 3, Math.max(1, r - 1.5)); ctx.fill();
    }
    ctx.restore();
  };

  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  FX.roundRect = roundRect;

  // ---------- screen dressing ----------
  FX.vignette = function (ctx, w, h, strength, color) {
    strength = strength == null ? 0.4 : strength;
    const c = color || '0,0,0';
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
    g.addColorStop(0, `rgba(${c},0)`);
    g.addColorStop(1, `rgba(${c},${strength})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  };

  // darkness overlay then light holes (call FX.darkness, draw scene lights via FX.light)
  FX.darkness = function (ctx, w, h, a) {
    ctx.save();
    ctx.fillStyle = `rgba(4,6,14,${a})`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  };
  // erases part of the darkness -> warm light pool. strength 0..1
  FX.light = function (ctx, x, y, r, strength) {
    if (strength <= 0 || r <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(0.6, `rgba(0,0,0,${strength * 0.55})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
    ctx.restore();
  };

  // soft drop shadow for panels
  FX.panel = function (ctx, x, y, w, h, o) {
    o = o || {};
    ctx.save();
    FX.roundRect(ctx, x, y, w, h, o.radius || 10);
    ctx.fillStyle = o.fill || 'rgba(10,12,24,0.82)';
    ctx.fill();
    ctx.strokeStyle = o.border || 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  };

  root.FX = FX;
  if (typeof module !== 'undefined' && module.exports) module.exports = FX;
})(typeof window !== 'undefined' ? window : globalThis);
