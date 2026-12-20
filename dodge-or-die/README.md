# DODGE OR DIE

**One hit. One death. How long can you survive?**

A 3D cartoon single-player survival game. You stand in an indoor arena facing a
giant mechanical wall packed with ball launchers. Balls fire from random ports
straight at you — dodge left and right, jump over the low ones, and survive as
long as you can. A single touch ends the run.

Every ball flies dead straight out of its port. The wall has 13 lanes and three
rows: **low** balls skim the floor (jump them), **body** balls must be
sidestepped, and **high** balls fly over you, unless you jump into them.

## Play

Open `index.html` in any modern desktop browser (Chrome, Edge, Firefox, Safari).
No build step, no server and no internet connection needed — Three.js is vendored
in `vendor/`. It also works when served from GitHub Pages or any static host.

| Key | Action |
|---|---|
| `A` | Move left |
| `D` | Move right |
| `W` | Jump (hold to keep jumping) |
| `ESC` | Pause / unpause |

Arrow keys and Space also work, and touch devices get on-screen buttons.

## Rules & scoring

- A 3‑2‑1‑GO countdown starts each run; the survival timer starts on **GO**.
- **Points = survival time in seconds × 1,000 × difficulty multiplier**, i.e.
  every millisecond survived is worth `1 × multiplier` points. Time is never
  rounded to whole seconds.
- The run ends on the exact sub-frame step where a ball touches you.

| Difficulty | Multiplier | Feel |
|---|---:|---|
| Easy | ×1 | Slow single shots, long warnings |
| Medium | ×3 | Faster shots, doubles, low sweeps |
| Hard | ×5 | Predictive aim, gap walls, cross-fire |
| Impossible | ×10 | Everything, fast, all the time |

Pressure ramps smoothly with time (`1 − e^(−t/τ)`): balls get faster, more can be
in the air at once, and the pattern mix shifts toward walls, sweeps and
cross-fire. Every launch is telegraphed by the port glowing before it fires, and
the big wall/sweep patterns only start when nothing else will arrive at the same
moment, so there is always a way out.

## Avatar shop

Spend points on avatars. They are cosmetic, except **God**, which grants a
**double jump** (press W again in mid-air). Preview any avatar in 3D
before buying; equip owned ones from **My Avatars** (also reachable via
*Change Avatar* on the difficulty screen). Avatars can only be changed between runs.

Default (free) · Red, Blue, Yellow, Green, Pink (80,000) · Neon Red, Neon Blue
(200,000) · Chef (280,000) · Astronaut (400,000) · Ninja (500,000) · King (640,000)
· God (1,000,000)

**Codes:** use *Redeem Code* in the Shop or in Settings. Code `AUSTIN` gives
6,000,000 points (once per save). Codes live in `DOD.CODES` in `js/config.js`.

## Saving

Points, owned avatars, equipped avatar, personal bests per difficulty, graphics
and audio settings are saved automatically to the browser's `localStorage` and
persist between sessions.

## Code layout

```
index.html        UI markup + script includes
style.css         menu / HUD styling
vendor/three.min.js   Three.js r149 (MIT)
js/config.js      difficulties, avatars, graphics presets, scoring helpers
js/storage.js     save data (validated, versioned)
js/audio.js       synthesized SFX + adaptive music (Web Audio)
js/textures.js    procedural canvas textures, rounded-box geometry
js/avatars.js     blocky cartoon avatar builder + animation
js/arena.js       room, shooting wall, launch ports, lights
js/balls.js       pooled balls, sub-stepped collision, particles
js/player.js      movement, jump, hitbox, break-apart death
js/spawner.js     difficulty ramp + launch patterns
js/game.js        renderer, state machine, main loop, camera
js/preview.js     3D shop preview + thumbnails
js/ui.js          menus, shop, locker, settings, HUD, results
js/main.js        bootstrap
```
