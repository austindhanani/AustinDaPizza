# DASHCORE

An endless auto-running geometric platformer for desktop and mobile browsers. It's plain HTML5 Canvas and JavaScript, with no build step and no dependencies.

## Play

Open `dashcore/index.html` in a browser. You can also serve the folder with any static server, for example `python3 -m http.server` run inside `dashcore/`, and then open `http://localhost:8000`.

| Action | Desktop | Mobile |
| --- | --- | --- |
| Jump | Space, ↑, W or left click | Tap the screen |
| Pause | Pause button, Esc or P | Pause button |
| Restart (game over) | RESTART button or Space | RESTART button |

## Features

- **Endless mode.** The run ends on the first hit. Speed goes up and new obstacle patterns appear as distance increases. Your best distance and best survival time are saved.
- **Practice mode.** You can't die: the cube passes through obstacles. Records and unlocks are not affected.
- **Six zones.** NEON DRIFT, MAGENTA RUSH, EMERALD PULSE, SOLAR FLARE, DEEP CYBER and VOID CROWN start at 0, 400, 900, 1600, 2500 and 3500 m. After VOID CROWN the zones repeat every 1000 m. The colours blend smoothly from one zone to the next.
- **Music.** Each zone has its own original track, synthesized live with WebAudio, plus one for the menu. Tracks loop seamlessly and switch on a bar boundary. There are no sound effects.
- **10 skins.** They unlock at 0, 100, 250, 500, 750, 1000, 1500, 2000, 3000 and 5000 m. Six of them spin while airborne and four stay upright.
- **Graphics settings.** Low, Medium and High change the render resolution, glow, particles, parallax background, beat-reactive effects and screen shake.
- **Autosave.** Best distance, best time, attempts, unlocked and selected skins, graphics level and music volume/mute are all stored in `localStorage`.

## Fair level generation

Every obstacle chunk is checked before it is placed. An exhaustive search tries every possible jump timing at the physics tick rate, starting from the earliest point where the player can be back on the floor after the previous chunk. Any candidate that can't be cleared is replaced with a simpler one. The check uses slightly enlarged hitboxes, so every chunk that gets placed can be cleared with some room to spare.

## Code layout

```
dashcore/
  index.html        screens and HUD
  css/style.css     UI styling, transitions, responsive layout
  js/logic.js       physics, collision, pattern generator and validator (no DOM, also runs in Node)
  js/render.js      canvas renderer, zones and graphics quality tiers
  js/skins.js       the 10 cube skins
  js/music.js       WebAudio sequencer and tracks
  js/save.js        localStorage persistence
  js/main.js        state machine, input, game loop, menus
  tests/validate.test.js
```

## Tests

```
node dashcore/tests/validate.test.js
```

This checks three things:

- Every obstacle pattern can be cleared at every speed it can appear at.
- Complete 6000 m generated runs can be solved end to end.
- Basic physics works: spikes and block sides kill, you can land on blocks, and you drop back to the floor when you walk off a block.
