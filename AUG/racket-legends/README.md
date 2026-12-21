# Racket Legends

A colorful 3D arcade tennis game that runs in the browser (Three.js, no build step).

## Run it

ES modules need to be served over HTTP:

```sh
cd racket-legends
python3 -m http.server 8000
# open http://localhost:8000
```

Three.js r160 is vendored in `vendor/`, so the game works offline (only the web fonts load from Google Fonts).

## Features

- **Main menu** with animated 3D stadium, showcase of your equipped avatar and racket, coin balance and profile chip.
- **Modes:** 1v1, 2v2, 3v3, 4v4, 5v5 against AI bots. Court width scales with team size, and teams use formations: one teammate chases each ball (with a backup covering) while the rest hold their zones.
- **Real tennis scoring:** 0/15/30/40, deuce and advantage, games, tiebreaks, and sets. Serve alternates between teams and rotates through each team's members. Deuce/ad court serving, faults, double faults, lets and second serves are all implemented. The scoreboard shows the server and game/set/match/break points.
- **Ball physics:** gravity, topspin dip and kick, floating slice, lateral curve, net and net-cord collisions, in/out line calls and player body hits.
- **8 rackets** with power/control/spin/speed stats and a unique power move each: Ace Drive, Lightning Strike, Deep Freeze, Viper Curve, Fireball, Meteor Strike, Midas Touch and Dragon Roar.
- **8 avatar skins** with procedural 3D accessories.
- **Progression:** coins earned per match (scaled by difficulty), shops, persistent stats in `localStorage`.
- **Settings:** sound/SFX/music volume, graphics quality, shadows, camera view (broadcast/close/dynamic), camera shake, gameplay aids, auto-swing.
- **Controls:** keyboard, gamepad, and touch (virtual joystick + buttons).

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move / aim | WASD or arrows | Left joystick |
| Hit | Left click | HIT |
| Serve (toss, then strike) | Right click | SERVE |
| Jump (smash high balls) | Space | JUMP |
| Arm power move | E / Shift | POWER |
| Pause | Esc / P | ❚❚ |

Online multiplayer is not included; every match is against AI bots.

## Tests

```sh
node racket-legends/tests/scoring.test.mjs
```

Debug URL parameters: `?mode=3` starts a 3v3 match immediately, `&autoplay` lets the AI control your player, and `&speed=4` speeds up time.
