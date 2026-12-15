'use strict';
// Pocket Powerup Racer — canvas renderer. Reads the simulation and draws it.
// The circuit and its surroundings are painted once into a world image; cars,
// lights and effects are drawn live on top.
const RENDER = (() => {
  const TAU = Math.PI * 2;
  const MARGIN = 500, WORLD_SCALE = 1.75; // space around the circuit; pixels per world unit
  const FONT = "'Avenir Next','Segoe UI','Helvetica Neue',Arial,sans-serif";
  const THEMES = {
    night: { ground: '#2b3866', patch: '#34437a', walk: '#4c5684', road: '#3a3f5c', line: '#f4f0ff', kerb: ['#ff3d7a', '#f4f0ff'], roof: ['#2e3765', '#3c3568', '#28476a', '#4a3560'], wall: '#171c38', lit: '#ffd27a', tree: ['#1f5a58', '#2f7d6c'], lamp: '#ffc070', neon: ['#ff3d9a', '#35d6ff', '#9b6bff'], dust: '#8a90b0', dark: 0.5 },
    drain: { ground: '#b79a86', patch: '#c7ab94', walk: '#d9c4ac', road: '#6f6a70', line: '#fff2dc', kerb: ['#e8542e', '#fff2dc'], roof: ['#c98a68', '#a97868', '#d8a878', '#8f7482'], wall: '#7c5650', lit: '#ffe6b0', tree: ['#4f7a3c', '#7ea84c'], lamp: '#ffd090', dust: '#e8d0b0', dark: 0, palms: true, water: '#5fa8a4' },
    coast: { ground: '#ecd298', patch: '#f4dfae', walk: '#cfd3d6', road: '#555b68', line: '#ffffff', kerb: ['#1f8fd0', '#ffffff'], roof: ['#f0f4f6', '#f2a48c', '#8fd0d4', '#f6d27a'], wall: '#b08a72', lit: '#fff', tree: ['#3f8a4a', '#74b850'], lamp: '#fff0c0', dust: '#f0dcae', dark: 0, palms: true, water: '#2fa6c4' },
    town: { ground: '#86a860', patch: '#93b56a', walk: '#d8c8b0', road: '#54525c', line: '#fff6e4', kerb: ['#d8402c', '#fff6e4'], roof: ['#d2683e', '#c2563a', '#e08a52', '#b8604a'], wall: '#a88468', lit: '#ffe9b8', tree: ['#3f7a38', '#6aa848'], lamp: '#ffdf9a', dust: '#d8c8a0', dark: 0 },
    wet: { ground: '#2b4450', patch: '#31505c', walk: '#55707a', road: '#2c3a48', line: '#e8f6ff', kerb: ['#ff5a4a', '#e8f6ff'], roof: ['#6a4a50', '#5a4454', '#7a5650', '#4a5060'], wall: '#26323e', lit: '#ffd48a', tree: ['#1f5c4a', '#2f7a5a'], lamp: '#ffd090', neon: ['#ff6a5a', '#4ad8ff', '#ffc04a'], dust: '#a8c8d8', dark: 0.36, rain: true },
    desert: { ground: '#d99a5a', patch: '#e2a968', walk: '#c88850', road: '#5a4e52', line: '#ffe9a8', kerb: ['#c8402a', '#fff0d0'], roof: ['#c87048', '#e0c090', '#a85a42', '#78a0a0'], wall: '#8c4a34', lit: '#ffe9b8', tree: ['#4f7a42', '#7aa050'], lamp: '#ffdf9a', dust: '#f0c890', dark: 0, cacti: true },
  };
  const themeOf = name => THEMES[/wet/i.test(name) ? 'wet' : /hackney|shoreditch/i.test(name) ? 'night' : /river|drain/i.test(name) ? 'drain' : /brighton|beach|seafront|docks/i.test(name) ? 'coast' : /barcelona|russian hill/i.test(name) ? 'town' : /amboy|route|desert|mojave/i.test(name) ? 'desert' : 'night'];

  let world = null;                 // painted circuit image
  const cam = { x: 0, y: 0, z: 1.5, car: null };
  let skids = [], shake = 0, prev = null, demo = null;

  const tints = new Map();
  /** Mixes a #rrggbb colour towards white (k > 0) or black (k < 0). */
  function tint(hex, k) {
    const id = hex + k; let c = tints.get(id);
    if (!c) { const n = parseInt(hex.slice(1), 16), to = k > 0 ? 255 : 0, a = Math.abs(k); c = `rgb(${[n >> 16, n >> 8 & 255, n & 255].map(v => Math.round(v + (to - v) * a)).join(',')})`; tints.set(id, c); }
    return c;
  }

  // ---------- world image ----------
  function trace(g, pts) { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)); g.closePath(); }
  function gap(tr, x, y) { let d = 1e9; for (let i = 0; i < tr.pts.length; i += 3) d = Math.min(d, Math.hypot(tr.pts[i].x - x, tr.pts[i].y - y)); return d - tr.halfWidth; }

  function building(g, x, y, w, h, th, seed) {
    const r = k => FX.rnd(seed * 17 + k), tall = 16 + r(1) * 34, roof = th.roof[Math.floor(r(2) * th.roof.length)];
    g.fillStyle = 'rgba(0,0,0,.26)'; FX.poly(g, [x + w, y + 8, x + w + tall * 0.9, y + tall * 0.9, x + w + tall * 0.9, y + h + tall, x + tall * 0.7, y + h + tall, x, y + h]); g.fill();
    g.fillStyle = th.wall; g.fillRect(x, y + h - tall, w, tall);
    for (let yy = y + h - tall + 5; yy < y + h - 6; yy += 9) for (let xx = x + 5; xx < x + w - 6; xx += 9) { const on = FX.rnd(xx * 3 + yy * 7 + seed) > (th.dark ? 0.45 : 0.75); g.fillStyle = on ? th.lit : 'rgba(0,0,0,.28)'; g.fillRect(xx, yy, 5, 5.5); }
    const ry = y - tall, rh = h; g.fillStyle = roof; g.fillRect(x, ry, w, rh);
    g.fillStyle = FX.fade(g, x, ry, x + w, ry + rh, ['rgba(255,255,255,.2)', 'rgba(255,255,255,0)', 'rgba(0,0,0,.14)']); g.fillRect(x, ry, w, rh);
    g.strokeStyle = 'rgba(255,255,255,.26)'; g.lineWidth = 3; g.strokeRect(x + 2.5, ry + 2.5, w - 5, rh - 5); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1.4; g.strokeRect(x, ry, w, rh + tall);
    for (let i = 0; i < 3; i++) { const bx = x + 9 + r(i + 3) * (w - 32), by = ry + 9 + r(i + 6) * (rh - 28); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(bx + 3, by + 3, 14, 11); g.fillStyle = tint(roof, 0.25); g.fillRect(bx, by, 14, 11); g.fillStyle = 'rgba(0,0,0,.3)'; FX.disc(g, bx + 7, by + 5.5, 3.4); g.fill(); }
    if (th.neon && r(9) > 0.45) { const c = th.neon[Math.floor(r(10) * th.neon.length)]; g.strokeStyle = c; g.lineWidth = 2.6; g.strokeRect(x + 1, ry + 1, w - 2, rh - 2); FX.glow(g, x + w / 2, ry + rh, w * 0.9, c, 0.32); }
  }
  function tree(g, x, y, s, th, seed) {
    g.fillStyle = 'rgba(0,0,0,.25)'; FX.disc(g, x + s * 0.4, y + s * 0.45, s * 1.05, s * 0.9); g.fill();
    if (th.cacti) { for (const [c, w] of [['#274a2c', s * 0.62], [th.tree[0], s * 0.42], [th.tree[1], s * 0.12]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, y + s * 0.5); g.lineTo(x, y - s * 0.9); g.moveTo(x, y); g.lineTo(x + s * 0.6, y - s * 0.1); g.lineTo(x + s * 0.6, y - s * 0.6); g.moveTo(x, y + s * 0.1); g.lineTo(x - s * 0.6, y); g.lineTo(x - s * 0.6, y - s * 0.4); g.stroke(); } return; }
    if (th.palms) { for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + seed; g.strokeStyle = i % 2 ? th.tree[0] : th.tree[1]; g.lineWidth = s * 0.26; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * s * 0.7, y + Math.sin(a) * s * 0.7 - 4, x + Math.cos(a + 0.2) * s * 1.2, y + Math.sin(a + 0.2) * s * 1.2); g.stroke(); } g.fillStyle = '#7a4c2c'; FX.disc(g, x, y, s * 0.17); g.fill(); return; }
    g.fillStyle = th.tree[0]; g.beginPath(); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + seed, px = x + Math.cos(a) * s * 0.5, py = y + Math.sin(a) * s * 0.5; g.moveTo(px + s * 0.5, py); g.arc(px, py, s * 0.5, 0, TAU); } g.fill();
    g.fillStyle = th.tree[1]; g.beginPath(); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + seed, px = x - s * 0.16 + Math.cos(a) * s * 0.3, py = y - s * 0.2 + Math.sin(a) * s * 0.3; g.moveTo(px + s * 0.3, py); g.arc(px, py, s * 0.3, 0, TAU); } g.fill();
  }

  function paintWorld(g, tr, th, b) {
    g.fillStyle = th.ground; g.fillRect(b.x, b.y, b.w, b.h);
    for (let i = 0; i < 150; i++) { g.fillStyle = i % 3 ? th.patch : 'rgba(0,0,0,.05)'; FX.disc(g, b.x + FX.rnd(i) * b.w, b.y + FX.rnd(i + 300) * b.h, 24 + FX.rnd(i + 7) * 90, 14 + FX.rnd(i + 9) * 50); g.fill(); }
    if (th.water) { // sea or channel along the lower edge
      const y = b.y + b.h - MARGIN + 190; g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.moveTo(b.x, b.y + b.h); for (let x = 0; x <= b.w; x += 20) g.lineTo(b.x + x, y - 8 + Math.sin(x * 0.02) * 12); g.lineTo(b.x + b.w, b.y + b.h); g.fill();
      g.fillStyle = FX.fade(g, 0, y, 0, b.y + b.h, [th.water, '#14607e']); g.beginPath(); g.moveTo(b.x, b.y + b.h); for (let x = 0; x <= b.w; x += 20) g.lineTo(b.x + x, y + Math.sin(x * 0.02) * 12); g.lineTo(b.x + b.w, b.y + b.h); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 2.5; for (let i = 0; i < 70; i++) { const x = b.x + FX.rnd(i) * b.w, yy = y + 26 + FX.rnd(i + 50) * 270; g.beginPath(); g.moveTo(x, yy); g.quadraticCurveTo(x + 14, yy - 6, x + 28, yy); g.stroke(); }
    }
    const shore = th.water ? b.y + b.h - MARGIN + 130 : 1e9, hw = tr.halfWidth;
    // road, widest layer first
    g.lineJoin = 'round';
    trace(g, tr.pts); g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = hw * 2 + 48; g.stroke();
    g.strokeStyle = th.walk; g.lineWidth = hw * 2 + 38; g.stroke();
    g.strokeStyle = th.kerb[1]; g.lineWidth = hw * 2 + 12; g.stroke();
    g.lineCap = 'butt'; g.setLineDash([15, 15]); g.strokeStyle = th.kerb[0]; g.stroke(); g.setLineDash([]); g.lineCap = 'round';
    g.strokeStyle = th.road; g.lineWidth = hw * 2; g.stroke(); g.strokeStyle = th.line; g.lineWidth = hw * 2 - 11; g.stroke(); g.strokeStyle = th.road; g.lineWidth = hw * 2 - 16; g.stroke();
    g.strokeStyle = 'rgba(0,0,0,.10)'; g.lineWidth = 46; g.stroke(); g.strokeStyle = 'rgba(0,0,0,.09)'; g.lineWidth = 24; g.stroke();
    for (let i = 0; i < 1500; i++) { const p = tr.pts[Math.floor(FX.rnd(i) * tr.pts.length)], o = (FX.rnd(i + 2000) - 0.5) * (hw * 2 - 18), f = (FX.rnd(i + 900) - 0.5) * 26; g.fillStyle = i % 2 ? 'rgba(255,255,255,.09)' : 'rgba(0,0,0,.16)'; g.fillRect(p.x - p.ty * o + p.tx * f, p.y + p.tx * o + p.ty * f, 1.5, 1.5); }
    if (th.rain) for (let i = 0; i < 34; i++) { const p = tr.pts[Math.floor(FX.rnd(i + 60) * tr.pts.length)], o = (FX.rnd(i + 70) - 0.5) * hw * 1.5; g.fillStyle = 'rgba(150,205,235,.2)'; FX.disc(g, p.x - p.ty * o, p.y + p.tx * o, 12 + FX.rnd(i) * 20, 6 + FX.rnd(i + 1) * 9); g.fill(); }
    trace(g, tr.pts); g.strokeStyle = th.line; g.globalAlpha = 0.6; g.lineWidth = 2.6; g.lineCap = 'butt'; g.setLineDash([16, 20]); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
    for (let i = 18; i < tr.pts.length - 8; i += 24) { const p = tr.pts[i]; g.save(); g.translate(p.x, p.y); g.rotate(Math.atan2(p.ty, p.tx)); g.fillStyle = 'rgba(255,255,255,.16)'; for (const o of [-35, 35]) { FX.poly(g, [-9, o - 9, 3, o, -9, o + 9, -2, o + 9, 10, o, -2, o - 9]); g.fill(); } g.restore(); }
    // start line and grid boxes
    const p0 = tr.pts[0]; g.save(); g.translate(p0.x, p0.y); g.rotate(Math.atan2(p0.ty, p0.tx));
    for (let c = 0; c < 2; c++) for (let r = 0; r < 14; r++) { g.fillStyle = (r + c) % 2 ? '#15161c' : '#f8f8f8'; g.fillRect(c * 9.6 - 4, r * 9.6 - 67.2, 9.6, 9.6); }
    g.strokeStyle = 'rgba(255,255,255,.65)'; g.lineWidth = 1.8; for (let r = 0; r < 6; r++) for (const c of [-11, 11]) { const x = -r * 26 - 20; g.beginPath(); g.moveTo(x + 12, c - 9.5); g.lineTo(x + 18, c - 9.5); g.lineTo(x + 18, c + 9.5); g.lineTo(x + 12, c + 9.5); g.stroke(); }
    g.restore();
    // surroundings, back to front
    const things = [], cell = 118;
    for (let y = b.y + 10; y < b.y + b.h; y += cell) for (let x = b.x + 10; x < b.x + b.w; x += cell) {
      const q = FX.rnd(x * 0.7 + y * 1.3), w = 66 + FX.rnd(x + y) * 36, h = 56 + FX.rnd(x - y) * 34, cx = x + w / 2, cy = y + h / 2;
      if (gap(tr, cx, cy) > 128 && cy < shore - 40 && q > (th.cacti ? 0.82 : 0.2)) things.push({ y: y + h, d: () => building(g, x, y, w, h, th, q * 99) });
      else for (let k = 0; k < 4; k++) { const tx = x + FX.rnd(x + k * 3 + y) * cell, ty = y + FX.rnd(y + k * 5 + x) * cell; if (gap(tr, tx, ty) > 40 && ty < shore && FX.rnd(tx + ty) > (th.dark ? 0.35 : 0.2)) things.push({ y: ty, d: () => tree(g, tx, ty, 13 + FX.rnd(tx) * 13, th, tx) }); }
    }
    things.sort((a, c) => a.y - c.y).forEach(o => o.d());
    if (th.dark) { g.fillStyle = `rgba(8,8,34,${th.dark * 0.36})`; g.fillRect(b.x, b.y, b.w, b.h); }
    // lamps and tyre walls beside the road
    for (let i = 6; i < tr.pts.length; i += 12) {
      const p = tr.pts[i], n = tr.pts[(i + 10) % tr.pts.length], turn = p.tx * n.ty - p.ty * n.tx, side = turn > 0 ? -1 : 1, o = (hw + 13) * side, x = p.x - p.ty * o, y = p.y + p.tx * o;
      if (Math.abs(turn) > 0.22 && gap(tr, x, y) > 9) for (let k = -3; k <= 3; k++) { const tx = x + p.tx * k * 10, ty = y + p.ty * k * 10; FX.disc(g, tx + 1.5, ty + 2, 5.6); g.fillStyle = 'rgba(0,0,0,.35)'; g.fill(); FX.disc(g, tx, ty, 5.2); FX.ink(g, k % 2 ? '#e8e8ec' : th.kerb[0], 1.2, '#14141a'); FX.disc(g, tx, ty, 2.2); g.fillStyle = '#14141a'; g.fill(); }
      if (i % 24 === 6) { const lx = p.x - p.ty * (hw + 22) * -side, ly = p.y + p.tx * (hw + 22) * -side; if (gap(tr, lx, ly) < 14) continue; if (th.dark) { FX.glow(g, lx + p.ty * 26 * -side, ly - p.tx * 26 * -side, 105, th.lamp, 0.42); FX.glow(g, lx, ly, 22, '#fff0c8', 0.9); } FX.disc(g, lx, ly, 4); FX.ink(g, th.dark ? '#fff4d0' : '#50545e', 1.6, '#1a1c24'); }
    }
  }

  function getWorld(tr, name) {
    if (world && world.tr === tr) return world;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of tr.pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    const b = { x: x0 - MARGIN, y: y0 - MARGIN, w: x1 - x0 + MARGIN * 2, h: y1 - y0 + MARGIN * 2 }, th = themeOf(name), img = world ? world.img : document.createElement('canvas');
    img.width = Math.ceil(b.w * WORLD_SCALE); img.height = Math.ceil(b.h * WORLD_SCALE);
    const g = img.getContext('2d'); g.scale(WORLD_SCALE, WORLD_SCALE); g.translate(-b.x, -b.y); g.lineCap = g.lineJoin = 'round'; paintWorld(g, tr, th, b);
    return world = { tr, img, b, th };
  }

  // ---------- cars ----------
  const CAR_SCALE = 0.84; // keeps cars on the start grid from overlapping
  const SIZE = { C: [15, 8.2], B: [16.5, 8.4], A: [17, 8.8], S: [18, 9.2] };
  /** Car seen from above, nose towards +x, about 34 x 17 units. */
  function carArt(ctx, def, steer, braking, burnt) {
    const [L, W] = SIZE[def.cls] || SIZE.B, c = burnt ? '#34302e' : def.color, sport = def.cls === 'A' || def.cls === 'S';
    for (const [x, y, f] of [[L * 0.58, -W, 1], [L * 0.58, W, 1], [-L * 0.58, -W, 0], [-L * 0.58, W, 0]]) { ctx.save(); ctx.translate(x, y * 0.93); if (f) ctx.rotate(FX.clamp(steer || 0, -2.6, 2.6) * 0.16); FX.box(ctx, -3.7, -1.9, 7.4, 3.8, 1.2); ctx.fillStyle = '#0e0f14'; ctx.fill(); ctx.restore(); }
    ctx.beginPath(); ctx.moveTo(-L, -W * 0.72); ctx.quadraticCurveTo(-L, -W, -L + 4, -W); ctx.bezierCurveTo(-L * 0.3, -W * (sport ? 0.86 : 0.98), L * 0.2, -W * 0.94, L * 0.55, -W * 0.96); ctx.bezierCurveTo(L * 0.86, -W * 0.92, L, -W * (sport ? 0.4 : 0.6), L, 0);
    ctx.bezierCurveTo(L, W * (sport ? 0.4 : 0.6), L * 0.86, W * 0.92, L * 0.55, W * 0.96); ctx.bezierCurveTo(L * 0.2, W * 0.94, -L * 0.3, W * (sport ? 0.86 : 0.98), -L + 4, W); ctx.quadraticCurveTo(-L, W, -L, W * 0.72); ctx.closePath();
    FX.ink(ctx, FX.fade(ctx, 0, -W, 0, W, [tint(c, 0.34), c, tint(c, -0.34)]), 1.1, tint(c, -0.75));
    if (!burnt) { ctx.fillStyle = def.cls === 'C' ? tint(c, 0.2) : 'rgba(255,255,255,.88)'; if (def.cls === 'S') { ctx.fillRect(-L + 1, -1.3, L * 2 - 3, 2.6); } else if (def.cls !== 'C') { ctx.fillRect(-L + 1, -3.4, L * 2 - 4, 2); ctx.fillRect(-L + 1, 1.4, L * 2 - 4, 2); } }
    ctx.strokeStyle = tint(c, -0.4); ctx.lineWidth = 0.7; ctx.beginPath(); ctx.moveTo(L * 0.42, -W * 0.7); ctx.lineTo(L * 0.86, -W * 0.45); ctx.moveTo(L * 0.42, W * 0.7); ctx.lineTo(L * 0.86, W * 0.45); ctx.stroke();
    // cabin
    FX.poly(ctx, [L * 0.4, -W * 0.64, L * 0.16, -W * 0.74, -L * 0.52, -W * 0.7, -L * 0.7, -W * 0.5, -L * 0.7, W * 0.5, -L * 0.52, W * 0.7, L * 0.16, W * 0.74, L * 0.4, W * 0.64]); FX.ink(ctx, burnt ? '#0c0b0b' : '#16243c', 0.9, '#0a0e18');
    FX.box(ctx, -L * 0.42, -W * 0.54, L * 0.54, W * 1.08, 2); ctx.fillStyle = FX.fade(ctx, 0, -W * 0.5, 0, W * 0.5, [tint(c, 0.4), tint(c, -0.12)]); ctx.fill();
    if (burnt) return;
    ctx.fillStyle = 'rgba(190,230,255,.6)'; FX.poly(ctx, [L * 0.36, -W * 0.56, L * 0.2, -W * 0.6, L * 0.2, -W * 0.06, L * 0.36, -W * 0.16]); ctx.fill();
    ctx.fillStyle = '#fffbe0'; for (const d of [-1, 1]) { FX.disc(ctx, L * 0.86, d * W * 0.56, 1.9, 1.3); ctx.fill(); }
    ctx.fillStyle = braking ? '#ff5040' : '#b01820'; for (const d of [-1, 1]) ctx.fillRect(-L - 0.2, d * W * 0.6 - 1.7, 2, 3.4);
    if (sport) { FX.box(ctx, -L - 1.6, -W * 0.96, 3.6, W * 1.92, 1.2); FX.ink(ctx, tint(c, -0.3), 0.9, '#0a0c12'); }
    for (const d of [-1, 1]) { FX.box(ctx, L * 0.2, d * W * 1.02 - 1, 2.6, 2, 0.8); ctx.fillStyle = tint(c, -0.25); ctx.fill(); }
  }

  function beam(ctx, car) {
    const img = FX.layer('beam', 150, 90, g => { const gr = g.createRadialGradient(0, 45, 4, 0, 45, 146); gr.addColorStop(0, 'rgba(255,240,190,.2)'); gr.addColorStop(1, 'rgba(255,240,190,0)'); g.fillStyle = gr; FX.poly(g, [0, 38, 148, 4, 148, 86, 0, 52]); g.fill(); }, 1);
    ctx.save(); ctx.translate(car.x, car.y); ctx.rotate(car.ang); ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(img, 14, -45, 150, 90); ctx.restore();
  }

  function drawCar(ctx, car, v, th) {
    const m = FX.mem(car), c = Math.cos(car.ang), sn = Math.sin(car.ang), braking = m.sp !== undefined && car.speed < m.sp - 0.4; m.sp = car.speed;
    ctx.save(); ctx.translate(car.x + 3, car.y + 5); ctx.rotate(car.ang); FX.box(ctx, -15, -8, 30, 16, 6); ctx.fillStyle = 'rgba(0,0,0,.36)'; ctx.fill(); ctx.restore();
    if (car.isPlayer && !car.wrecked) { ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.6; ctx.setLineDash([7, 5]); ctx.lineDashOffset = -v.t * 14; FX.disc(ctx, car.x, car.y, 25); ctx.stroke(); ctx.setLineDash([]); }
    ctx.save(); ctx.translate(car.x, car.y); ctx.rotate(car.ang);
    if (car.nitro > 0) { for (const [k, q] of [['#2ad0ff', 1], ['#b8ffe0', 0.55]]) { ctx.fillStyle = k; for (const d of [-4, 4]) { const l = (24 + Math.random() * 14) * q; ctx.beginPath(); ctx.moveTo(-15, d - 3 * q); ctx.quadraticCurveTo(-17 - l * 0.5, d - 3.5 * q, -16 - l, d); ctx.quadraticCurveTo(-17 - l * 0.5, d + 3.5 * q, -15, d + 3 * q); ctx.fill(); } } }
    ctx.scale(CAR_SCALE, CAR_SCALE); carArt(ctx, car.def, car.steerVis, braking, car.wrecked); ctx.restore();
    if (car.nitro > 0) FX.glow(ctx, car.x - c * 26, car.y - sn * 26, 48, '#30d8ff', 0.8);
    if (braking && !car.wrecked && th.dark) FX.glow(ctx, car.x - c * 18, car.y - sn * 18, 22, '#ff3020', 0.8);
    if (car.slow > 0 && !car.wrecked) { FX.glow(ctx, car.x, car.y, 34, '#3a90ff', 0.6); ctx.strokeStyle = '#bfe4ff'; ctx.lineWidth = 1.6; for (let i = 0; i < 2; i++) { ctx.beginPath(); for (let k = 0; k < 5; k++) ctx.lineTo(car.x - 16 + k * 8, car.y + (Math.random() - 0.5) * 22); ctx.stroke(); } }
    if (car.shield > 0) { const gr = ctx.createRadialGradient(car.x, car.y, 12, car.x, car.y, 26); gr.addColorStop(0, 'rgba(120,220,255,0)'); gr.addColorStop(1, 'rgba(150,230,255,.5)'); ctx.fillStyle = gr; FX.disc(ctx, car.x, car.y, 26); ctx.fill(); ctx.strokeStyle = 'rgba(235,252,255,.9)'; ctx.lineWidth = 1.8; ctx.stroke(); }
    if (car.wrecked) { if (Math.random() < v.dt * 9) FX.emit({ kind: 'smoke', x: car.x, y: car.y, vx: 6, vy: -26, life: 1.1, size: 6, grow: 17, color: '#3a3638', alpha: 0.5 }); FX.glow(ctx, car.x, car.y, 24 + Math.random() * 5, '#ff7a20', 0.55); return; }
    const pct = car.health / car.maxHealth; if (pct < 1) FX.bar(ctx, car.x - 15, car.y - 27, 30, 5.6, pct, pct > 0.5 ? ['#b8f47a', '#3fa84a'] : pct > 0.25 ? ['#ffe28a', '#e09a20'] : ['#ff9a80', '#d02a20']);
    if (pct < 0.4 && Math.random() < v.dt * 7) FX.emit({ kind: 'smoke', x: car.x + c * 10, y: car.y + sn * 10, vx: 0, vy: -18, life: 0.7, size: 4, grow: 14, color: '#66646c', alpha: 0.4 });
  }

  // ---------- power-ups ----------
  /** White pictogram for a power-up, about 20 units across. */
  function icon(ctx, name) {
    ctx.fillStyle = ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.4; const P = (...a) => { FX.poly(ctx, a); ctx.fill(); };
    if (name === 'Nitro') { P(-8, -6, -2, 0, -8, 6, -3, 6, 3, 0, -3, -6); P(0, -6, 6, 0, 0, 6, 5, 6, 10, 0, 5, -6); }
    else if (name === 'Barge') { FX.disc(ctx, 0, 0, 3.4); ctx.fill(); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; P(Math.cos(a - 0.25) * 6, Math.sin(a - 0.25) * 6, Math.cos(a) * 11, Math.sin(a) * 11, Math.cos(a + 0.25) * 6, Math.sin(a + 0.25) * 6); } }
    else if (name === 'Shunt') { ctx.save(); ctx.rotate(-0.7); FX.box(ctx, -7, -3, 11, 6, 2); ctx.fill(); P(4, -3, 10, 0, 4, 3); P(-7, -3, -10, -7, -3, -3); P(-7, 3, -10, 7, -3, 3); ctx.restore(); }
    else if (name === 'Shock') P(2, -10, -7, 2, -1, 2, -3, 10, 7, -3, 1, -3);
    else if (name === 'Mine') { FX.disc(ctx, 0, 0, 6); ctx.fill(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 9.5, Math.sin(a) * 9.5); ctx.stroke(); } }
    else if (name === 'Bolt') for (const d of [-6, 0, 6]) { FX.box(ctx, -8 + Math.abs(d) * 0.4, d - 1.7, 13, 3.4, 1.7); ctx.fill(); }
    else if (name === 'Repair') { FX.box(ctx, -3, -9, 6, 18, 1.6); ctx.fill(); FX.box(ctx, -9, -3, 18, 6, 1.6); ctx.fill(); }
    else if (name === 'Shield') { ctx.beginPath(); ctx.moveTo(0, -10); ctx.quadraticCurveTo(5, -6, 9, -7); ctx.quadraticCurveTo(9, 6, 0, 11); ctx.quadraticCurveTo(-9, 6, -9, -7); ctx.quadraticCurveTo(-5, -6, 0, -10); ctx.fill(); }
    else FX.text(ctx, name[0], 0, 1, { size: 17, font: FONT });
  }
  const powerColor = name => name === 'Shield' ? '#8a9cff' : DATA.powerups[name].color;
  function token(ctx, name, r) {
    const c = powerColor(name); ctx.beginPath(); for (let i = 0; i < 6; i++) ctx.lineTo(Math.cos(i * TAU / 6 + TAU / 12) * r, Math.sin(i * TAU / 6 + TAU / 12) * r); ctx.closePath();
    FX.ink(ctx, FX.fade(ctx, 0, -r, 0, r, [tint(c, 0.15), tint(c, -0.45)]), r * 0.16, '#fff'); ctx.save(); ctx.scale(r / 15, r / 15); icon(ctx, name); ctx.restore();
  }

  // ---------- race view ----------
  function react(s) {
    if (!prev || prev.cars !== s.cars) { prev = { cars: s.cars, hp: s.cars.map(c => c.health), picks: s.pickups.map(p => p.taken), mines: [] }; skids = []; shake = 0; FX.clear(); }
    s.cars.forEach((c, i) => {
      if (c.health < prev.hp[i]) {
        FX.burst(12, 150, { kind: 'spark', x: c.x, y: c.y, life: 0.4, size: 2, color: '#ffd070' }); if (c.isPlayer) shake = 6;
        if (c.wrecked) { FX.burst(22, 200, { kind: 'chunk', x: c.x, y: c.y, life: 0.8, size: 3, color: c.def.color, drag: 2 }); FX.burst(14, 70, { kind: 'smoke', x: c.x, y: c.y, life: 0.9, size: 9, grow: 30, color: '#ff8a30', alpha: 0.6 }); FX.emit({ kind: 'ring', x: c.x, y: c.y, life: 0.45, size: 10, grow: 190, color: '#fff0b0' }); }
      } prev.hp[i] = c.health;
    });
    s.pickups.forEach((p, i) => { if (p.taken && !prev.picks[i]) { FX.burst(12, 120, { kind: 'spark', x: p.x, y: p.y, life: 0.4, size: 2.4, color: powerColor(p.name) }); FX.emit({ kind: 'ring', x: p.x, y: p.y, life: 0.3, size: 8, grow: 90, color: powerColor(p.name) }); } prev.picks[i] = p.taken; });
    for (const m of prev.mines) if (!s.mines.includes(m) && m.arm <= 0 && FX.mem(m).left > 0.1) { FX.burst(16, 190, { kind: 'spark', x: m.x, y: m.y, life: 0.5, size: 3, color: '#ffb040' }); FX.emit({ kind: 'ring', x: m.x, y: m.y, life: 0.4, size: 10, grow: 150, color: '#ffd080' }); }
    for (const m of s.mines) FX.mem(m).left = m.life;
    prev.mines = s.mines.slice();
  }

  function marks(ctx, s, v, th) {
    if (s.phase === 'race') for (const c of s.cars) {
      const m = FX.mem(c), hard = !c.wrecked && Math.abs(c.speed) > 55 && (c.spin > 0 || Math.abs(c.steerVis) > 1.7), sn = Math.sin(c.ang), cs = Math.cos(c.ang), x = c.x - cs * 10, y = c.y - sn * 10;
      if (hard && m.sx !== undefined) { for (const d of [-7, 7]) skids.push([m.sx - m.ss * d, m.sy + m.sc * d, x - sn * d, y + cs * d]); if (Math.random() < v.dt * 12) FX.emit({ kind: 'smoke', x, y, vx: 0, vy: 0, life: 0.5, size: 4, grow: 16, color: th.dust, alpha: 0.28 }); }
      m.sx = hard ? x : undefined; m.sy = y; m.ss = sn; m.sc = cs;
    }
    if (skids.length > 700) skids.splice(0, skids.length - 700);
    ctx.strokeStyle = 'rgba(10,10,14,.3)'; ctx.lineWidth = 3; ctx.lineCap = 'butt'; ctx.beginPath(); for (const k of skids) { ctx.moveTo(k[0], k[1]); ctx.lineTo(k[2], k[3]); } ctx.stroke(); ctx.lineCap = 'round';
  }

  function race(ctx, v, s) {
    const p = s.cars[0], w = getWorld(s.track, DATA.events[s.eventIdx].track), th = w.th; react(s);
    const zoom = 1.72 - Math.min(0.32, Math.abs(p.speed) * 0.0011);
    if (cam.car !== p) { cam.car = p; cam.x = p.x; cam.y = p.y; cam.z = 1.72; }
    cam.z += (zoom - cam.z) * FX.ease(2); const look = p.wrecked ? 0 : p.speed * 0.42;
    cam.x += (p.x + Math.cos(p.ang) * look * (p.spin > 0 ? 0 : 1) - cam.x) * FX.ease(5); cam.y += (p.y + Math.sin(p.ang) * look * (p.spin > 0 ? 0 : 1) - cam.y) * FX.ease(5);
    const hw = v.w / cam.z / 2, hh = v.h / cam.z / 2, cx = FX.clamp(cam.x, w.b.x + hw, w.b.x + w.b.w - hw), cy = FX.clamp(cam.y, w.b.y + hh, w.b.y + w.b.h - hh);
    shake = Math.max(0, shake - v.dt * 18); const q = v.calm ? 0 : shake;
    ctx.save(); ctx.translate(v.x + v.w / 2 + (Math.random() - 0.5) * q, v.y + v.h / 2 + (Math.random() - 0.5) * q); ctx.scale(cam.z, cam.z); ctx.translate(-cx, -cy);
    ctx.drawImage(w.img, w.b.x, w.b.y, w.b.w, w.b.h);
    marks(ctx, s, v, th);
    for (const k of s.pickups) if (!k.taken) { const y = k.y + Math.sin(v.t * 3 + k.x) * 2.4; FX.shadow(ctx, k.x, k.y + 13, 9, 3.4, 0.35); FX.glow(ctx, k.x, y, 34, powerColor(k.name), 0.65); ctx.save(); ctx.translate(k.x, y); token(ctx, k.name, 12.5); ctx.restore(); }
    for (const d of s.domes) { ctx.globalAlpha = FX.clamp(d.life, 0, 1); const gr = ctx.createRadialGradient(d.x, d.y, 5, d.x, d.y, d.r); gr.addColorStop(0, 'rgba(60,140,255,.12)'); gr.addColorStop(1, 'rgba(80,180,255,.55)'); FX.disc(ctx, d.x, d.y, d.r); ctx.fillStyle = gr; ctx.fill(); ctx.strokeStyle = '#d8f2ff'; ctx.lineWidth = 2.4; ctx.stroke(); for (let i = 0; i < 5; i++) { const a = Math.random() * TAU; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(d.x, d.y); for (let k = 1; k <= 4; k++) ctx.lineTo(d.x + Math.cos(a) * d.r * k / 4 + (Math.random() - 0.5) * 14, d.y + Math.sin(a) * d.r * k / 4 + (Math.random() - 0.5) * 14); ctx.stroke(); } ctx.globalAlpha = 1; FX.glow(ctx, d.x, d.y, d.r * 1.5, '#3a8aff', 0.5 * FX.clamp(d.life, 0, 1)); }
    for (const m of s.mines) { const on = Math.sin(v.t * 12) > 0; FX.shadow(ctx, m.x, m.y + 4, 10, 5, 0.4); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + v.t; FX.poly(ctx, [m.x + Math.cos(a - 0.3) * 7, m.y + Math.sin(a - 0.3) * 7, m.x + Math.cos(a) * 13, m.y + Math.sin(a) * 13, m.x + Math.cos(a + 0.3) * 7, m.y + Math.sin(a + 0.3) * 7]); ctx.fillStyle = '#ffb02a'; ctx.fill(); } FX.disc(ctx, m.x, m.y, 8.4); FX.ink(ctx, '#3a3640', 1.4, '#0c0c10'); FX.disc(ctx, m.x, m.y, 3.2); ctx.fillStyle = on ? '#ff4030' : '#701c18'; ctx.fill(); if (on) FX.glow(ctx, m.x, m.y, 26, '#ff5030', 0.8); }
    if (th.dark) for (const c of s.cars) if (!c.wrecked) beam(ctx, c);
    for (const c of [...s.cars].sort((a, b) => (b.wrecked - a.wrecked) || a.y - b.y)) drawCar(ctx, c, v, th);
    for (const r of s.projectiles) {
      if (!Number.isFinite(r.x + r.y)) continue;
      const hom = r.kind === 'shunt', a = hom ? r.ang : Math.atan2(r.vy, r.vx), col = hom ? '#ff3050' : '#a8e4ff'; FX.glow(ctx, r.x, r.y, hom ? 40 : 24, col, 0.95); ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(hom ? -34 : -24, 0); ctx.quadraticCurveTo(0, -8, 8, 0); ctx.quadraticCurveTo(0, 8, hom ? -34 : -24, 0); ctx.fillStyle = col; ctx.fill(); FX.disc(ctx, 1, 0, hom ? 5 : 3.2); ctx.fillStyle = '#fff'; ctx.fill(); ctx.restore();
      if (hom && Math.random() < v.dt * 30) FX.emit({ kind: 'spark', x: r.x, y: r.y, vx: (Math.random() - 0.5) * 40, vy: (Math.random() - 0.5) * 40, life: 0.4, size: 2, color: '#ff8090' });
    }
    FX.particles(ctx); ctx.restore();
    if (th.rain && !v.calm) { ctx.strokeStyle = 'rgba(200,230,255,.3)'; ctx.lineWidth = 1.4; ctx.beginPath(); for (let i = 0; i < 110; i++) { const x = v.x + ((FX.rnd(i) * v.w - v.t * 160 - cam.x) % v.w + v.w) % v.w, y = v.y + ((FX.rnd(i + 200) * v.h + v.t * (720 + i * 2) - cam.y) % v.h + v.h) % v.h; ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 19); } ctx.stroke(); }
    if (p.nitro > 0 && !v.calm) { ctx.save(); ctx.translate(v.x + v.w / 2, v.y + v.h / 2); ctx.strokeStyle = 'rgba(220,250,255,.35)'; ctx.lineWidth = 3; for (let i = 0; i < 22; i++) { const a = Math.random() * TAU, r = v.w * (0.36 + Math.random() * 0.12); ctx.beginPath(); ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r * 0.72); ctx.lineTo(Math.cos(a) * (r + 90), Math.sin(a) * (r + 90) * 0.72); ctx.stroke(); } ctx.restore(); }
    FX.vignette(ctx, th.dark ? 0.62 : 0.4, '#060814');
    if (p.health / p.maxHealth < 0.3) FX.vignette(ctx, 0.35 + Math.sin(v.t * 6) * 0.12, '#d01c1c');
  }

  // ---------- screens ----------
  const say = (ctx, str, x, y, o) => FX.text(ctx, str, x, y, Object.assign({ font: FONT, weight: 800, line: 'rgba(8,10,24,.75)', width: 4 }, o));
  const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
  const proper = str => str.toLowerCase().replace(/(^|[\s-])\w/g, c => c.toUpperCase());

  /** Circuit outline fitted into a box. Returns the mapping used, for placing markers. */
  function outline(ctx, tr, x, y, w, h, color, width) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of tr.pts) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
    const k = Math.min(w / (x1 - x0), h / (y1 - y0)), at = p => [x + w / 2 + (p.x - (x0 + x1) / 2) * k, y + h / 2 + (p.y - (y0 + y1) / 2) * k];
    for (const [c, l] of [['rgba(6,8,20,.8)', width + 4], [color, width]]) { ctx.strokeStyle = c; ctx.lineWidth = l; ctx.beginPath(); tr.pts.forEach((p, i) => i ? ctx.lineTo(...at(p)) : ctx.moveTo(...at(p))); ctx.closePath(); ctx.stroke(); }
    const s0 = tr.pts[0], [a, b] = at(s0); ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(a - s0.ty * width, b + s0.tx * width); ctx.lineTo(a + s0.ty * width, b - s0.tx * width); ctx.stroke(); return at;
  }

  function hud(ctx, v, s, VW, VH) {
    const p = s.cars[0], L = v.x + 22, R = v.x + v.w - 22, T = v.y + 20, B = v.y + v.h - 22, ev = DATA.events[s.eventIdx];
    say(ctx, nth(p.rank), L, T + 26, { size: 54, align: 'left', weight: 'italic 900', color: p.rank <= 3 ? '#ffd24a' : '#fff', width: 8 }); ctx.font = `italic 900 54px ${FONT}`; const w = ctx.measureText(nth(p.rank)).width;
    say(ctx, 'of ' + s.cars.length, L + w + 12, T + 36, { size: 18, align: 'left' }); say(ctx, 'Lap ' + Math.min((p.lapsCompleted || 0) + 1, ev.laps) + ' of ' + ev.laps, L, T + 72, { size: 20, align: 'left' });
    const at = outline(ctx, s.track, R - 150, T, 150, 96, '#c8d0e8', 6);
    for (const c of s.cars) if (!c.wrecked && !c.isPlayer) { const [x, y] = at(c); FX.disc(ctx, x, y, 3.6); FX.ink(ctx, c.def.color, 1.2, '#0a0c18'); } { const [x, y] = at(p); FX.disc(ctx, x, y, 5.4); FX.ink(ctx, '#fff', 2, '#ff3d5a'); }
    say(ctx, s.fans + ' fans', R, T + 124, { size: 19, align: 'right', color: '#ffd24a' });
    // speed dial
    const gx = L + 62, gy = B - 56, top = DATA.physics.maxSpeed * DATA.physics.nitroMul * 1.1, pct = FX.clamp(Math.abs(p.speed) / top, 0, 1), a0 = Math.PI * 0.8, a1 = Math.PI * 2.2;
    for (const [c, l, e] of [['rgba(8,10,24,.8)', 17, 1], ['rgba(255,255,255,.2)', 9, 1], [p.nitro > 0 ? '#4af0d0' : '#ffb02a', 9, pct]]) { ctx.strokeStyle = c; ctx.lineWidth = l; ctx.beginPath(); ctx.arc(gx, gy, 54, a0, a0 + (a1 - a0) * Math.max(0.001, e)); ctx.stroke(); }
    say(ctx, String(Math.round(Math.abs(p.speed))), gx, gy - 2, { size: 36, weight: 'italic 900' }); say(ctx, 'km/h', gx, gy + 25, { size: 13 });
    // condition
    const hp = p.health / p.maxHealth, hx = L + 134, n = p.cls.health; for (let i = 0; i < n; i++) { const x = hx + i * 21, f = FX.clamp(hp * n - i, 0, 1); FX.poly(ctx, [x + 5, B - 20, x + 23, B - 20, x + 18, B, x, B]); FX.ink(ctx, 'rgba(8,10,24,.75)', 1.4, 'rgba(255,255,255,.5)'); if (f > 0) { FX.poly(ctx, [x + 5, B - 20, x + 5 + 18 * f, B - 20, x + 18 * f, B, x, B]); ctx.fillStyle = hp > 0.5 ? '#6fdc5a' : hp > 0.25 ? '#ffb830' : '#ff4a3a'; ctx.fill(); } }
    say(ctx, 'Health', hx + 4, B - 34, { size: 14, align: 'left' });
    // power-ups: the left one fires next
    for (let i = 0; i < 2; i++) { const r = i ? 24 : 33, x = VW / 2 + (i ? 46 : -14), y = B - 34 + (i ? 8 : 0), nm = p.inv[i]; if (nm) { FX.glow(ctx, x, y, r * 1.7, powerColor(nm), 0.5); ctx.save(); ctx.translate(x, y); token(ctx, nm, r); ctx.restore(); if (!i) say(ctx, nm, x - 44, y + 1, { size: 18, align: 'right' }); } else { ctx.beginPath(); for (let k = 0; k < 6; k++) ctx.lineTo(x + Math.cos(k * TAU / 6 + TAU / 12) * r, y + Math.sin(k * TAU / 6 + TAU / 12) * r); ctx.closePath(); FX.ink(ctx, 'rgba(8,10,24,.55)', 2, 'rgba(255,255,255,.35)'); } }
    if (s.time < 9) say(ctx, 'Arrows or WASD to drive   Space to fire', VW / 2, T + 10, { size: 16 });
    if (s.msgT > 0) { const m = /^(\w+) (\+\d+)$/.exec(s.msg); say(ctx, m ? `${proper(m[1])}! ${m[2]} fans` : s.msg, VW / 2, VH * 0.27, { size: 30, weight: 'italic 900', color: '#ffd24a', width: 7 }); }
    if (s.countdown > 0) lights(ctx, s.countdown, VW / 2, VH * 0.27);
  }

  function lights(ctx, left, x, y) {
    const go = left <= 0.5, on = go ? 3 : 3 - Math.ceil(left - 0.5) + 1; FX.box(ctx, x - 108, y - 38, 216, 76, 20); FX.ink(ctx, 'rgba(12,14,28,.92)', 3, 'rgba(255,255,255,.4)');
    for (let i = 0; i < 3; i++) { const lit = i < on, c = go ? '#3af07a' : '#ff3a30'; FX.disc(ctx, x - 66 + i * 66, y, 25); FX.ink(ctx, lit ? c : '#2a2c3c', 3, '#05060c'); if (lit) { FX.glow(ctx, x - 66 + i * 66, y, 62, c, 0.8); ctx.fillStyle = 'rgba(255,255,255,.5)'; FX.disc(ctx, x - 73 + i * 66, y - 8, 7, 5); ctx.fill(); } }
    if (go) say(ctx, 'GO!', x, y + 92, { size: 88, weight: 'italic 900', color: '#6bff9a', width: 14 });
  }

  /** Street scene behind the menus: the first circuit with decorative traffic. */
  function attract(ctx, v, idx, dim) {
    const ev = DATA.events[idx]; if (!demo || demo.name !== ev.track) demo = { name: ev.track, tr: SIM.buildTrack(DATA.tracks[ev.track]), pos: 20 };
    const w = getWorld(demo.tr, ev.track), N = demo.tr.pts.length; if (!v.calm) demo.pos = (demo.pos + v.dt * 8) % N;
    const spot = (o, lane) => { const f = ((demo.pos + o) % N + N) % N, i = Math.floor(f), a = demo.tr.pts[i], b = demo.tr.pts[(i + 1) % N], k = f - i; return { x: FX.lerp(a.x, b.x, k) - a.ty * lane, y: FX.lerp(a.y, b.y, k) + a.tx * lane, ang: Math.atan2(a.ty, a.tx) }; };
    const c = spot(4, 0), z = 1.5; ctx.save(); ctx.translate(v.x + v.w / 2, v.y + v.h / 2); ctx.scale(z, z); ctx.translate(-c.x, -c.y); ctx.drawImage(w.img, w.b.x, w.b.y, w.b.w, w.b.h);
    for (let i = 0; i < 7; i++) { const q = spot(i * 3.1 - 5, [-38, 22, -12, 40, -30, 10, 34][i]); if (w.th.dark) beam(ctx, q); ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.ang); ctx.fillStyle = 'rgba(0,0,0,.35)'; FX.box(ctx, -15, -5, 36, 19, 7); ctx.fill(); carArt(ctx, DATA.cars[i % DATA.cars.length], 0, false, false); ctx.restore(); } ctx.restore();
    ctx.fillStyle = `rgba(8,9,28,${dim})`; ctx.fillRect(v.x, v.y, v.w, v.h);
  }

  function bigCar(ctx, def, x, y, k, ang, v) {
    ctx.save(); ctx.translate(x + 10, y + 16); ctx.rotate(ang); ctx.scale(k, k); ctx.fillStyle = 'rgba(0,0,0,.45)'; FX.box(ctx, -18, -9, 36, 18, 6); ctx.fill(); ctx.restore();
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(k, k); carArt(ctx, def, v.calm ? 0 : Math.sin(v.t * 1.4) * 0.7, false, false); ctx.restore();
  }

  function title(ctx, v, VW, VH) {
    attract(ctx, v, 0, 0.42); FX.vignette(ctx, 0.8, '#05061a');
    const hero = DATA.cars.find(c => c.cls === 'S') || DATA.cars[0], pals = DATA.cars.filter(c => c !== hero), ang = -0.16, jig = v.calm ? 0 : Math.sin(v.t * 3) * 3;
    ctx.save(); ctx.translate(VW / 2, 372); ctx.rotate(ang); ctx.lineWidth = 5; for (let i = 0; i < 26; i++) { const q = ((FX.rnd(i) + (v.calm ? 0 : v.t * (0.8 + FX.rnd(i + 4)))) % 1), x = 620 - q * 1500, y = (FX.rnd(i + 8) - 0.5) * 270; ctx.strokeStyle = i % 3 ? 'rgba(255,255,255,.22)' : 'rgba(80,230,255,.5)'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 90 + FX.rnd(i) * 120, y); ctx.stroke(); } ctx.restore();
    bigCar(ctx, pals[0] || hero, VW / 2 - 250, 350 + jig, 5, ang, v); bigCar(ctx, pals[1] || hero, VW / 2 + 250, 410 - jig, 5, ang, v);
    FX.glow(ctx, VW / 2 - 190, 420, 130, '#2ad8ff', 0.8); ctx.save(); ctx.translate(VW / 2, 392); ctx.rotate(ang); ctx.scale(7.4, 7.4); for (const [c, q] of [['#2ad0ff', 1], ['#c8fff0', 0.5]]) { ctx.fillStyle = c; for (const d of [-4, 4]) { const l = (15 + (v.calm ? 3 : Math.random() * 7)) * q; ctx.beginPath(); ctx.moveTo(-16, d - 2.6 * q); ctx.quadraticCurveTo(-18 - l / 2, d - 3 * q, -17 - l, d); ctx.quadraticCurveTo(-18 - l / 2, d + 3 * q, -16, d + 2.6 * q); ctx.fill(); } } ctx.restore(); bigCar(ctx, hero, VW / 2, 392, 7.4, ang, v);
    ctx.save(); ctx.translate(VW / 2, 112); ctx.transform(1, -0.035, -0.12, 1, 0, 0); const logo = (str, y, size, cols) => { FX.text(ctx, str, 0, y + 7, { font: FONT, weight: 900, size, fit: 800, color: '#0a0a24', line: '#0a0a24', width: 24 }); FX.text(ctx, str, 0, y, { font: FONT, weight: 900, size, fit: 800, color: FX.fade(ctx, 0, y - size / 2, 0, y + size / 2, cols), line: '#1a1446', width: 11 }); };
    logo('POCKET', -52, 50, ['#ffffff', '#9ee8ff']); logo('POWERUP RACER', 22, 92, ['#fff3a0', '#ff9a1e', '#ff3d6a']); ctx.restore();
    say(ctx, 'Race hard. Hit harder.', VW / 2, 212, { size: 23, weight: 'italic 800' });
    Object.keys(DATA.powerups).forEach((n, i, a) => { ctx.save(); ctx.translate(VW / 2 + (i - (a.length - 1) / 2) * 56, 540 + Math.sin(v.t * 2.4 + i) * 3); token(ctx, n, 20); ctx.restore(); });
    say(ctx, 'Press Enter to start', VW / 2, 598, { size: 25, color: '#ffd24a' });
  }

  const MENU_ROWS = 7;
  /** Calls `paint(item, index, y)` for the rows that fit, scrolled to keep the selection in view. */
  function list(ctx, items, sel, x, step, paint) {
    const first = FX.clamp((sel || 0) - 3, 0, Math.max(0, items.length - MENU_ROWS)), last = Math.min(items.length, first + MENU_ROWS);
    for (let i = first; i < last; i++) paint(items[i], i, 110 + (i - first) * step);
    ctx.fillStyle = '#fff';
    if (first > 0) { FX.poly(ctx, [x - 10, 101, x + 10, 101, x, 91]); ctx.fill(); }
    if (last < items.length) { const y = 110 + MENU_ROWS * step; FX.poly(ctx, [x - 10, y, x + 10, y, x, y + 10]); ctx.fill(); }
  }
  function menuFrame(ctx, v, head, VW, VH) { say(ctx, head, VW / 2, 58, { size: 42, weight: 'italic 900', width: 9 }); say(ctx, 'Up and Down to choose   Enter to confirm   Esc to go back', VW / 2, VH - 28, { size: 15 }); }
  function row(ctx, x, y, w, h, on) { FX.poly(ctx, [x + 14, y, x + w, y, x + w - 14, y + h, x, y + h]); FX.ink(ctx, on ? FX.fade(ctx, x, 0, x + w, 0, ['#ffb02a', '#ff4a6a']) : 'rgba(14,16,40,.82)', on ? 3 : 1.5, on ? '#fff' : 'rgba(255,255,255,.28)'); }

  function events(ctx, v, s, VW, VH) {
    attract(ctx, v, s.sel || 0, 0.6); menuFrame(ctx, v, 'Choose an event', VW, VH); const h = 54;
    list(ctx, DATA.events, s.sel, 255, h + 8, (e, i, y) => { const on = i === s.sel; row(ctx, 40, y, 430, h, on); say(ctx, proper(e.name), 66, y + h * 0.34, { size: Math.min(21, h * 0.38), align: 'left', fit: 380 }); say(ctx, e.track, 64, y + h * 0.72, { size: Math.min(14, h * 0.27), align: 'left', weight: 600, fit: 280 }); say(ctx, e.diff, 446, y + h * 0.72, { size: Math.min(14, h * 0.27), align: 'right', color: on ? '#fff' : '#ffd24a' }); });
    const e = DATA.events[s.sel || 0]; FX.box(ctx, 520, 110, 400, 432, 18); FX.ink(ctx, 'rgba(14,16,40,.82)', 2, 'rgba(255,255,255,.3)'); outline(ctx, demo.tr, 560, 146, 320, 220, '#e8ecff', 13);
    say(ctx, e.track, 720, 412, { size: 23, fit: 360 }); say(ctx, `${e.laps} laps   ${e.cars} cars   ${e.diff}`, 720, 448, { size: 17, weight: 600 }); say(ctx, e.goal, 720, 494, { size: 19, color: '#ffd24a', fit: 360 });
  }

  function cars(ctx, v, s, VW, VH) {
    attract(ctx, v, s.eventIdx, 0.6); menuFrame(ctx, v, 'Choose a car', VW, VH); const h = 54;
    list(ctx, DATA.cars, s.sel, 235, h + 8, (c, i, y) => { const on = i === s.sel; row(ctx, 40, y, 390, h, on); FX.disc(ctx, 72, y + h / 2, h * 0.2); FX.ink(ctx, c.color, 2, '#fff'); say(ctx, c.name, 94, y + h / 2, { size: Math.min(20, h * 0.4), align: 'left', fit: 220 }); say(ctx, DATA.classes[c.cls].name, 406, y + h / 2, { size: Math.min(14, h * 0.3), align: 'right', weight: 600 }); });
    const c = DATA.cars[s.sel || 0], k = DATA.classes[c.cls], all = Object.values(DATA.classes), top = f => Math.max(...all.map(q => q[f]));
    FX.box(ctx, 480, 110, 440, 432, 18); FX.ink(ctx, 'rgba(14,16,40,.82)', 2, 'rgba(255,255,255,.3)'); ctx.save(); FX.box(ctx, 480, 110, 440, 250, 18); ctx.clip(); FX.glow(ctx, 700, 236, 250, c.color, 0.55); ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 2; for (const r of [100, 130, 160]) { FX.disc(ctx, 700, 236, r); ctx.stroke(); } ctx.restore(); bigCar(ctx, c, 700, 236, 9, v.calm ? -0.3 : -0.3 + Math.sin(v.t * 0.7) * 0.25, v);
    say(ctx, c.name, 700, 384, { size: 25, fit: 400 }); [['Speed', k.speed / top('speed')], ['Health', k.health / top('health')], ['Weight', k.mass / top('mass')]].forEach(([l, q], i) => { const y = 424 + i * 36; say(ctx, l, 522, y, { size: 16, align: 'left' }); FX.bar(ctx, 606, y - 8, 270, 16, q, ['#fff0a0', '#ff8a2a']); });
  }

  function results(ctx, v, s, VW, VH) {
    const r = s.results, y = VH / 2 - 190; ctx.fillStyle = 'rgba(8,9,28,.6)'; ctx.fillRect(v.x, v.y, v.w, v.h); FX.box(ctx, VW / 2 - 260, y, 520, 380, 22); FX.ink(ctx, FX.fade(ctx, 0, y, 0, y + 380, ['rgba(42,36,92,.97)', 'rgba(14,16,40,.97)']), 3, r.pos <= 3 ? '#ffd24a' : 'rgba(255,255,255,.5)');
    say(ctx, 'Race finished', VW / 2, y + 48, { size: 28 }); FX.glow(ctx, VW / 2, y + 128, 170, '#ffb02a', 0.45); say(ctx, nth(r.pos), VW / 2, y + 128, { size: 100, weight: 'italic 900', color: r.pos <= 3 ? '#ffd24a' : '#fff', width: 12 }); say(ctx, 'of ' + r.total, VW / 2, y + 194, { size: 18 });
    say(ctx, `+${r.fans} fans`, VW / 2 - 120, y + 240, { size: 25, color: '#ffd24a' }); say(ctx, r.time.toFixed(1) + ' s', VW / 2 + 120, y + 240, { size: 25 }); say(ctx, (r.goalMet ? 'Goal met: ' : 'Goal missed: ') + r.goalText, VW / 2, y + 286, { size: 18, color: r.goalMet ? '#8af0a0' : '#ff9a8a', fit: 460 }); say(ctx, 'Enter for next event   Esc for title', VW / 2, y + 340, { size: 17 });
  }

  function draw(ctx, s, VW, VH) {
    const v = FX.begin(ctx, VW, VH);
    if (s.phase === 'title') title(ctx, v, VW, VH);
    else if (s.phase === 'events') events(ctx, v, s, VW, VH);
    else if (s.phase === 'cars') cars(ctx, v, s, VW, VH);
    else { race(ctx, v, s); if (s.phase === 'results') results(ctx, v, s, VW, VH); else hud(ctx, v, s, VW, VH); }
  }
  return { draw };
})();
if (typeof module !== 'undefined') module.exports = RENDER;
