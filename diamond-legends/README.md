# Diamond Legends ⚾

A browser-based 3D baseball game: create a franchise, set your lineup, and play a full season of live 3D games against eight rival clubs, with trade days, standings, and a championship game.

Built with [three.js](https://threejs.org/) (vendored in `vendor/`). It has no build step and no server code.

## Running it

The game uses ES modules, so it has to be served over HTTP. Opening `index.html` directly from disk won't work.

```bash
cd diamond-legends
python3 -m http.server 8000
# open http://localhost:8000
```

You can also host the folder on any static host, such as GitHub Pages.

## How to play

| Action | Computer | Mobile |
| --- | --- | --- |
| Swing | `Space` | **BAT** button |
| Aim a pitch | Mouse | Tap inside or outside the zone |
| Throw the pitch | Click | **PITCH** button |
| Move the fielder | `WASD` / arrow keys | Virtual joystick |
| Sprint | `Shift` | **SPRINT** button |
| Throw to a base | `1` `2` `3` `4` (4 = home) | Base buttons |
| Pause | `Esc` | Pause button |

- **Batting:** a timing bar runs along the bottom of the screen: red, red-orange, orange, yellow, lime, green, then back out to red. Swing when the ball marker reaches **green**. Better hitters get wider green and lime zones.
- **Pitching:** fastballs only. Pitches near the middle of the zone get hit hard. Pitches on the corners and just off the plate work better. Pitches far outside are usually taken for balls. Your aim scatters a little based on your pitcher's rating.
- **Fielding:** control switches to the fielder nearest the ball. Fly balls show a baseball-shaped landing marker. Get under it before the ball lands to make the catch. Once you have the ball, throw to the right base for force outs, tag outs, and double plays.

## Features

- Team creator: name, city, abbreviation, colors, logo shape and emblem, home and away uniforms (jersey, pants, cap, helmet, socks, trim, pattern), and stadium name, with a live 3D uniform preview.
- Generated rosters with all nine positions, 1–5 star ratings, and HIT, POW, SPD, FLD, ARM, and PIT attributes.
- A lineup editor for batting order, positions, and bench substitutions.
- Nine-inning games with real count, force, tag, tag-up, and scoring rules, plus extra innings and walk-offs.
- A 24-game season calendar with standings, league leaders, box scores, and a Diamond Championship game that has to be played live.
- Diamonds for every win (100 for 1–5 runs, 175 for 6+), spent in the Upgrades shop on speed, contact, power and arm.
- A 5-man rotation and bullpen, with pitching changes during games.
- A 5-round draft of prospects with potential ratings after you win the championship.
- Autosave to `localStorage` after every pitch, game, and trade. You can export and import saves as JSON from Settings.

## Save data

Progress is stored in the browser's `localStorage`. Clearing site data erases it, so use **Settings › Export Save** to keep a backup. If the browser blocks storage (for example, some private modes), the game still runs, but progress only lasts for that session. In that case, export your save before closing the tab.
