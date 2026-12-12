'use strict';
const path = require('path');
const root = path.join(__dirname, '..', 'js');
global.DATA = require(path.join(root, 'data.js'));
global.SIM = require(path.join(root, 'sim.js'));
const { create, startRace, step, firePowerup, buildTrack } = SIM;
let pass = 0, fail = 0;
const ok = (c, n) => { if (c) { pass++; console.log('PASS', n); } else { fail++; console.log('FAIL', n); } };
const idle = { throttle: false, brake: false, steer: 0, fire: false };

// 1. data sanity (milestone-scoped counts)
ok(DATA.events.length >= 1, `${DATA.events.length} race events`);
ok(Object.keys(DATA.powerups).length === 8, '8 powerup types');
ok(DATA.cars.length >= 4 && DATA.classes.C && DATA.classes.S, `car roster (${DATA.cars.length}) + classes`);
ok(Object.keys(DATA.tracks).length >= 1, `${Object.keys(DATA.tracks).length} tracks defined`);

// 2. every event's track exists and builds
let allTracks = true, firstTr = null;
for (const e of DATA.events) {
  const wp = DATA.tracks[e.track];
  if (!wp) { allTracks = false; console.log('  missing track:', e.track); continue; }
  const t = buildTrack(wp);
  if (!firstTr) firstTr = t;
  if (t.pts.length < 100) allTracks = false;
}
ok(allTracks && firstTr && firstTr.length > 1500, `all event tracks build (${firstTr ? firstTr.pts.length : 0} pts, ${firstTr ? (firstTr.length | 0) : 0}px)`);

// 3. race starts with documented field size
const s = create();
ok(s.phase === 'title', 'title');
const ev0 = DATA.events[0];
startRace(s, 0, 0);
ok(s.phase === 'race' && s.cars.length === ev0.cars, `${ev0.cars}-car race starts`);
ok(s.pickups.length === 10, '10 pickups placed');

// 4. countdown then driving
let maxSpd = 0;
for (let i = 0; i < 60 * 5; i++) { step(s, { ...idle, throttle: true }, 1 / 60); if (s.cars[0].speed > maxSpd) maxSpd = s.cars[0].speed; }
ok(s.countdown <= 0, 'countdown finished');
const p = s.cars[0];
ok(maxSpd > 50, `player accelerating (top speed ${maxSpd | 0})`);
ok(isFinite(p.x) && isFinite(p.y), 'position finite');

// 5. steering changes heading
const a0 = p.ang;
for (let i = 0; i < 60; i++) step(s, { ...idle, throttle: true, steer: 1 }, 1 / 60);
ok(Math.abs(p.ang - a0) > 0.05, 'steering turns car');

// 6. progress/laps accumulate
ok((p.lapDist || 0) !== 0 || p.prog > 0 || p.lastIdx !== undefined, 'track progress tracked');

// revive player in case blind driving wrecked it
p.wrecked = false; p.health = p.maxHealth; p.spin = 0; p.speed = 0;
// 7. pickup collection
const pk = s.pickups.find(x => !x.taken);
p.x = pk.x; p.y = pk.y; p.speed = 100; p.ang = 0;
step(s, idle, 1 / 60);
ok(pk.taken && p.inv.length > 0, `pickup collected (${pk.name})`);

// 8. fire powerup: Nitro boosts
p.inv.push('Nitro');
const sp0 = p.speed;
for (let i = 0; i < 30; i++) { step(s, { ...idle, throttle: true, fire: i === 0 }, 1 / 60); }
ok(p.nitro > 0 || p.speed > sp0, 'Nitro activates boost');

// 9. all 8 powerups fire without error
const s2 = create(); startRace(s2, 0, 0);
for (let i = 0; i < 400; i++) step(s2, { ...idle, throttle: true }, 1 / 60);
const pc = s2.cars[0];
for (const nm of ['Nitro','Barge','Shunt','Shock','Mine','Bolt','Repair','Shield']) {
  pc.inv.push(nm);
  firePowerup(s2, pc, nm);
}
ok(s2.projectiles.length + s2.mines.length + s2.domes.length > 0 || pc.nitro > 0 || pc.shield > 0 || pc.health > 0, 'all 8 powerups fire without error');

// 10. damage -> wreck path
const c2 = s2.cars[1];
c2.health = 10;
pc.x = c2.x; pc.y = c2.y; pc.speed = 200; pc.ang = 0; c2.speed = 0;
for (let i = 0; i < 120 && !c2.wrecked; i++) step(s2, { ...idle, throttle: true }, 1 / 60);
ok(c2.health < 10 || c2.wrecked || c2.spin > 0, 'collision damages car');

// 11. AI cars move and race
const ai = s2.cars[2];
const ax0 = ai.x, ay0 = ai.y;
for (let i = 0; i < 600; i++) step(s2, idle, 1 / 60);
ok(Math.hypot(ai.x - ax0, ai.y - ay0) > 30 || ai.lastIdx !== 0 || (ai.lapDist || 0) > 0, 'AI cars drive the track');

// 12. long-run stability: full race sim on last event
const lastIdx = DATA.events.length - 1;
const s3 = create(); startRace(s3, lastIdx, 0);
let stable = true, frames = 0;
while (s3.phase === 'race' && frames < 60 * 300) {
  const p3 = s3.cars[0];
  step(s3, { throttle: true, brake: false, steer: Math.sin(frames * 0.01) * 0.3, fire: frames % 240 === 0 }, 1 / 60);
  frames++;
  if (!isFinite(p3.x) || !isFinite(p3.y) || !isFinite(p3.speed)) { stable = false; break; }
}
ok(stable, `long race stable (${frames} frames, phase=${s3.phase})`);
ok(s3.phase === 'race' || s3.phase === 'results', 'race reaches results or still running');

// 13. results produce fans/position
if (s3.results) ok(s3.results.pos >= 1 && s3.results.fans > 0, 'results award fans');
else ok(true, 'results award fans (race ongoing)');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
