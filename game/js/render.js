'use strict';
// Pocket Powerup Racer — canvas renderer.
// Night-city circuit: layered ground, curbed track, detailed cars,
// power-up icons, particles, glow lighting, styled HUD + menus.
// Data-driven: works for every pocket-powerup-racer-* repo unchanged.
const RENDER = (() => {
  const VW = 960, VH = 640; // reference size for text scaling

  // ---------- world backdrop ----------
  let bgCache = null, bgKey = '';
  function worldBounds(s) {
    let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9;
    for (const p of s.track.pts) { minx = Math.min(minx, p.x); maxx = Math.max(maxx, p.x); miny = Math.min(miny, p.y); maxy = Math.max(maxy, p.y); }
    return { minx: minx - 300, maxx: maxx + 300, miny: miny - 300, maxy: maxy + 300 };
  }
  function hash2(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) / 4294967295; }

  function makeBg(s, b) {
    // prerender ground plane covering world bounds at 0.5 scale
    const pad = 320, w = Math.ceil((b.maxx - b.minx + pad * 2) / 2), h = Math.ceil((b.maxy - b.miny + pad * 2) / 2);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const c = cv.getContext('2d'); c.scale(0.5, 0.5);
    c.translate(-(b.minx - pad), -(b.miny - pad));
    // base: dark ground
    c.fillStyle = '#141a26'; c.fillRect(b.minx - pad, b.miny - pad, b.maxx - b.minx + pad * 2, b.maxy - b.miny + pad * 2);
    // city blocks: darker rectangles with lit windows
    const cell = 160;
    for (let gx = Math.floor((b.minx - pad) / cell); gx * cell < b.maxx + pad; gx++) {
      for (let gy = Math.floor((b.miny - pad) / cell); gy * cell < b.maxy + pad; gy++) {
        const r = hash2(gx, gy);
        if (r < 0.45) continue; // park/empty lot
        const bx = gx * cell + 14, by = gy * cell + 14, bw = cell - 28, bh = cell - 28;
        c.fillStyle = r < 0.75 ? '#1b2333' : '#232c40';
        c.fillRect(bx, by, bw, bh);
        c.strokeStyle = 'rgba(0,0,0,0.4)'; c.lineWidth = 2; c.strokeRect(bx, by, bw, bh);
        // windows
        const lit = hash2(gx * 7 + 1, gy * 13 + 5);
        c.fillStyle = 'rgba(255,210,120,0.5)';
        const cols = 4, rows = 3;
        for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
          if (hash2(gx * 31 + i, gy * 17 + j) < lit * 0.7) {
            c.fillRect(bx + 10 + i * (bw - 20) / cols, by + 10 + j * (bh - 20) / rows, 8, 6);
          }
        }
      }
    }
    // street grid lines
    c.strokeStyle = 'rgba(90,110,140,0.12)'; c.lineWidth = 3;
    for (let x = Math.floor((b.minx - pad) / cell) * cell; x < b.maxx + pad; x += cell) { c.beginPath(); c.moveTo(x, b.miny - pad); c.lineTo(x, b.maxy + pad); c.stroke(); }
    for (let y = Math.floor((b.miny - pad) / cell) * cell; y < b.maxy + pad; y += cell) { c.beginPath(); c.moveTo(b.minx - pad, y); c.lineTo(b.maxx + pad, y); c.stroke(); }
    return cv;
  }

  // ---------- decor particles ----------
  let decor = [];
  let prevHealth = -1, prevWrecked = false, prevPhase = '';
  function stepDecor(s, cam, vw, vh, dt) {
    const p = s.cars && s.cars[0];
    // speed streaks while nitro / fast
    if (FX.motion() && p && !p.wrecked && s.phase === 'race' && (p.nitro > 0 || Math.abs(p.speed) > 150)) {
      const n = p.nitro > 0 ? 3 : 1;
      for (let i = 0; i < n; i++) {
        const back = 20 + Math.random() * 10;
        decor.push({ x: p.x - Math.cos(p.ang) * back + (Math.random() - 0.5) * 14, y: p.y - Math.sin(p.ang) * back + (Math.random() - 0.5) * 14,
          vx: -Math.cos(p.ang) * 300 + (Math.random() - 0.5) * 60, vy: -Math.sin(p.ang) * 300 + (Math.random() - 0.5) * 60,
          life: 0.4, ttl: 0.4, r: 2 + Math.random() * 2, color: p.nitro > 0 ? '#39e07a' : '#9fc8ff', kind: 'spark', drag: 1, grav: 0 });
      }
    }
    // drift smoke when turning hard at speed
    if (FX.motion() && p && !p.wrecked && Math.abs(p.steerVis || 0) > 1.6 && Math.abs(p.speed) > 90) {
      decor.push({ x: p.x - Math.cos(p.ang) * 14, y: p.y - Math.sin(p.ang) * 14, vx: (Math.random() - 0.5) * 30, vy: -20 - Math.random() * 20,
        life: 0.7, ttl: 0.7, r: 4 + Math.random() * 3, color: '#8a93a8', kind: 'smoke', drag: 0.96, grav: -20 });
    }
    // pickup sparkle: detect newly taken
    if (s.pickups) for (const pk of s.pickups) {
      if (pk.taken && !pk._sparked) { pk._sparked = true; FX.burst(decor, pk.x, pk.y, FX.motion() ? 8 : 3, { color: DATA.powerups[pk.name].color, speed: 120, life: 0.5, r: 2.5, kind: 'glow', grav: -30 }); }
      if (!pk.taken) pk._sparked = false;
    }
    // player damage / wreck
    if (p) {
      if (prevHealth >= 0 && p.health < prevHealth && !p.wrecked) FX.burst(decor, p.x, p.y, FX.motion() ? 14 : 6, { color: ['#ff6a55', '#ffd977'], speed: 200, life: 0.5, r: 3, grav: 60 });
      if (!prevWrecked && p.wrecked) FX.burst(decor, p.x, p.y, FX.motion() ? 40 : 12, { color: ['#ff6a55', '#ffb300', '#5a6478', '#ffd977'], speed: 280, life: 0.9, r: 4, kind: 'dot', grav: 120 });
      prevHealth = p.health; prevWrecked = p.wrecked;
    }
    FX.stepParts(decor, dt);
    const m = 120;
    decor = decor.filter(d => d.x > cam.x - m && d.x < cam.x + vw + m && d.y > cam.y - m && d.y < cam.y + vh + m && d.life > 0);
  }

  // ---------- track ----------
  function drawTrack(ctx, s) {
    const tr = s.track;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    // shoulder (dark verge)
    ctx.strokeStyle = '#0d1119'; ctx.lineWidth = tr.halfWidth * 2 + 26;
    ctx.beginPath(); tr.pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.stroke();
    // asphalt
    const g = ctx.createLinearGradient(tr.pts[0].x, tr.pts[0].y, tr.pts[tr.pts.length - 1].x, tr.pts[tr.pts.length - 1].y);
    g.addColorStop(0, '#2c3242'); g.addColorStop(0.5, '#333b4e'); g.addColorStop(1, '#2c3242');
    ctx.strokeStyle = g; ctx.lineWidth = tr.halfWidth * 2;
    ctx.beginPath(); tr.pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.stroke();
    // curbs: dashed red/white edge lines
    ctx.save();
    ctx.strokeStyle = '#e8e8ee'; ctx.lineWidth = 5; ctx.setLineDash([22, 22]);
    ctx.beginPath(); tr.pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.stroke();
    ctx.strokeStyle = '#d8402e'; ctx.lineWidth = 5;
    ctx.setLineDash([22, 22]); ctx.lineDashOffset = 22;
    ctx.beginPath(); tr.pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.stroke();
    ctx.restore();
    // asphalt texture: subtle noise dashes along center
    ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 2; ctx.setLineDash([6, 26]);
    ctx.beginPath(); tr.pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
    // center dashes
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 4; ctx.setLineDash([16, 20]);
    ctx.beginPath(); tr.pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
    // start/finish checker (two rows across track)
    const p0 = tr.pts[0];
    ctx.save(); ctx.translate(p0.x, p0.y); ctx.rotate(Math.atan2(p0.ty, p0.tx));
    for (let r = -4; r <= 4; r++) for (let c = -3; c <= 3; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#101014' : '#f2f2f8';
      ctx.fillRect(c * 9 - 9, r * 9 - tr.halfWidth + 9, 9, 9);
    }
    ctx.restore();
    // start lights gantry
    ctx.save(); ctx.translate(p0.x - p0.tx * 30, p0.y - p0.ty * 30); ctx.rotate(Math.atan2(p0.ty, p0.tx));
    ctx.fillStyle = '#1a2030'; ctx.fillRect(-4, -tr.halfWidth - 14, 8, tr.halfWidth * 2 + 28);
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = s.countdown > 0 ? '#ff4030' : '#39e07a';
      FX.glow(ctx, 0, -tr.halfWidth - 6 + i * 16, 8, s.countdown > 0 ? '#ff4030' : '#39e07a', 0.8);
      ctx.beginPath(); ctx.arc(0, -tr.halfWidth - 6 + i * 16, 5, 0, 7); ctx.fill();
    }
    ctx.restore();
  }

  // ---------- entities ----------
  function drawPickup(ctx, s, pk) {
    if (pk.taken) return;
    const d = DATA.powerups[pk.name];
    const bob = Math.sin(s.time * 3 + pk.x * 0.1) * 3;
    ctx.save(); ctx.translate(pk.x, pk.y + bob);
    FX.glow(ctx, 0, 0, 20, d.color, 0.55);
    ctx.fillStyle = 'rgba(10,14,24,0.85)';
    ctx.beginPath(); ctx.arc(0, 0, 11, 0, 7); ctx.fill();
    ctx.strokeStyle = d.color; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = d.color; ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(pk.name[0], 0, 1);
    ctx.restore();
  }

  function drawCar(ctx, s, car) {
    ctx.save(); ctx.translate(car.x, car.y); ctx.rotate(car.ang + (car.spin > 0 ? car.spin * 2 : 0));
    const wreck = car.wrecked;
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath(); ctx.ellipse(2, 4, 20, 12, 0, 0, 7); ctx.fill();
    if (wreck) ctx.globalAlpha = 0.75;
    const col = car.def.color;
    // wheels
    ctx.fillStyle = '#14161c';
    for (const [wx, wy] of [[-11, -10], [11, -10], [-11, 10], [11, 10]]) ctx.fillRect(wx - 4, wy - 2.5, 8, 5);
    // body: rounded wedge, nose forward (+x)
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(20, 0); ctx.lineTo(10, -9); ctx.lineTo(-14, -8); ctx.lineTo(-18, 0); ctx.lineTo(-14, 8); ctx.lineTo(10, 9); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = FX.shade(col, -0.45); ctx.lineWidth = 1.6; ctx.stroke();
    // nose highlight
    ctx.fillStyle = FX.shade(col, 0.25);
    ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(10, -6); ctx.lineTo(8, 0); ctx.lineTo(10, 6); ctx.closePath(); ctx.fill();
    // cockpit
    ctx.fillStyle = '#101623';
    ctx.beginPath(); ctx.ellipse(-1, 0, 8, 6, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(140,200,255,0.5)';
    ctx.beginPath(); ctx.ellipse(-2, -1, 5, 3.5, 0, 0, 7); ctx.fill();
    // spoiler (class S gets bigger)
    const sp = car.cls === 'S' ? 1.3 : 1;
    ctx.fillStyle = FX.shade(col, -0.3);
    ctx.fillRect(-19 * sp, -9 * sp, 4 * sp, 18 * sp);
    ctx.fillStyle = FX.shade(col, -0.15);
    ctx.fillRect(-17 * sp, -11 * sp, 8 * sp, 4 * sp);
    // headlights
    if (!wreck) {
      ctx.fillStyle = '#fff6c8';
      ctx.beginPath(); ctx.arc(18, -5, 2.2, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(18, 5, 2.2, 0, 7); ctx.fill();
      FX.glow(ctx, 19, 0, 16, '#ffe9a0', 0.35);
    }
    // taillights
    ctx.fillStyle = wreck ? '#551111' : '#ff3a2e';
    ctx.fillRect(-19, -7, 3, 4); ctx.fillRect(-19, 3, 3, 4);
    // nitro flames
    if (car.nitro > 0) {
      const fl = 8 + Math.random() * 8;
      ctx.fillStyle = '#39e07a';
      ctx.beginPath(); ctx.moveTo(-18, -4); ctx.lineTo(-18 - fl, 0); ctx.lineTo(-18, 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#d8ffe8';
      ctx.beginPath(); ctx.moveTo(-18, -2); ctx.lineTo(-18 - fl * 0.6, 0); ctx.lineTo(-18, 2); ctx.closePath(); ctx.fill();
    }
    // shield dome
    if (car.shield > 0) {
      ctx.strokeStyle = `rgba(140,210,255,${0.5 + Math.sin(s.time * 6) * 0.2})`; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(0, 0, 24, 15, 0, 0, 7); ctx.stroke();
      ctx.fillStyle = 'rgba(120,200,255,0.10)';
      ctx.beginPath(); ctx.ellipse(0, 0, 24, 15, 0, 0, 7); ctx.fill();
    }
    // invuln sparkle
    if (car.invulnerable > 0 && !wreck) {
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(0, 0, 21 + Math.sin(s.time * 8) * 2, 0, 7); ctx.stroke();
    }
    // player marker
    if (car.isPlayer && !wreck) {
      ctx.fillStyle = '#ffd977';
      ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(-6, -34); ctx.lineTo(6, -34); ctx.closePath(); ctx.fill();
      FX.text(ctx, 'P1', 0, -40, 10, '#ffd977', { bold: true, stroke: true, strokeColor: 'rgba(0,0,0,0.8)' });
    }
    ctx.restore();
    // health bar + name (screen-aligned, world space)
    if (!wreck) {
      const w = car.isPlayer ? 44 : 30, pct = car.health / car.maxHealth;
      ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(car.x - w / 2, car.y - 22, w, 5);
      ctx.fillStyle = pct > 0.5 ? '#4fc36b' : pct > 0.25 ? '#e0b83a' : '#e05545';
      ctx.fillRect(car.x - w / 2 + 1, car.y - 21, (w - 2) * pct, 3);
      if (car.isPlayer) {
        FX.text(ctx, `P${car.rank}`, car.x, car.y - 30, 13, '#ffd977', { bold: true, stroke: true, strokeColor: 'rgba(0,0,0,0.8)' });
      }
    } else {
      // wreck: little smoke handled by decor; draw name greyed
      FX.text(ctx, car.name, car.x, car.y - 20, 9, '#778', { stroke: true, strokeColor: 'rgba(0,0,0,0.7)' });
    }
  }

  function drawDome(ctx, d, t) {
    ctx.save(); ctx.translate(d.x, d.y);
    const pulse = 0.75 + Math.sin(t * 8) * 0.15;
    ctx.strokeStyle = `rgba(90,170,255,${0.8 * Math.min(1, d.life) * pulse})`; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, d.r * (1.5 - d.life * 0.3), 0, 7); ctx.stroke();
    const g = ctx.createRadialGradient(0, 0, d.r * 0.3, 0, 0, d.r);
    g.addColorStop(0, 'rgba(90,170,255,0.28)'); g.addColorStop(1, 'rgba(90,170,255,0.03)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, d.r, 0, 7); ctx.fill();
    // hex-ish shimmer rings
    ctx.strokeStyle = `rgba(160,220,255,${0.5 * pulse})`; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, d.r * 0.6, 0, 7); ctx.stroke();
    ctx.restore();
  }

  function drawMine(ctx, m, t) {
    ctx.save(); ctx.translate(m.x, m.y);
    const armed = m.arm <= 0;
    const blink = armed && Math.floor(t * 6) % 2 === 0;
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(0, 4, 10, 5, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#3a4152'; ctx.beginPath(); ctx.arc(0, 0, 9, 0, 7); ctx.fill();
    ctx.strokeStyle = '#59637a'; ctx.lineWidth = 1.5; ctx.stroke();
    // spikes
    ctx.strokeStyle = '#8a93a8'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 7, Math.sin(a) * 7); ctx.lineTo(Math.cos(a) * 12, Math.sin(a) * 12); ctx.stroke();
    }
    // light
    ctx.fillStyle = blink ? '#ff4030' : '#7a2020';
    FX.glow(ctx, 0, 0, blink ? 14 : 8, '#ff4030', blink ? 0.9 : 0.4);
    ctx.beginPath(); ctx.arc(0, 0, 3, 0, 7); ctx.fill();
    ctx.restore();
  }

  function drawProjectile(ctx, pr) {
    ctx.save(); ctx.translate(pr.x, pr.y); ctx.rotate(pr.ang || 0);
    if (pr.kind === 'shunt') {
      FX.glow(ctx, 0, 0, 20, '#ff3355', 0.8);
      ctx.fillStyle = '#ff3355';
      ctx.beginPath(); ctx.moveTo(10, 0); ctx.lineTo(-6, -6); ctx.lineTo(-3, 0); ctx.lineTo(-6, 6); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#ffd0d8'; ctx.lineWidth = 1.5; ctx.stroke();
      // trail
      ctx.strokeStyle = 'rgba(255,60,90,0.5)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(-22, 0); ctx.stroke();
    } else {
      FX.glow(ctx, 0, 0, 12, '#aaddff', 0.7);
      ctx.fillStyle = '#dff2ff'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, 7); ctx.fill();
    }
    ctx.restore();
  }

  // ---------- HUD ----------
  function drawHUD(ctx, s, vw, vh) {
    if (s.phase !== 'race' && s.phase !== 'results') return;
    const u = Math.min(vw / VW, vh / VH);
    const p = s.cars[0];
    // position panel top-left
    FX.panel(ctx, 12, 12, Math.max(120, 150 * u), Math.max(58, 74 * u), { radius: 12 });
    FX.text(ctx, `P${p.rank}`, 30 * u + 10, 34 * u, Math.max(22, 34 * u), '#ffd977', { align: 'left', bold: true });
    FX.text(ctx, `/ ${s.cars.length}`, 78 * u + 8, 36 * u, Math.max(12, 16 * u), '#9ab0d0', { align: 'left' });
    const ev = DATA.events[s.eventIdx];
    FX.text(ctx, `LAP ${Math.min((p.lapsCompleted || 0) + 1, ev.laps)}/${ev.laps}`, 20 * u + 8, 58 * u, Math.max(11, 14 * u), '#cfe0f0', { align: 'left' });
    // health bar
    const bw = Math.max(140, 180 * u), bx = 16, by = 78 * u;
    FX.text(ctx, 'HULL', bx, by - 6 * u, Math.max(10, 12 * u), '#ff9a8a', { align: 'left', bold: true });
    FX.bar(ctx, bx + 52 * u, by - 16 * u, bw - 56 * u, Math.max(9, 13 * u), p.health / p.maxHealth,
      { fg: p.health / p.maxHealth > 0.5 ? '#4fc36b' : p.health / p.maxHealth > 0.25 ? '#e0b83a' : '#e05545' });
    // fans top-right
    FX.panel(ctx, vw - Math.max(140, 170 * u) - 12, 12, Math.max(140, 170 * u), Math.max(44, 56 * u), { radius: 12 });
    FX.text(ctx, `FANS ${s.fans}`, vw - 30 * u, 34 * u, Math.max(15, 22 * u), '#ffd977', { bold: true });
    // inventory slots bottom-right
    for (let i = 0; i < 3; i++) {
      const w = Math.max(38, 46 * u), x = vw - 14 - w * 3 - 10 * u + i * (w + 10 * u), y = vh - Math.max(50, 62 * u);
      FX.panel(ctx, x, y, w, Math.max(36, 44 * u), { radius: 9, fill: 'rgba(10,14,24,0.78)' });
      const nm = p.inv[i];
      if (nm) {
        FX.glow(ctx, x + w / 2, y + w / 2 - 4 * u, 14 * u, DATA.powerups[nm].color, 0.5);
        FX.text(ctx, nm[0], x + w / 2, y + w / 2 - 4 * u, Math.max(13, 17 * u), DATA.powerups[nm].color, { bold: true });
      }
      FX.text(ctx, `${i + 1}`, x + w / 2, y + Math.max(32, 40 * u) - 2 * u, Math.max(9, 11 * u), '#7a8aa8');
    }
    FX.text(ctx, 'SPACE fire · 1-3 slot · arrows drive · ESC menu', vw - 16, vh - 12, Math.max(10, 12 * u), '#8aa0c0', { align: 'right' });
    // countdown
    if (s.countdown > 0) {
      const label = s.countdown > 0.5 ? String(Math.ceil(s.countdown - 0.5)) : 'GO!';
      const pop = 1 + Math.max(0, (s.countdown % 1) - 0.8) * 2;
      FX.text(ctx, label, vw / 2, vh / 2 - 50 * u, Math.max(48, 84 * u * pop), s.countdown > 0.5 ? '#fff' : '#39e07a',
        { bold: true, alpha: 0.9, stroke: true, strokeColor: 'rgba(0,0,0,0.85)', shadow: true, shadowColor: 'rgba(0,0,0,0.8)' });
    }
    // toast
    if (s.msgT > 0) {
      FX.text(ctx, s.msg, vw / 2, 108 * u, Math.max(15, 21 * u), '#ffd977', { bold: true, alpha: Math.min(1, s.msgT), stroke: true, strokeColor: 'rgba(0,0,0,0.85)' });
    }
    minimap(ctx, s, u, vw, vh);
  }

  function minimap(ctx, s, u, vw, vh) {
    const tr = s.track, mw = Math.max(130, 160 * u), mh = Math.max(90, 110 * u);
    let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9;
    for (const p of tr.pts) { minx = Math.min(minx, p.x); maxx = Math.max(maxx, p.x); miny = Math.min(miny, p.y); maxy = Math.max(maxy, p.y); }
    const sc = Math.min(mw / (maxx - minx), mh / (maxy - miny));
    const ox = 14, oy = vh - mh - Math.max(70, 84 * u);
    FX.panel(ctx, ox - 6, oy - 6, mw + 12, mh + 12, { radius: 10, fill: 'rgba(8,12,22,0.72)' });
    ctx.strokeStyle = '#5a6a80'; ctx.lineWidth = Math.max(2, 4 * u); ctx.beginPath();
    tr.pts.forEach((p, i) => {
      const x = ox + (p.x - minx) * sc, y = oy + (p.y - miny) * sc;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.closePath(); ctx.stroke();
    for (const c of s.cars) {
      if (c.wrecked) continue;
      const x = ox + (c.x - minx) * sc, y = oy + (c.y - miny) * sc;
      ctx.fillStyle = c.isPlayer ? '#ffd977' : c.def.color;
      ctx.beginPath(); ctx.arc(x, y, c.isPlayer ? 3.5 : 2.5, 0, 7); ctx.fill();
    }
  }

  // ---------- screens ----------
  function drawTitle(ctx, s, vw, vh) {
    // animated night-city backdrop
    const g = ctx.createLinearGradient(0, 0, 0, vh);
    g.addColorStop(0, '#0a0e1c'); g.addColorStop(0.6, '#101a30'); g.addColorStop(1, '#0c1220');
    ctx.fillStyle = g; ctx.fillRect(0, 0, vw, vh);
    // skyline silhouette
    const rng = FX.rng(99);
    ctx.fillStyle = '#0d1424';
    for (let x = 0; x < vw; x += 46) {
      const bh = 60 + rng() * 160;
      ctx.fillRect(x, vh * 0.62 - bh, 40, bh);
      ctx.fillStyle = 'rgba(255,210,120,0.5)';
      for (let wy = 0; wy < 4; wy++) if (rng() < 0.5) ctx.fillRect(x + 6 + (wy % 2) * 16, vh * 0.62 - bh + 10 + wy * 22, 6, 8);
      ctx.fillStyle = '#0d1424';
    }
    // road with light streaks
    ctx.fillStyle = '#141a28'; ctx.fillRect(0, vh * 0.62, vw, vh * 0.38);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 3; ctx.setLineDash([30, 30]);
    ctx.beginPath(); ctx.moveTo(0, vh * 0.81); ctx.lineTo(vw, vh * 0.81); ctx.stroke(); ctx.setLineDash([]);
    FX.glow(ctx, vw / 2, vh * 0.66, vw * 0.3, '#4a6aff', 0.25);
    const u = Math.min(vw / VW, vh / VH);
    FX.text(ctx, 'POCKET POWERUP RACER', vw / 2, vh * 0.20, Math.max(28, 58 * u), '#ffd977', { bold: true, stroke: true, strokeColor: 'rgba(0,0,0,0.8)', shadow: true });
    FX.text(ctx, 'Race hard. Hit harder.', vw / 2, vh * 0.275, Math.max(15, 24 * u), '#9fc8e8');
    FX.text(ctx, 'arrows drive · grab powerups · wreck the field · win fans', vw / 2, vh * 0.325, Math.max(12, 16 * u), '#7a90b0');
    FX.text(ctx, 'ENTER — event select      M — reduce motion', vw / 2, vh * 0.80, Math.max(12, 16 * u), '#cfe0f0', { stroke: true, strokeColor: 'rgba(0,0,0,0.8)' });
    FX.vignette(ctx, vw, vh, 0.45);
  }

  function drawCarPreview(ctx, car, x, y, size) {
    ctx.save(); ctx.translate(x, y); ctx.scale(size / 40, size / 40);
    const col = car.color;
    ctx.fillStyle = '#14161c';
    for (const [wx, wy] of [[-11, -10], [11, -10], [-11, 10], [11, 10]]) ctx.fillRect(wx - 4, wy - 2.5, 8, 5);
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(10, -9); ctx.lineTo(-14, -8); ctx.lineTo(-18, 0); ctx.lineTo(-14, 8); ctx.lineTo(10, 9); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = FX.shade(col, -0.45); ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#101623'; ctx.beginPath(); ctx.ellipse(-1, 0, 8, 6, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff6c8'; ctx.beginPath(); ctx.arc(18, -5, 2.2, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(18, 5, 2.2, 0, 7); ctx.fill();
    ctx.restore();
  }

  function menu(ctx, s, vw, vh, title, items, opts) {
    FX.darkness(ctx, vw, vh, 0.72);
    const u = Math.min(vw / VW, vh / VH);
    const pw = Math.min(vw * 0.8, 560 * u), ph = Math.min(vh * 0.72, 60 + items.length * 46 * u + 60 * u);
    const px = (vw - pw) / 2, py = (vh - ph) / 2;
    FX.panel(ctx, px, py, pw, ph, { radius: 18, fill: 'rgba(12,16,30,0.92)', border: 'rgba(255,217,119,0.35)' });
    FX.text(ctx, title, vw / 2, py + 40 * u, Math.max(18, 28 * u), '#ffd977', { bold: true });
    const sel = s.sel || 0;
    items.forEach((it, i) => {
      const y = py + (86 + i * 46) * u;
      if (i === sel) {
        FX.panel(ctx, px + 20 * u, y - 20 * u, pw - 40 * u, 40 * u, { radius: 10, fill: 'rgba(255,217,119,0.14)', border: 'rgba(255,217,119,0.5)' });
      }
      FX.text(ctx, (i === sel ? '▶ ' : '   ') + it.label, vw / 2, y, Math.max(13, 19 * u), i === sel ? '#ffd977' : '#9fc8e8', { bold: i === sel });
      if (it.sub) FX.text(ctx, it.sub, vw / 2, y + 17 * u, Math.max(10, 13 * u), '#6a7f9a');
      if (opts && opts.preview && i === sel) {
        drawCarPreview(ctx, opts.preview[i], px + pw - 70 * u, y, 54 * u);
      }
    });
    FX.text(ctx, '↑↓ select · ENTER confirm · ESC back', vw / 2, py + ph - 24 * u, Math.max(11, 14 * u), '#7a8aa8');
  }

  function overlays(ctx, s, vw, vh) {
    if (s.phase === 'title') { drawTitle(ctx, s, vw, vh); return; }
    const u = Math.min(vw / VW, vh / VH);
    if (s.phase === 'events') {
      menu(ctx, s, vw, vh, 'SELECT EVENT', DATA.events.map(e => ({ label: e.name, sub: `${e.track} · ${e.diff} · ${e.laps} laps · ${e.cars} cars — ${e.goal}` })));
    } else if (s.phase === 'cars') {
      menu(ctx, s, vw, vh, 'SELECT CAR', DATA.cars.map(c => ({ label: `${c.name}`, sub: DATA.classes[c.cls].name })), { preview: DATA.cars });
    } else if (s.phase === 'results') {
      FX.darkness(ctx, vw, vh, 0.7);
      const r = s.results;
      const pw = Math.min(vw * 0.7, 460 * u), ph = 300 * u, px = (vw - pw) / 2, py = (vh - ph) / 2;
      FX.panel(ctx, px, py, pw, ph, { radius: 18, fill: 'rgba(12,16,30,0.94)', border: 'rgba(255,217,119,0.4)' });
      FX.text(ctx, 'EVENT COMPLETE', vw / 2, py + 44 * u, Math.max(20, 32 * u), '#ffd977', { bold: true });
      FX.text(ctx, `Finished P${r.pos} / ${r.total}`, vw / 2, py + 96 * u, Math.max(14, 22 * u), '#fff');
      FX.text(ctx, `Fans earned: +${r.fans}`, vw / 2, py + 132 * u, Math.max(13, 19 * u), '#ffd977');
      FX.text(ctx, `Time ${r.time.toFixed(1)}s   Goal: ${r.goalText}${r.goalMet ? ' ✓' : ''}`, vw / 2, py + 168 * u, Math.max(12, 16 * u), '#9fc8e8');
      FX.text(ctx, 'ENTER — next event · ESC — menu', vw / 2, py + ph - 34 * u, Math.max(12, 15 * u), '#7a8aa8');
    }
  }

  // ---------- main ----------
  function draw(ctx, s, vw, vh) {
    vw = vw || VW; vh = vh || VH;
    const dt = 1 / 60;
    if (!s.track || (s.phase !== 'race' && s.phase !== 'results')) {
      stepDecor(s, { x: 0, y: 0 }, vw, vh, dt);
      overlays(ctx, s, vw, vh);
      FX.drawParts(ctx, decor);
      return;
    }
    // camera follows player with smoothing
    const p = s.cars[0];
    const b = worldBounds(s);
    const tx = p ? p.x - vw / 2 : 0, ty = p ? p.y - vh / 2 : 0;
    const k = 0.12;
    s._camX = s._camX == null ? tx : s._camX + (tx - s._camX) * k;
    s._camY = s._camY == null ? ty : s._camY + (ty - s._camY) * k;
    const camX = Math.max(b.minx, Math.min(b.maxx - vw, s._camX));
    const camY = Math.max(b.miny, Math.min(b.maxy - vh, s._camY));
    s._camX = camX; s._camY = camY;
    const cam = { x: camX, y: camY };
    stepDecor(s, cam, vw, vh, dt);

    // backdrop
    const key = `${s.eventIdx}:${s.track.pts[0].x | 0}:${s.track.pts[0].y | 0}:${b.minx | 0}`;
    if (!bgCache || bgKey !== key) { bgCache = makeBg(s, b); bgKey = key; }
    ctx.drawImage(bgCache, b.minx - 320, b.miny - 320);
    // vignette-ish ground tint
    ctx.fillStyle = 'rgba(8,10,18,0.25)'; ctx.fillRect(camX, camY, vw, vh);

    ctx.save(); ctx.translate(-camX, -camY);
    drawTrack(ctx, s);
    for (const pk of s.pickups) drawPickup(ctx, s, pk);
    for (const d of s.domes) drawDome(ctx, d, s.time);
    for (const m of s.mines) drawMine(ctx, m, s.time);
    for (const pr of s.projectiles) drawProjectile(ctx, pr);
    const cars = [...s.cars].sort((a, b2) => a.y - b2.y);
    for (const car of cars) drawCar(ctx, s, car);
    FX.drawParts(ctx, decor);
    ctx.restore();

    drawHUD(ctx, s, vw, vh);
    overlays(ctx, s, vw, vh);
    FX.vignette(ctx, vw, vh, 0.4);
  }

  return { draw, VW, VH };
})();
if (typeof module !== 'undefined') module.exports = RENDER;
