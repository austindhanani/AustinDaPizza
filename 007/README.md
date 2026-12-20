# 007

A 2D, turn-based strategy and reaction game based on the hand game *007*. You play against an AI with 20 difficulty levels. It is plain HTML, CSS and JavaScript, with no build step, no backend and no external assets.

## Play

Open `index.html` in a browser, or serve the folder:

```sh
cd 007 && python3 -m http.server 8000   # then visit http://localhost:8000
```

Progress is saved in `localStorage` on the device.

## Files

| File | Purpose |
|---|---|
| `js/config.js` | Items, shop products and prices, actions, default keys, **combat rule switches** and the 20 level configs |
| `js/rules.js` | The single, pure combat rules engine (`validateAction`, `resolveTurn`, `resolveHospital`) |
| `js/ai.js` | AI opponents: scripted habits for levels 1–5; levels 6–20 predict the player and weigh expected value |
| `js/save.js` | Persistence and validation (separate records for profile, redeemed codes and settings) |
| `js/shop.js` | Purchases, bundle crediting, the player's arsenal and redeem codes |
| `js/game.js` | Match flow: turns, the Hospital shoot-off, rewards and the HUD |
| `js/render.js` | Canvas arena with the cartoon fighters and effects |
| `js/audio.js` | Synthesized sound effects and music (Web Audio) |
| `js/ui.js`, `js/main.js` | Menus, settings, tutorial and keyboard/mouse/touch input |

## No loadout

There is no loadout screen. Every weapon and defense you own is usable in every match, and you can switch between them freely turn by turn. Each ammo weapon holds its own charge, so you can have the Gun, Potion and Freeze Ray all loaded at once and fire whichever you want.

## Turn resolution order

Both moves are locked in first. The AI picks its move at the start of the turn, before it can see yours. Then:

1. Invalid moves are rejected before the turn starts, with no penalty and no turn used.
2. Reloads add a charge.
3. Attacks spend their charge. The God Staff needs none.
4. If **both** fighters attack, a Hospital shoot-off starts and no shot lands yet. If one attacks, the defender's chosen defense is checked against `RULES.COUNTERS`.
5. Freeze timers: a frozen fighter thaws by one turn, then any new Freeze Ray hit sets its timer.

| Attack | Shield | Mirror | Potion Mask |
|---|---|---|---|
| Gun | blocks | reflects (shooter is hit) | — |
| Laser Gun | — | reflects (shooter is hit) | — |
| Potion | — | reflects (shooter is hit) | blocks |
| Freeze Ray (freezes, doesn't eliminate) | blocks | reflects (shooter is frozen) | — |
| God Staff | — | — | — |

## Design decisions for unspecified rules

Each of these is a single setting in `js/config.js` (`D07.RULES`) or `js/shop.js`:

- **God Staff**: it can never be blocked, not even by the Mirror (`COUNTERS.godStaff = {}`). The only way to survive it is to attack on the same turn, which starts a Hospital shoot-off.
- **Ammo capacity**: `MAX_AMMO = 1`. Load, then fire. Reloading a weapon that is already loaded is rejected with no penalty.
- **Freeze**: `FREEZE_TURNS = 1`. A frozen fighter can defend or Wait, but can't attack. It can't reload either (`FROZEN_CAN_RELOAD = false`).
- **Mirror deflection** bounces the shot back at the attacker, who takes its full effect: eliminated by a Gun, Laser or Potion, or frozen by a Freeze Ray (`MIRROR_REFLECTS_DAMAGE = true`).
- **Hospital**: there is a short random "get ready" phase (0.7–1.5 s). Presses during it are ignored, with no penalty. Then the 5 s window opens, and the first press wins the match. If nobody presses, it's a draw: both shots are spent and the duel continues. Beginner AIs can occasionally fail to react at all.
- **Bundle crediting**: if you already own part of a bundle, its list price is still shown, but you pay the price minus the value of the parts you own. For example, Laser + Mirror costs 380 if you own the Mirror, or 60 if you own the Laser bundle. Owned products can't be bought again.
- **Extra actions**: the God Staff needed a key, so it's on **G**. **Wait** (pass a turn) is on **V**. The 12 required defaults are unchanged.
- **AI Mirror**: a Mirror now reflects shots back, so it is lethal. The AI only considers it on a share of turns (`mirrorUse`: 20% at Level 13, rising to 85% at Level 20) so difficulty climbs smoothly.
- **AI God Staff**: Legend Age (16–20) has every item. To stay beatable, it only considers the God Staff on a small, rising share of turns (`godUse`, from 4% to 12%).

## Wins and code 0308

Your win count shows next to your coins on every screen. Redeeming code `0308` also turns on a ×10 win multiplier: from then on, each victory adds 10 to your win count. Coin rewards are unchanged. It also removes the God Staff from the hardest level's AI (Level 20).

After its first redemption, `0308` can be redeemed again as many times as you like for 10 minutes (`D07.CODE_REPEAT_MS`). Each repeat follows the normal rule: you already own the God Staff, so it gives 15,000 coins. Profiles that redeemed it before repeat windows existed start their 10 minutes the next time they enter the code.

## Tests

```sh
node 007/tests/logic.test.js   # rules, AI, shop, codes, saves (44 tests)
node 007/tests/e2e.test.js     # full UI in headless Chromium via Playwright (26 tests)
```
