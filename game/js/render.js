'use strict';
const RENDER = (() => {
  function drawTrack(ctx, s) {
    const tr = s.track;
    // road: thick polyline
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = '#3a3f4a'; ctx.lineWidth = tr.halfWidth * 2;
    ctx.beginPath();
    tr.pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.closePath(); ctx.stroke();
    // edge lines
    ctx.strokeStyle = '#596072'; ctx.lineWidth = 4;
    ctx.stroke();
    // center dashes
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 3; ctx.setLineDash([14, 18]);
    ctx.beginPath();
    tr.pts.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
    ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
    // start/finish checker
    const p0 = tr.pts[0];
    ctx.save(); ctx.translate(p0.x, p0.y); ctx.rotate(Math.atan2(p0.ty, p0.tx));
    for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#111' : '#eee';
      ctx.fillRect(c * 8 - 8, r * 8 - tr.halfWidth + 8, 8, 8);
    }
    ctx.restore();
  }

  function drawCar(ctx, car) {
    ctx.save(); ctx.translate(car.x, car.y); ctx.rotate(car.ang);
    if (car.wrecked) ctx.globalAlpha = 0.5;
    // body
    ctx.fillStyle = car.def.color;
    ctx.fillRect(-14, -8, 28, 16);
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(-14, -8, 28, 5);
    // cockpit
    ctx.fillStyle = '#1a2030'; ctx.fillRect(-2, -6, 10, 12);
    // nitro flames
    if (car.nitro > 0) { ctx.fillStyle = '#39e07a'; ctx.beginPath(); ctx.moveTo(-14, -5); ctx.lineTo(-26 - Math.random() * 8, 0); ctx.lineTo(-14, 5); ctx.fill(); }
    // shield dome
    if (car.shield > 0) { ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 22, 0, 7); ctx.stroke(); }
    ctx.restore();
    // health bar
    if (!car.wrecked) {
      const w = 30, pct = car.health / car.maxHealth;
      ctx.fillStyle = '#222'; ctx.fillRect(car.x - w / 2, car.y - 24, w, 5);
      ctx.fillStyle = pct > 0.5 ? '#4fc36b' : pct > 0.25 ? '#e0b83a' : '#e05545';
      ctx.fillRect(car.x - w / 2, car.y - 24, w * pct, 5);
      if (car.isPlayer) {
        ctx.fillStyle = '#fff'; ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center';
        ctx.fillText(`P${car.rank}`, car.x, car.y - 30);
      }
    }
  }

  function draw(ctx, s, vw, vh) {
    ctx.fillStyle = '#10141c'; ctx.fillRect(0, 0, vw, vh);
    if (!s.track) { overlays(ctx, s, vw, vh); return; }
    // camera follows player
    const p = s.cars[0];
    const camX = p ? p.x - vw / 2 : 0, camY = p ? p.y - vh / 2 : 0;
    ctx.save(); ctx.translate(-camX, -camY);

    // backdrop grid (off-track)
    ctx.strokeStyle = 'rgba(255,255,255,0.04)'; ctx.lineWidth = 1;
    for (let x = Math.floor(camX / 80) * 80; x < camX + vw + 80; x += 80) { ctx.beginPath(); ctx.moveTo(x, camY); ctx.lineTo(x, camY + vh); ctx.stroke(); }
    for (let y = Math.floor(camY / 80) * 80; y < camY + vh + 80; y += 80) { ctx.beginPath(); ctx.moveTo(camX, y); ctx.lineTo(camX + vw, y); ctx.stroke(); }

    drawTrack(ctx, s);

    // pickups
    for (const pk of s.pickups) {
      if (pk.taken) continue;
      if (pk.x < camX - 40 || pk.x > camX + vw + 40 || pk.y < camY - 40 || pk.y > camY + vh + 40) continue;
      const d = DATA.powerups[pk.name];
      ctx.fillStyle = d.color;
      ctx.beginPath(); ctx.arc(pk.x, pk.y, 9, 0, 7); ctx.fill();
      ctx.fillStyle = '#000'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center';
      ctx.fillText(pk.name[0], pk.x, pk.y + 3.5);
    }
    // domes
    for (const d of s.domes) {
      ctx.strokeStyle = `rgba(80,160,255,${Math.min(1, d.life)})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r * (1.4 - d.life * 0.3), 0, 7); ctx.stroke();
      ctx.fillStyle = 'rgba(80,160,255,0.15)'; ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 7); ctx.fill();
    }
    // mines
    for (const m of s.mines) {
      ctx.fillStyle = '#ffaa22'; ctx.beginPath(); ctx.arc(m.x, m.y, 8, 0, 7); ctx.fill();
      ctx.fillStyle = '#000'; ctx.font = '9px monospace'; ctx.textAlign = 'center'; ctx.fillText('M', m.x, m.y + 3);
    }
    // projectiles
    for (const pr of s.projectiles) {
      ctx.fillStyle = pr.kind === 'shunt' ? '#ff3355' : '#aaddff';
      ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.kind === 'shunt' ? 7 : 4, 0, 7); ctx.fill();
    }
    // cars sorted by y for fake depth
    const cars = [...s.cars].sort((a, b) => a.y - b.y);
    for (const car of cars) drawCar(ctx, car);
    ctx.restore();

    hud(ctx, s, vw, vh);
    overlays(ctx, s, vw, vh);
  }

  function hud(ctx, s, vw, vh) {
    if (s.phase !== 'race' && s.phase !== 'results') return;
    const p = s.cars[0];
    // position big
    ctx.fillStyle = '#ffd977'; ctx.font = 'bold 30px monospace'; ctx.textAlign = 'left';
    ctx.fillText(`P${p.rank}`, 16, 44);
    ctx.font = '13px monospace'; ctx.fillStyle = '#cfe';
    ctx.fillText(`/ ${s.cars.filter(c=>!c.wrecked).length + s.cars.filter(c=>c.wrecked).length}`, 52, 44);
    // lap
    ctx.fillText(`LAP ${Math.min((p.lapsCompleted || 0) + 1, DATA.events[s.eventIdx].laps)}/${DATA.events[s.eventIdx].laps}`, 16, 66);
    // health
    ctx.fillStyle = '#222'; ctx.fillRect(16, 78, 160, 10);
    const pct = p.health / p.maxHealth;
    ctx.fillStyle = pct > 0.5 ? '#4fc36b' : pct > 0.25 ? '#e0b83a' : '#e05545';
    ctx.fillRect(17, 79, 158 * pct, 8);
    // fans
    ctx.fillStyle = '#ffd977'; ctx.font = 'bold 16px monospace';
    ctx.fillText(`FANS ${s.fans}`, vw - 16, 34);
    // inventory slots (right)
    for (let i = 0; i < 3; i++) {
      const x = vw - 200 + i * 46, y = vh - 44;
      ctx.strokeStyle = '#556'; ctx.strokeRect(x, y, 40, 34);
      const nm = p.inv[i];
      if (nm) { ctx.fillStyle = DATA.powerups[nm].color; ctx.beginPath(); ctx.arc(x + 20, y + 17, 12, 0, 7); ctx.fill(); ctx.fillStyle = '#000'; ctx.font = 'bold 10px monospace'; ctx.textAlign = 'center'; ctx.fillText(nm[0], x + 20, y + 21); }
      ctx.fillStyle = '#9ab'; ctx.font = '9px monospace'; ctx.textAlign = 'center';
      ctx.fillText(`[${i + 1}]`, x + 20, y + 30);
    }
    ctx.fillStyle = '#9ab'; ctx.font = '11px monospace'; ctx.textAlign = 'right';
    ctx.fillText('SPACE/X fire · 1-3 slot · arrows drive', vw - 16, vh - 12);
    // countdown
    if (s.countdown > 0) {
      ctx.fillStyle = '#fff'; ctx.font = 'bold 54px monospace'; ctx.textAlign = 'center';
      ctx.fillText(s.countdown > 0.5 ? Math.ceil(s.countdown - 0.5) : 'GO!', vw / 2, vh / 2 - 40);
    }
    if (s.msgT > 0) { ctx.fillStyle = '#ffd977'; ctx.font = 'bold 15px monospace'; ctx.textAlign = 'center'; ctx.fillText(s.msg, vw / 2, 100); }
    // minimap-ish: tiny track overview bottom-left
    minimap(ctx, s);
  }

  function minimap(ctx, s) {
    const tr = s.track, mw = 150, mh = 100;
    let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9;
    for (const p of tr.pts) { minx = Math.min(minx, p.x); maxx = Math.max(maxx, p.x); miny = Math.min(miny, p.y); maxy = Math.max(maxy, p.y); }
    const sc = Math.min(mw / (maxx - minx), mh / (maxy - miny));
    const ox = 12, oy = 96;
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(ox - 4, oy - 4, mw + 8, mh + 8);
    ctx.strokeStyle = '#5a6a80'; ctx.lineWidth = 4; ctx.beginPath();
    tr.pts.forEach((p, i) => {
      const x = ox + (p.x - minx) * sc, y = oy + (p.y - miny) * sc;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.closePath(); ctx.stroke();
    for (const c of s.cars) {
      if (c.wrecked) continue;
      const x = ox + (c.x - minx) * sc, y = oy + (c.y - miny) * sc;
      ctx.fillStyle = c.isPlayer ? '#fff' : c.def.color;
      ctx.fillRect(x - 2, y - 2, 4, 4);
    }
  }

  function overlays(ctx, s, vw, vh) {
    ctx.textAlign = 'center';
    if (s.phase === 'title') {
      ctx.fillStyle = 'rgba(0,0,0,0.85)'; ctx.fillRect(0, 0, vw, vh);
      ctx.fillStyle = '#ffd977'; ctx.font = 'bold 40px monospace';
      ctx.fillText('POCKET POWERUP RACER', vw / 2, vh / 2 - 80);
      ctx.fillStyle = '#9fc'; ctx.font = '16px monospace';
      ctx.fillText('Race hard. Hit harder.', vw / 2, vh / 2 - 50);
      ctx.fillText('arrows/drive · collect powerups · wreck the field · win fans', vw / 2, vh / 2 - 10);
      ctx.fillText('ENTER — event select', vw / 2, vh / 2 + 40);
    } else if (s.phase === 'events') {
      menu(ctx, s, vw, vh, 'SELECT EVENT', DATA.events.map(e => `${e.name} — ${e.track} [${e.diff}]`));
    } else if (s.phase === 'cars') {
      menu(ctx, s, vw, vh, 'SELECT CAR', DATA.cars.map((c, i) => `${c.name} (${DATA.classes[c.cls].name})`));
    } else if (s.phase === 'results') {
      const r = s.results;
      ctx.fillStyle = 'rgba(0,0,0,0.8)'; ctx.fillRect(0, 0, vw, vh);
      ctx.fillStyle = '#ffd977'; ctx.font = 'bold 34px monospace';
      ctx.fillText('EVENT COMPLETE', vw / 2, vh / 2 - 70);
      ctx.fillStyle = '#fff'; ctx.font = '18px monospace';
      ctx.fillText(`Position: P${r.pos} / ${r.total}`, vw / 2, vh / 2 - 20);
      ctx.fillText(`Fans earned: +${r.fans}`, vw / 2, vh / 2 + 15);
      ctx.fillText(`Time: ${r.time.toFixed(1)}s   Goal: ${r.goalText}${r.goalMet ? ' ✓' : ''}`, vw / 2, vh / 2 + 50);
      ctx.fillStyle = '#9fc'; ctx.font = '15px monospace';
      ctx.fillText('ENTER — next event · ESC — menu', vw / 2, vh / 2 + 100);
    }
  }

  function menu(ctx, s, vw, vh, title, items) {
    ctx.fillStyle = 'rgba(0,0,0,0.88)'; ctx.fillRect(0, 0, vw, vh);
    ctx.fillStyle = '#ffd977'; ctx.font = 'bold 28px monospace'; ctx.fillText(title, vw / 2, 110);
    const sel = s.sel || 0;
    items.forEach((it, i) => {
      const y = 180 + i * 44;
      ctx.fillStyle = i === sel ? '#ffd977' : '#9fc';
      ctx.font = i === sel ? 'bold 19px monospace' : '17px monospace';
      ctx.fillText((i === sel ? '▶ ' : '  ') + it, vw / 2, y);
    });
    ctx.fillStyle = '#789'; ctx.font = '14px monospace';
    ctx.fillText('↑↓ select · ENTER confirm · ESC back', vw / 2, vh - 50);
  }
  return { draw };
})();
if (typeof module !== 'undefined') module.exports = RENDER;
