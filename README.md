# Pocket Powerup Racer Final

![Concept art: A race frozen mid-corner: the leading car stands sealed in blue ice on a silent snowbound circuit.](docs/concept-art.svg)

Top-down combat racer with eight power-ups. Final set: 21 events, 17 circuits and 12 cars.

> Inspired by an older game. It is not affiliated with or endorsed by that game's creators or rights holders.

**Play it:** https://pocket-powerup-racer-final.vercel.app

![pocket-powerup-racer-final Architecture](docs/architecture.svg)

<details>
<summary>Technical Architecture &amp; Audit Flowchart (Mermaid)</summary>

```mermaid
flowchart TB
    subgraph Entry["1. Entry & Interface (JavaScript/HTML)"]
        UI["render.js, sim.js"]
    end
    subgraph Core["2. Audited Code Modules"]
        Logic["tint, trace, gap, building"]
    end
    subgraph Data["3. State, Assets & Integrations"]
        Store["Local Runtime"]
        Audit["[AUDIT] No CI/CD workflow (.github/workflows)"]
    end
    UI -->|"Invokes / Events"| Logic
    Logic -->|"Reads / Writes"| Store
    Logic -.->|"Audit Finding"| Audit
```

</details>

## Features

- **Car classes and health** — vehicles span Class C through
  Supercar with increasing top speed, health, and mass.
- **AI field** — opponents steer toward a lookahead point on
  the racing line, brake for sharp curves, collect pickups,
  and fire weapons probabilistically scaled by skill.
- **Combat systems** — car-versus-car collision damage and
  spins, homing and straight projectiles, mines with arming
  delay, shock domes, shield hit-points, wrecks, and nitro
  invulnerability windows.
- **Event selection** — 21 events across 17 circuits,
  spanning Beginner, Challenge, Easy, Hard, Medium, Very Easy, Very Hard difficulties and including challenge-type
  goals where the milestone documents them.
- **Headless-testable sim** — `tests/smoke.js` runs 20 checks
  under Node covering data completeness, track construction,
  the full race lifecycle, every power-up, collisions, AI
  driving, and an 18,000-frame stability run.
- **Zero dependencies** — plain HTML5 canvas and vanilla JS.

## How to play / controls

Open `game/index.html` directly in any modern browser — no
server required.

| Action | Keys |
|---|---|
| Accelerate | Arrow Up or W |
| Brake / reverse | Arrow Down or S |
| Steer | Arrow Left/Right or A/D |
| Fire held power-up | Space, X, or J |
| Confirm / advance | Enter |
| Back | Escape |

From the title screen, press Enter, choose a race event with
the arrow keys, pick a car, then race. Drive over a glowing
pickup pad to collect a power-up (you can hold two), then
press the fire key to use the most recently collected one.
Finish the required laps before the field; your finishing
position and fan earnings appear on the results screen.

## Getting started

1. Clone or download this repository.
2. Open `game/index.html` in a browser, or run
   `python3 -m http.server` inside `game/` and visit
   `http://localhost:8000`.
3. Press Enter and play.

To verify the simulation without a browser:

```
node game/tests/smoke.js
```

To lint all JavaScript:

```
for f in game/js/*.js game/tests/*.js; do node --check "$f"; done
```

## Game content

Every race places power-up pads around the lap and fields AI opponents. The exact event list, track names, and goals are encoded in `game/js/data.js` and described in `wiki/03-content-catalog.md`.

## Project structure

```
game/            Playable browser game (static site)
  index.html     Entry point
  css/style.css  Page styling
  js/data.js     Power-ups, classes, cars, events, tracks, physics
  js/sim.js      Track builder, race sim, AI, combat, results
  js/render.js   Camera, track, cars, effects, HUD, screens
  js/game.js     Input shell and animation loop
  tests/smoke.js Headless Node smoke test (20 checks)
wiki/            Documentation wiki (open wiki/index.html)
  01-overview.md … 06-faq.md
docs/            Build plan, playtest notes, known issues
TITLE.txt        Canonical game title
DESCRIPTION.txt  One-line repo description
TOPICS.txt       GitHub topics
LICENSE          MIT license
TODO.md          Future work
BUILD_COMMANDS.txt  Lint/smoke commands used by the build gate
```

## Roadmap / known issues

See `docs/KNOWN_ISSUES.md` and `TODO.md`. Highlights: freeze-era gaps: audio, multiplayer, garage, upgrades, badges, and the full 60/80 event tables. See `wiki/06-faq.md` for the milestone's own known-issue list.

## Credits

- Code, art and text in this repository: the project author, with AI assistance.

## License

MIT, see [LICENSE](LICENSE). It covers this project's own code, art and text.
