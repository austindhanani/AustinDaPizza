# Pillow Fighters

Pillow Fighters is a single-player 2D arena boss-fighting game for desktop and mobile browsers. You fight 14 bosses in order, and each win unlocks the next boss and a new pillow for free.

## Run it

It's a static site with no build step and no dependencies.

```bash
cd pillow-fight
python3 -m http.server 8000      # or any static file server
# open http://localhost:8000
```

Opening `index.html` directly from disk also works because the scripts are classic, non-module scripts. A server is still recommended, and the fonts load from Google Fonts with a system-font fallback.

## Controls

| Action | Keyboard (rebindable) | Touch |
|---|---|---|
| Jump | W | JUMP |
| Move left / right | A / D | ◀ / ▶ |
| Swing pillow | S (hold to keep swinging) | SWING |
| Special ability | E | ★ (shows the cooldown) |
| Quick Abilities (shop item): next slot's / slot-after's ability, cast with the held pillow | Q / R | Q / R buttons |
| Switch to equipped pillow 1/2/3 (needs Triple Equips); works mid-swing | 1 / 2 / 3 | 1 / 2 / 3 buttons, or tap the HUD slot |
| Pause | Esc / P | II button |

## Shop (special abilities only)

Pillows are never sold. They are won from bosses and equipped in the **Pillows** menu: use the slot buttons, or point at or tap a pillow and press 1, 2 or 3.

| Item | Cost | Rule |
|---|---:|---|
| 2x / 3x / 5x / 10x Damage | 220 / 300 / 600 / 1,000 | Each can be bought once. Boosts don't stack: one is equipped at a time (2x + 10x = 10x). Buying a bigger boost equips it automatically. Any owned boost, or Off, can be equipped from the Shop or the Pillows menu. They multiply all pillow damage, including abilities. |
| Triple Equips | 2,000 | Bought once |
| Quick Abilities | 70 | Bought once, needs Triple Equips. E/Q/R cast slots 1/2/3, 2/3/1 or 3/1/2 depending on which slot you hold, using the held pillow's damage and knockback. Each ability has one cooldown shared by E, Q and R. |
| Health +50 / +100 / +500 | 50 / 95 / 470 | Repeatable up to 1,000 max HP |

## Rarities

| Rarity | Pillows |
|---|---|
| Common | Basic, Bed, Comfy |
| Uncommon | Iron, Bronze, Silver |
| Rare | Gold, Luxury |
| Epic | Emerald, Diamond, Onyx, Ice |
| Legendary | Lightning, God |
| Mythic | Austin, Shadow |
| Secret | Super, Titan |
| Celestial | Galaxy, pillow-project001 |
| Limited | Pumpkin, Ghost (time-limited shop pillows) |

## The Unknown Realm

Getting the Austin Pillow (by beating the Shadow Champion) makes a mysterious **? ? ?** button appear on the home screen. It leads to 5 more bosses, each unlocking a pillow:

| Boss | Pillow | Knockback / Damage | Ability |
|---|---|---|---|
| Shadow King | Shadow Pillow | 105 / 5,000 | Shadow Strike |
| Super King | Super Pillow | 115 / 6,000 | Super Charge |
| Titan Overlord | Titan Pillow | 120 / 7,500 | Titan's Fist |
| Supreme Commander Galaxy | Galaxy Pillow | 130 / 9,000 | Supernova |
| FINALBOSS_001 | pillow-project001 | 150 / 15,000 | Void Collapse |

Boss HP continues the same scaling (150,750 up to 562,800). FINALBOSS_001 copies attacks from every other boss.

## Limited-time shop pillows

Pumpkin Pillow (Iron Pillow stats, Pumpkin Bomb) and Ghost Pillow (Bronze Pillow stats, Ghost Fade) are on sale for 8,267 minutes from launch, until 2026-11-03 17:03 UTC. After that they're removed from the shop. Players keep any they already bought. The timer is the same for everyone and uses each device's clock.

## Stats screen

Besides the totals and fastest victories, Stats shows three pillows:
- **Most played:** the pillow used in the most fights. Every pillow you hold during a fight counts, including ones you switch to. A fight counts once it gets past the boss intro.
- **Favourite:** any pillow you own, picked from the dropdown and saved.
- **Best:** the owned pillow with the most damage, with knockback breaking ties.

## Files

| File | Purpose |
|---|---|
| `js/config.js` | **All tunable data**: pillow stats, abilities, boss roster, rewards, prices, codes, HP scaling, graphics presets |
| `js/save.js`, `js/progress.js` | localStorage persistence; victory, defeat, checkpoint, shop, code and equip rules |
| `js/bosses.js` | Boss AI. Each attack is a generator script with a telegraph, the attack, and recovery |
| `js/player.js` | Movement, swings, and all 15 pillow abilities |
| `js/game.js` | Fight loop, collisions, damage, effects, rendering, HUD |
| `js/art.js`, `js/bossart.js` | Procedural art: pillows, character rig, 14 bosses, 14 arenas |
| `js/entities.js` | Projectiles, strikes, waves, zones, beams, minions, ability effects |
| `js/audio.js` | WebAudio sound effects and music, with separate music and SFX volumes |
| `js/ui.js` | All menus, victory/defeat screens, settings, rebinding, reset confirmation |
| `tests/` | Playwright test suites (see below) |

## Tests

These need a server on port 8765 and Playwright, which is preinstalled in the dev container.

```bash
cd pillow-fight && python3 -m http.server 8765 &
node tests/functional.js   # 148 checks: progression, rewards, shop, codes, checkpoints, saving, abilities, settings, touch
node tests/bosses.js       # fights all 14 bosses with a scripted player and screenshots each one
```

## Saving

Progress saves automatically to the browser's **localStorage** after victories, defeats, purchases, codes, equipping and settings changes. The save only exists in that browser on that device. It does not sync to other devices, and clearing site data or using a private window erases it. There is no cloud save.

**Reset All Progress** is in Settings. It needs a checkbox acknowledgement before it will erase anything. It keeps your settings and key bindings.

## Unresolved details: provisional values

Every value below lives in `js/config.js` and can be changed in one place.

1. **Damage for Ice, Lightning, God and Austin Pillows**: 1,300 / 1,700 / 2,200 / 3,000. These are marked with `*` in the game.
2. **Boss health**: `round50(1500 × 1.39^(order−1))`, which gives 1,500 for Sleep Guardian up to 108,450 for Shadow Champion. Each fight takes about 50 hits with the pillow from the previous boss. Per-boss overrides go in `BOSS_HP_OVERRIDES`. Boss attack damage scales by `1 + 0.2 × (order−1)`. Below 50% HP, bosses become "enraged" and attack faster.
3. **Replay rewards**: 50% of the first-win reward, rounded (`REPLAY_REWARD_FRACTION`).
4. **Health upgrade at the cap**: an upgrade that would go past 1,000 HP is **disabled**, never partly applied or partly charged. Because +50 is always available, 1,000 can always be reached exactly.
5. **Ability balance**: each pillow's `ability` entry sets its cooldown, multiplier and duration. Highlights: Double Bonk 4s; Iron Defense −60% damage for 4s; Power Swing 3×; Emerald Shield 3.5s of full block; Diamond Burst 2.5×; Lava Trail ticks at most once per 0.35s per enemy; Freeze Strike freezes for 2s; Austin's Fury is 5 strikes plus a 2.5× finisher, cooldown 15s.
6. **Checkpoints**: losing saves the boss's remaining HP. **Retry** restarts the fight with you at full health and the boss at that HP. Quitting from the pause menu also saves the checkpoint. A victory clears it. There is no respawn inside the arena.
7. **Optional sections**: **Stats** is implemented and read-only. **Daily Rewards** is not implemented, because its mechanics weren't decided and it would affect the coin economy.
8. **Saving technology**: localStorage only (see Saving).

### Other design choices I made
- Silver Knight blocks hits from the front while guarding and counterattacks. Hits from behind get through.
- Iron Golem takes 25% less damage normally, and 50% extra while its core is exposed after a slam.
- Emerald Guardian's shield has to be broken by hitting it.
- Stunned bosses take 25% extra damage.
- Shadow Champion copies your *currently equipped* pillow ability and can replay your recent movement path as an "Echo".

### Provisional values for the Unknown Realm and limited-time update
- Ability names "Shadow Strike", "Supernova" and "Void Collapse" (you named them "shadow ability", and gave no ability for the Galaxy Pillow and pillow-project001), plus how all 7 new abilities work.
- Realm rewards: 2,000 / 2,500 / 3,000 / 3,500 / 5,000 coins.
- Limited prices: Pumpkin Pillow 750, Ghost Pillow 1,000.
