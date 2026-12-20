# AUG Reindeer Event

A 3D Christmas collection game for desktop, phone and tablet. You explore a snowy North Pole hub, collect Snowflakes, buy the 18 reindeer, put up to 8 of them on a sleigh, unlock sleigh models and Santa avatars, do hourly quests and play four minigames.

It is a static web game: plain ES modules with Three.js vendored in `vendor/`. There is no build step and no server code.

## Run it

Serve the folder with any static web server. ES modules don't load from `file://`, so a server is needed:

```bash
cd reindeer-event
python3 -m http.server 8000
```

Then open <http://localhost:8000/>. It also works as-is on GitHub Pages or any static host.

## How it plays

Press **Play** to open the **Minigame Arcade**. Each game pays Snowflakes, which you spend in the Reindeer, Sleigh and Shop tabs. Those tabs show the collection in 3D.

| Minigame | How it works | Reward |
|---|---|---|
| Present Shooter | Houses fall from the sky; shoot presents from your sleigh to hit them before they land. 3 lives, and it gets faster | Up to 60 |
| Snowy Maze | An easy randomly generated maze; reach the present | 6–15 |
| Present Dropper | Catch falling presents in Santa's sack (gold = 3, coal = −2) for 45 s | Up to 50 |
| Reindeer Racing | Drive your equipped sleigh and reindeer team down a straight track against 3 elves on Easy, Medium or Hard. W/S to go and brake, A/D to move sideways; bump rivals aside or cut in front to block them | 1st place: 20 / 35 / 50 |
| Reaction Test | Hit Space or tap when the snowflake appears, over 5 rounds | 5–30 |
| Ping Pong | First to 5 points against an elf bot. Easy fumbles often, Medium plays like a regular player, Hard reacts instantly. The ball speeds up every hit: slowly on Easy, noticeably on Medium, fast on Hard | Win 15 / 30 / 50 |

What you collect changes the games:
- **Reindeer Racing:** you race with your equipped sleigh and reindeer team, and team speed sets your top speed.
- **Present Shooter:** your sleigh team speed makes your sleigh move and fire faster.
- **Looks:** your sleigh, avatar and trail colors appear in the games.

## Controls

| Action | Keyboard / mouse | Touch |
|---|---|---|
| Move / steer | ← → or A D (mouse in Ping Pong) | Drag, or the on-screen buttons |
| Shoot / boost / react | Space | Fire / Boost buttons, or tap |
| Maze | Arrow keys / WASD | Swipe or the arrow buttons |
| Pause | Esc or P | ❚❚ button |

## Features

- **Snowflakes:** the only currency, with no real-money purchases. You earn them from minigames and 7 daily login rewards. New players start with 25.
- **18 reindeer:** exact names, rarities and prices. Each one looks different and has its own speed, and up to 8 can be on your sleigh team.
- **Shop:** 6 sleigh models, 8 Santa avatars and 4 sleigh trails. Any purchase of 300 Snowflakes or more asks for confirmation.
- **Codes:** found in Shop → Codes.
  - `AUSTIN` gives 1,500,000,000 Snowflakes, once per player.
  - `0308` pays the top reward of every minigame (once per hour) plus today's daily reward.
- **Daily login rewards:** 25, 35, 45, 60, 75, 90 and 150 Snowflakes, one claim per day. There's no streak: after each claim you have a set number of days to claim the next one (5 days for Day 2, 4 days for Days 3–5, 5 days for Days 6 and 7). Missing a window starts you back at Day 1.
- **Christmas Day grand prize:** log in any time on December 25th (local time) to claim 5,000 Snowflakes, once per player each year. The title screen, Home tab and Minigames screen all show a reminder.
- **Saving:** everything saves automatically to `localStorage`.

## Code layout

| File | Purpose |
|---|---|
| `js/data.js` | Reindeer, sleighs, avatars, trails, minigames, codes and the team speed formula |
| `js/state.js` | Player state, saving, purchase and equip validation, daily rewards, codes |
| `js/arcade.js` | The 2D minigame engine and all six games |
| `js/ui.js` | Arcade screen, tabs, shop, modals, toasts |
| `js/models.js` / `js/preview.js` | Procedural 3D models and the off-screen previews in the menus |
| `js/audio.js` | Synthesized carols and sound effects |
| `js/main.js` | Startup |
