# CLASSIFIED

A 2D side-view cartoon social-deduction action game: 10 operatives (you + 9 AI bots) in a military facility. One Murderer, one Sheriff, one or two Doctors, and the rest Innocents.

## Running

No build step and no dependencies. It's plain HTML5 Canvas + JavaScript, and all audio is synthesized at runtime.

```bash
cd classified
python3 -m http.server 8000
# then open http://localhost:8000
```

Opening `index.html` directly from disk also works. A local server is still recommended because some browsers restrict `localStorage` on `file://` pages. Fonts load from Google Fonts. Without internet access the game falls back to system fonts and still works.

## Controls

| Key | Action |
|---|---|
| `W A S D` / arrows | Move. `W`/`S` climb ladders between floors |
| Left mouse / `Space` | Attack (Murderer, Sheriff, Doctor). Aim with the mouse |
| `1` / `2` / `3` | Murderer: disguise (weapon hidden) / draw gun / draw knife. Drawing a weapon drops the disguise; press 1 to hide it again |
| `R` | Murderer: reload the gun (it also reloads automatically when empty) |
| `E` / `Q` | Murderer: quick stab / quick shot. The weapon flashes for an instant and your disguise stays on, even after a kill |
| `4`, then `F` | Murderer with the Bomb Pack: strap on the backpack, then plant a bomb |
| `H` | Doctor: open the medkit (revive menu) |
| `E` `E` (double-tap; Murderer uses `M` `M`) | Call an emergency meeting (2 per player per round, more can be bought in the Shop) |
| `M` | With Reveal Murderer (shop): show/hide the Murderer's name and colour. For the Murderer, `M` `M` stays the meeting key |
| `V` | With Reveal All Roles (shop): show/hide everyone's role, name and colour |
| `Esc` / `P` / pause button | Pause |

On touchscreens a joystick and on-screen buttons appear. **Settings → Touch Controls** chooses Auto (default: shown when a touchscreen is detected), On, or Off.

## Rules summary

- **Murderer:** wins when everyone else is eliminated. While disguised, their weapon is hidden. The disguise ends after every kill. The gun has a 6-round magazine, 1.6s between shots and a 1.8s reload. The knife has a 1.1s cooldown that applies even when it misses. The Murderer can never be revived.
- **Sheriff:** has a blue revolver with unlimited ammo and 0.7s between shots. Shooting an Innocent or a Doctor eliminates both that player and the Sheriff.
- **Innocent:** no tasks. Standing perfectly still for more than 5 seconds eliminates you. This timer is frozen while the game is paused.
- **Doctor:** each Doctor has 2 heals per round. Rounds have 2 Doctors 20% of the time, otherwise 1. A heal is used only when a revival succeeds. Doctors also carry a white medic blaster: unlimited ammo but 5 seconds between shots. Like the Sheriff, a Doctor who shoots anyone but the Murderer is eliminated too.
- **Meetings:** 20-second vote. The player with the most votes is eliminated and their role is revealed. A tie, or no votes at all, eliminates nobody.
- **Match clock:** each round lasts 5 minutes. The clock stops while paused and during meetings. When time runs out with at least one non-Murderer alive, the surviving team wins.
- **Rewards:** paid once per completed round according to the difficulty/role table. A Murderer or Sheriff who loses gets nothing from the table, because it only lists a payout for their wins. Abandoning a match earns nothing.
- **Kill bonuses** are paid on top of the table, win or lose: the Murderer earns $1 per kill, and a Doctor who shoots the Murderer earns $7.
- **Christmas event:** until the same date, the facility is decorated: red and green rooms, garlands with twinkling bulbs, wreaths, candy canes, snow on the roof and ground, and light snowfall outside. It switches back to normal automatically.
- **Limited skins:** the Christmas skins (Santa Combo, Snowvolver, Snowman Blaster) are sold until 1 January 2027 at 6:00 AM (the player's local time). Expired and retired offers, including the Halloween skins, stay usable by anyone who bought them but are hidden from everyone else.
- **Bomb Pack** ($390, Shop → Special Abilities): 3 bombs per round, 3-second fuse, blast blocked by walls and closed doors. The bomber is immune to their own bombs, and bomb kills don't end the disguise. Bots that see a bomb being planted know who did it.

## Code layout

| File | Responsibility |
|---|---|
| `js/data.js` | Catalog, prices, redeemable codes, reward table, balance constants, bot tuning per difficulty |
| `js/save.js` | localStorage persistence with validation, purchases, offer timers, award-once guard |
| `js/audio.js` | WebAudio synth: separate music/SFX buses, procedural music tracks, SFX |
| `js/map.js` | Facility geometry, collision, line of sight, auto-doors, ladders, map art and lighting |
| `js/entities.js` | Character state and role loadouts |
| `js/ai.js` | Bot brains: perception, memory, suspicion, role behaviour, meeting statements and votes |
| `js/game.js` | Round logic: movement, combat, elimination/revival, stillness, meetings, win checks |
| `js/render.js` | Characters, weapon skins, effects, scene and menu rendering |
| `js/ui.js` | Menus, shop, settings, HUD, medkit, meeting, spectator, victory/results |
| `js/main.js` | Screen flow, main loop, input, camera, spectator grid, fast-forward |

`window.CLASSIFIED` exposes the app object, which is handy for debugging from the console.

## Notes and limitations

- Bots only know what they perceive. They have a forward field of view, are blocked by walls and closed doors, hear gunshots, and listen to what is said in meetings. They make mistakes, most often on Easy.
- Bots never use weapon skins. Only the human player's equipped skins and avatar are applied.
- Limited-time offers count down using wall-clock time saved in localStorage. The countdown never resets or runs backward, but clearing browser data starts a fresh save, including fresh offers.
- Bots may call at most one of the two meetings per round, so at least one is always left for you.
- Graphics quality changes resolution, lighting, glow, particles, vignette, screen shake and map texture detail.
