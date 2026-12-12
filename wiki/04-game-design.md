# Game Design

## design

Pocket Powerup Racer is a cartoonish top-down combat racer: grid start,
laps around a closed circuit, pickups grant one of eight
weapons, health bars absorb hits, wrecked cars spin out,
positions are scored live, and fans gate progression.

## systems

- **Car physics**: acceleration/brake/reverse, speed-scaled
  steering, off-road drag, nitro multiplier, shock slow
  field, spin-out state.
- **Pickups**: ten pads per lap cycling through the eight
  power-up types; two-slot inventory; six-second respawn.
- **Power-ups**: Nitro (over-boost + invulnerable), Barge
  (close-range knockback), Shunt (homing projectile), Shock
  (slow dome ahead of leader), Mine (armed explosive), Bolt
  (three-shot line), Repair (+health), Shield (two absorbed
  hits, ten seconds, double mass).
- **Combat**: collision damage and spins, projectiles, mine
  AoE, domes, wrecks.
- **AI**: lookahead steering ~14 samples ahead, curve-based
  speed targets, skill factor 0.75-1.0, probabilistic
  power-up use.
- **Race flow**: 3.5 s countdown, per-event laps, live
  ranking, results with position/time/fans when the player
  finishes (300 s safety timeout).
- **Presentation**: follow camera, HUD (position, lap, time,
  health, inventory, fans), award toasts.
