'use strict';
// 8 powerups (Nitro/Barge/Shunt/Shock/Mine/Bolt/Repair/Shield),
// health bars, wrecks, fans awards, laps, AI field.
const SIM = (() => {
  const P = () => DATA.physics;

  // ---- track: waypoint loop -> dense centerline ----
  function buildTrack(points) {
    // catmull-rom sample
    const pts = [];
    const n = points.length;
    for (let i = 0; i < n; i++) {
      const p0 = points[(i - 1 + n) % n], p1 = points[i], p2 = points[(i + 1) % n], p3 = points[(i + 2) % n];
      for (let j = 0; j < 24; j++) {
        const t = j / 24, t2 = t * t, t3 = t2 * t;
        pts.push({
          x: 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
          y: 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
        });
      }
    }
    // cumulative distance + unit tangents
    let dist = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      a.d = dist; a.tx = b.x - a.x; a.ty = b.y - a.y;
      const l = Math.hypot(a.tx, a.ty) || 1; a.tx /= l; a.ty /= l;
      dist += Math.hypot(b.x - a.x, b.y - a.y);
    }
    return { pts, length: dist, halfWidth: 70 };
  }

  function nearestOnTrack(tr, x, y) {
    let best = 0, bd = 1e18;
    // coarse scan every 4th point then refine
    for (let i = 0; i < tr.pts.length; i += 4) {
      const p = tr.pts[i], d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
    for (let i = Math.max(0, best - 6); i <= Math.min(tr.pts.length - 1, best + 6); i++) {
      const p = tr.pts[i], d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < bd) { bd = d; best = i; }
    }
    return { idx: best, dist: Math.sqrt(bd), point: tr.pts[best] };
  }

  function create() {
    return { phase: 'title', eventIdx: 0, carIdx: 0, fans: 0,
      track: null, cars: [], projectiles: [], mines: [], domes: [],
      pickups: [], time: 0, countdown: 0, results: null, msg: '', msgT: 0,
      cam: { x: 0, y: 0 }, finished: false };
  }

  function startRace(s, evIdx, carIdx) {
    const ev = DATA.events[evIdx], tr = buildTrack(DATA.tracks[ev.track]);
    s.track = tr; s.eventIdx = evIdx; s.carIdx = carIdx;
    s.cars = []; s.projectiles = []; s.mines = []; s.domes = []; s.pickups = [];
    s.time = 0; s.countdown = 3.5; s.results = null; s.finished = false;
    s.msg = ''; s.msgT = 0;

    // grid: 2 columns behind start/finish (point 0)
    const start = tr.pts[0];
    const backX = -start.ty, backY = start.tx; // behind = -tangent
    const n = ev.cars;
    for (let i = 0; i < n; i++) {
      const isPlayer = i === 0;
      const carDef = isPlayer ? DATA.cars[carIdx] : DATA.cars[(carIdx + 1 + i) % DATA.cars.length];
      const cls = DATA.classes[carDef.cls] || DATA.classes.C;
      const row = (i / 2) | 0, col = i % 2;
      const bx = start.x - start.tx * (row * 26 + 20) + backX * (col * 22 - 11);
      const by = start.y - start.ty * (row * 26 + 20) + backY * (col * 22 - 11);
      const ang = Math.atan2(start.ty, start.tx);
      s.cars.push({
        name: isPlayer ? 'YOU' : carDef.name, def: carDef, cls,
        x: bx, y: by, ang, speed: 0, steerVis: 0,
        health: cls.health * 20, maxHealth: cls.health * 20,
        nitro: 0, shield: 0, spin: 0, slow: 0, wrecked: false, finished: false,
        lap: 0, prog: 0, lastIdx: 0, rank: i + 1, aiSkill: 0.75 + Math.random() * 0.25,
        inv: [], fireCd: 0, isPlayer,
      });
    }
    // pickups: 10 spots spread along lap, alternating lanes
    for (let i = 0; i < 10; i++) {
      const idx = Math.floor((i + 0.5) * tr.pts.length / 10);
      const p = tr.pts[idx];
      const side = i % 2 ? 1 : -1;
      const nx = -p.ty * side * 30, ny = p.tx * side * 30;
      const names = Object.keys(DATA.powerups);
      s.pickups.push({ x: p.x + nx, y: p.y + ny, name: names[i % names.length], taken: false, respawn: 0 });
    }
    s.phase = 'race';
  }

  function award(s, car, pts, label) {
    if (car.isPlayer) { s.fans += pts; s.msg = `${label} +${pts}`; s.msgT = 1.5; }
  }

  function damage(s, car, amount, src) {
    if (car.wrecked) return;
    if (car.shield > 0) { car.shieldHit = (car.shieldHit || 0) + 1; if (car.shieldHit >= 2) car.shield = 0; return; }
    car.health -= amount;
    if (car.health <= 0) { car.health = 0; car.wrecked = true; car.spin = 2; }
  }

  function firePowerup(s, car, name) {
    const ph = P();
    if (name === 'Nitro') { car.nitro = ph.nitroTime; car.invulnerable = car.nitro; }
    else if (name === 'Barge') {
      for (const o of s.cars) {
        if (o === car || o.wrecked) continue;
        const d = Math.hypot(o.x - car.x, o.y - car.y);
        if (d < ph.bargeRange) { damage(s, o, 20, car); o.vx = (o.x - car.x) / (d || 1) * 160; o.vy = (o.y - car.y) / (d || 1) * 160; o.spin = 1.2; award(s, car, DATA.fans.hit, 'BARGED'); }
      }
    }
    else if (name === 'Shunt') {
      // target: car ahead on track
      let tgt = null, best = -1;
      for (const o of s.cars) {
        if (o === car || o.wrecked) continue;
        if (o.prog > car.prog && o.prog - car.prog > best) { best = o.prog - car.prog; tgt = o; }
      }
      s.projectiles.push({ kind: 'shunt', x: car.x, y: car.y, ang: car.ang,
        speed: 260, life: ph.shuntLife, target: tgt, dmg: 20, from: car });
    }
    else if (name === 'Shock') {
      // dome ahead of race leader (or self if leading)
      let lead = car;
      for (const o of s.cars) if (!o.wrecked && o.prog > lead.prog) lead = o;
      const idx = nearestOnTrack(s.track, lead.x, lead.y).idx;
      const ahead = s.track.pts[(idx + 30) % s.track.pts.length];
      s.domes.push({ x: ahead.x, y: ahead.y, r: 55, life: 2.2 });
      award(s, car, DATA.fans.shock, 'SHOCKED');
    }
    else if (name === 'Mine') {
      const bx = car.x - Math.cos(car.ang) * 18, by = car.y - Math.sin(car.ang) * 18;
      if (s.mines.filter(m => m.from === car).length < 2)
        s.mines.push({ x: bx, y: by, life: ph.mineLife, from: car, arm: 0.5 });
    }
    else if (name === 'Bolt') {
      s.projectiles.push({ kind: 'bolt', x: car.x + Math.cos(car.ang) * 16, y: car.y + Math.sin(car.ang) * 16,
        vx: Math.cos(car.ang) * 380, vy: Math.sin(car.ang) * 380, life: 1.2, dmg: 10, from: car, shots: 3 });
    }
    else if (name === 'Repair') { car.health = Math.min(car.maxHealth, car.health + 60); }
    else if (name === 'Shield') { car.shield = ph.shieldTime; car.shieldHit = 0; car.massMul = 2; }
  }

  function step(s, input, dt) {
    s.time += dt;
    if (s.msgT > 0) s.msgT -= dt;
    if (s.phase !== 'race') return;

    if (s.countdown > 0) { s.countdown -= dt; if (s.countdown <= 0) s.countdown = 0; }
    const racing = s.countdown <= 0;

    // ---- cars ----
    for (const car of s.cars) {
      if (car.wrecked) { car.spin += dt * 4; continue; }
      if (car.finished) { /* coast */ }
      const near = nearestOnTrack(s.track, car.x, car.y);
      const offroad = near.dist > s.track.halfWidth;
      const ctrl = car.isPlayer && racing ? input : aiInput(s, car, dt);

      // timers
      if (car.nitro > 0) car.nitro -= dt;
      if (car.shield > 0) { car.shield -= dt; if (car.shield <= 0) { car.shield = 0; car.massMul = 1; } }
      if (car.slow > 0) car.slow -= dt;
      if (car.spin > 0) { car.spin -= dt; car.ang += dt * 9; car.speed *= 0.96; }

      const maxSpd = P().maxSpeed * car.cls.speed * (car.nitro > 0 ? P().nitroMul : 1) * (car.slow > 0 ? 0.45 : 1) * (offroad ? P().offroadMul : 1);
      if (racing && car.spin <= 0) {
        if (ctrl.throttle) car.speed += P().accel * dt * (car.nitro > 0 ? 1.6 : 1);
        else if (ctrl.brake) car.speed -= P().brake * dt;
        else car.speed -= car.speed * 0.5 * dt;
        car.speed = Math.max(-P().reverse, Math.min(maxSpd, car.speed));
        // steering scales with speed
        const steer = ctrl.steer * P().turnRate * Math.min(1, Math.abs(car.speed) / 60) * (car.speed < 0 ? -1 : 1);
        car.ang += steer * dt * (offroad ? 0.7 : 1);
        car.steerVis = steer;
      } else if (!racing) car.speed = 0;

      car.x += Math.cos(car.ang) * car.speed * dt;
      car.y += Math.sin(car.ang) * car.speed * dt;

      // progress along track: wrapped position + lap count
      if (car.lastIdx === undefined) car.lastIdx = near.idx;
      if (near.idx !== car.lastIdx) {
        const tr = s.track, N = tr.pts.length;
        let di = (near.idx - car.lastIdx + N) % N;
        if (di > N / 2) di -= N;
        // ignore teleport-sized jumps (off-track excursions)
        if (Math.abs(di) < N / 4) {
          car.prog += di * (tr.length / N);
          car.lapDist = (car.lapDist || 0) + di * (tr.length / N);
        }
        car.lastIdx = near.idx;
      }
      car.prog = ((car.prog % s.track.length) + s.track.length) % s.track.length;
      car.lapsCompleted = Math.max(0, Math.floor((car.lapDist || 0) / s.track.length));
      if (car.lapsCompleted >= DATA.events[s.eventIdx].laps && !car.finished && car.speed >= 0) {
        car.finished = true;
      }

      // pickups
      if (racing && car.spin <= 0) {
        for (const pk of s.pickups) {
          if (pk.taken || pk.respawn > 0) continue;
          if (Math.hypot(pk.x - car.x, pk.y - car.y) < 22) {
            pk.taken = true; pk.respawn = 6;
            car.inv.push(pk.name);
            if (car.inv.length > 2) car.inv.shift();
          }
        }
        // fire
        if (car.isPlayer && input.fire && car.inv.length && car.fireCd <= 0) {
          const nm = car.inv.shift();
          firePowerup(s, car, nm); car.fireCd = 0.4;
        }
        if (car.fireCd > 0) car.fireCd -= dt;
        // AI occasionally fires
        if (!car.isPlayer && car.inv.length && Math.random() < dt * 0.25 * car.aiSkill) {
          firePowerup(s, car, car.inv.shift());
        }
      }

      // domes slow
      for (const d of s.domes) {
        if (Math.hypot(d.x - car.x, d.y - car.y) < d.r && car.shield <= 0 && car.nitro <= 0) car.slow = Math.max(car.slow, 1.2);
      }
    }

    // car-car collisions
    for (let i = 0; i < s.cars.length; i++) for (let j = i + 1; j < s.cars.length; j++) {
      const a = s.cars[i], b = s.cars[j];
      if (a.wrecked || b.wrecked) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d < 20 && d > 0.01) {
        const nx = dx / d, ny = dy / d, push = (20 - d) / 2;
        const ma = a.shield > 0 ? a.cls.mass * 2 : a.cls.mass;
        const mb = b.shield > 0 ? b.cls.mass * 2 : b.cls.mass;
        a.x -= nx * push * (mb / (ma + mb)) * 2; a.y -= ny * push * (mb / (ma + mb)) * 2;
        b.x += nx * push * (ma / (ma + mb)) * 2; b.y += ny * push * (ma / (ma + mb)) * 2;
        const rel = Math.abs(a.speed - b.speed) + Math.abs(a.ang - b.ang) * 40;
        if (rel > 60) {
          damage(s, a, 8, b); damage(s, b, 8, a);
          a.spin = Math.max(a.spin, 0.4); b.spin = Math.max(b.spin, 0.4);
          a.speed *= 0.8; b.speed *= 0.8;
          if (a.isPlayer || b.isPlayer) award(s, a.isPlayer ? a : b, DATA.fans.hit, 'RAMMED');
        }
      }
    }

    // ---- projectiles ----
    for (const pr of s.projectiles) {
      pr.life -= dt;
      if (pr.kind === 'shunt' && pr.target && !pr.target.wrecked) {
        const want = Math.atan2(pr.target.y - pr.y, pr.target.x - pr.x);
        let da = want - pr.ang; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
        pr.ang += Math.max(-3 * dt, Math.min(3 * dt, da));
      }
      pr.x += Math.cos(pr.ang) * pr.speed * dt;
      pr.y += Math.sin(pr.ang) * pr.speed * dt;
      for (const car of s.cars) {
        if (car === pr.from || car.wrecked) continue;
        if (Math.hypot(car.x - pr.x, car.y - pr.y) < 18) {
          pr.life = 0;
          if (pr.kind === 'shunt') { damage(s, car, pr.dmg, pr.from); car.spin = 1.6; car.speed *= 0.4; award(s, pr.from, DATA.fans.shunt, 'SHUNTED'); }
          else { damage(s, car, pr.dmg, pr.from); car.spin = Math.max(car.spin, 0.5); }
          break;
        }
      }
      // bolts die on track edge-ish or after life
    }
    s.projectiles = s.projectiles.filter(p => p.life > 0);

    // ---- mines ----
    for (const m of s.mines) {
      m.life -= dt; m.arm -= dt;
      if (m.arm > 0) continue;
      for (const car of s.cars) {
        if (car.wrecked) continue;
        if (Math.hypot(car.x - m.x, car.y - m.y) < 20) {
          m.life = 0;
          for (const o of s.cars) {
            if (o.wrecked) continue;
            const d = Math.hypot(o.x - m.x, o.y - m.y);
            if (d < 55) { damage(s, o, 20, m.from); o.spin = Math.max(o.spin, 0.8); o.speed *= 0.5; if (o.isPlayer || m.from.isPlayer) award(s, m.from.isPlayer ? m.from : o, DATA.fans.hit, 'MINED'); }
          }
          break;
        }
      }
    }
    s.mines = s.mines.filter(m => m.life > 0);

    // ---- domes expire ----
    for (const d of s.domes) d.life -= dt;
    s.domes = s.domes.filter(d => d.life > 0);

    // pickup respawns
    for (const pk of s.pickups) if (pk.taken && (pk.respawn -= dt) <= 0) { pk.taken = false; }

    // ranks
    const order = s.cars.filter(c => !c.wrecked).sort((a, b) => rankKey(b) - rankKey(a));
    order.forEach((c, i) => c.rank = i + 1);
    s.order = order;

    // player finished -> end when all finish or timeout
    const player = s.cars[0];
    if (player.finished && !s.finished) {
      const remaining = s.cars.filter(c => !c.wrecked && !c.finished).length;
      if (remaining === 0 || s.time > 240) endRace(s);
    }
    if (s.time > 300 && !s.finished) endRace(s);
  }

  function rankKey(c) { return (c.lapsCompleted || 0) * 1e7 + c.prog; }
  function onPlayerFinish(s, car) { /* results at endRace */ }
  function endRace(s) {
    s.finished = true;
    const player = s.cars[0];
    const pos = player.rank;
    const ev = DATA.events[s.eventIdx];
    let fans = DATA.fans.finishBase + Math.max(0, DATA.fans.winBonus - pos * 15);
    const goals = [pos <= 3, s.time < 120, player.inv.length >= 0];
    s.results = { pos, total: s.cars.length, fans, time: s.time,
      goalText: ev.goal, goalMet: pos <= 3 };
    s.fans += fans;
    s.phase = 'results';
  }

  // AI: steer toward lookahead on racing line
  function aiInput(s, car, dt) {
    const tr = s.track;
    const near = nearestOnTrack(tr, car.x, car.y);
    const look = tr.pts[(near.idx + 14) % tr.pts.length];
    const want = Math.atan2(look.y - car.y, look.x - car.x);
    let da = want - car.ang; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
    // slow for sharp turns
    const curve = Math.abs(da);
    const targetSpeed = P().maxSpeed * car.cls.speed * car.aiSkill * (curve > 0.9 ? 0.55 : curve > 0.4 ? 0.8 : 1);
    return {
      throttle: car.speed < targetSpeed,
      brake: car.speed > targetSpeed * 1.15,
      steer: Math.max(-1, Math.min(1, da * 2.2)),
      fire: false,
    };
  }

  return { create, startRace, step, buildTrack, nearestOnTrack, firePowerup, endRace };
})();
if (typeof module !== 'undefined') module.exports = SIM;
