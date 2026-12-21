# 20 KILL

A fast first-person arena shooter: you against 19 AI bots in **CHAOS ARENA**. Every elimination moves you to the next weapon in a fixed 20-weapon rotation, and the first combatant to 20 eliminations wins. A match lasts 3 minutes at most.

Built with plain ES modules and [three.js](https://threejs.org/) r169, which is vendored in `lib/`. There's no build step, and every sound is generated in the browser.

## Run it

ES modules have to be served over HTTP. Opening `index.html` straight from disk won't work. From this folder, run:

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

Any static host works, including the AUG platform: upload the whole `20-kill/` folder.

## Ranked

Pick **Ranked** on the Play screen. Ranked matches play exactly like Normal ones, with two differences: your eliminations add to your **ranked kills**, and every completed ranked match pays **+10 coins**. Ranks only go up, one at a time:

| Rank | Ranked kills | Rank | Ranked kills |
|---|---|---|---|
| Unranked | 0 | Ruby | 350 |
| Bronze | 20 | Emerald | 500 |
| Silver | 50 | Ice | 700 |
| Gold | 75 | Lava | 900 |
| Diamond | 150 | Champion | 1,050 |
| Amethyst | 200 | Legend | 1,600 |

The rank badges and names are cut from `images/ranks-chart.webp` and saved in `images/ranks/`.

## Controls

| Computer | Mobile |
|---|---|
| WASD to move, mouse to look | Left-side joystick to move, drag on the right side to look |
| Left click to fire (hold to keep firing; hold and release for the Bow) | FIRE button (drag on it to aim while firing) |
| Right click to aim down sights or scope | AIM toggle |
| R reload · Space jump · Shift sprint · C crouch | R · JUMP · C buttons, RUN toggle |
| Esc for the pause menu | ❚❚ button |

## Code map

| File | Purpose |
|---|---|
| `js/data.js` | Weapons (exact order and base damage), health tiers and prices, difficulties, cosmetics, upgrade rules |
| `js/save.js` | Persistent save (localStorage, with an in-memory fallback). All coin changes go through `earn()` and `spend()` |
| `js/game.js` | Match engine: physics, weapons, projectiles, damage, eliminations, respawns, timer, win and tie logic, rewards |
| `js/bot.js` | Bot AI: targeting, A* navigation, aiming with difficulty-scaled error, strafing, cover, dodging |
| `js/arena.js` | CHAOS ARENA layout, collision, raycasting, the nav grid and spawn points |
| `js/combatant.js` | Shared state and the animated third-person model for the player and the bots |
| `js/models.js` | Procedural avatar (25) and weapon (20) models, plus weapon skins |
| `js/viewmodel.js` | First-person weapon animations: bob, recoil, equip, reload, swing, bow draw |
| `js/effects.js` | Pooled particles, tracers, explosions and elimination effects |
| `js/rankfx.js` | Rank badges and the promotion animation |
| `js/hud.js` | Live leaderboard, timer, health, weapon panel, crosshair, damage numbers, name tags |
| `js/ui.js` | Every menu: main, pre-match, shop (with the Health tab), clans, gun upgrades, settings, stats, how to play, leaderboard, wraps, codes, ranks, pause, results |
| `js/clans.js` | The seven clans (requirements, leader, weekly pay) and their logos |
| `js/event.js` | Christmas event window (ends 6:00 AM, 1 Jan 2027, local time): festive map and the Christmas Merch tab; merch you own moves to the Backpack tab afterwards |
| `js/controls.js` | Keyboard, mouse and pointer lock, and touch controls |
| `js/audio.js` | Synthesized sound effects and music |
| `js/main.js` | Boot, renderer, lighting, graphics levels, app flow |

## Integrating with AUG

- **Storage:** `js/save.js` is the only place that reads or writes progress. To use AUG's persistent or server-side storage, swap `storageGet` and `storageSet`, or validate `spend()` and `earn()` on the server.
- **Rewards:** coins are credited when the human gets an elimination (+5) and once at match end for a victory (the difficulty bonus). The `rewardsGranted` and `statsRecorded` guards in `game.js` prevent paying out twice.
- **Debug hook:** `window.__20kill` exposes the game, save and UI for testing. You can remove it in `main.js`.
