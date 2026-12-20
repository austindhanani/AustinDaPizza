# Taundie Racing Legends

An arcade 3D racing game for the original **Taundie** car brand. Buy cars, customize them, race AI rivals, earn cash and XP, and climb from the free Lumion to the 525 kph Obsidian NX Ultimate.

Open `index.html` through any static web server (for example `npx serve .` inside this folder) and play in the browser. Three.js loads from cdnjs; everything else (cars, tracks, sounds) is generated in code, so there are no other assets besides the cover art.

## What's in it

- **16 Taundie cars**, all for sale at the Dealership from the start (no level needed, just cash), from the free Lumion sedan to the secret $20M Dominus ultra hypercar and the $30M flying Hyperion, each with its own body shape, stats (top speed, acceleration, handling), rarity and an **Overall** rating calculated as (Acceleration + (Handling + 30) + Top speed × 2 ÷ 10) ÷ 3. Every car brakes the same. The Celestia X, Apex, all Mythic and all Secret cars are electric: they hum instead of roar and have no tailpipes. The Monarch limo carries a gold-striped helicopter on its roof, waves royal flags and wears a crown hood ornament.
- **About Taundie**: the little 📖 book button to the right of the TAUNDIE name tells the story of the Taundie brand, created in 2023 by Austin (AustinDaPizza) and Thomas.
- **Extra races** (Races, Extras tab; "Next up" only points at track races): **Cross Country** (Rolling Hills, one 3.8 km lap, about 4 minutes in a Pico, 5 min limit), **Offroad Rumble** (Rockslide Canyon dirt trail with rocks and logs: low cars get stuck and must steer round, pickups and SUVs drive over; 190 kph dirt speed limit; about 3 min in a Pico, 1:45 in a Hound or Gravion; 4 min limit) and **Ramp Rush** (Mirage Flats with jump ramps that boost speed and nitro). Extra races keep going after the winner finishes.
- **Updates** (the little i next to the book): a **Major** tab with the 3 newest big updates (`TRL.UPDATES`), a **Specific** tab with the 10 most recent changes of any size except codes (`TRL.CHANGES`), and the current event ("No event" when none) with a description of it (`TRL.EVENT_INFO`), all in `js/data.js`.
- **Monarch helicopter access**: on the Monarch's page (Dealership or Garage) buy helicopter access for $9M, or $6.3M (30% off) if you own the Hyperion. You need the Monarch first. In a race in the Monarch press **F** (or the 🚁 button on touch screens): the limo stops and stays parked where it is and you fly on in its helicopter (240 kph, 60 acceleration, 80 handling, no upgrades) with the Hyperion's flight borders. Once bought, the Monarch Helicopter shows in the Dealership and Garage with its own page, and can be customized (paint and window tint).
- **WHEEL abilities** (secret Owner car, LEGEND10): it flies like the Hyperion, plus **C** = explosion (blows up every rival or traffic car within a few meters), **X** = ghost mode on/off (see-through, passes through cars, traffic and walls), **Z** = CHICKEN NUGGIES on screen for 1 second. While driving the WHEEL the camera button is **V**. Touch screens get 💥 👻 🍗 buttons.
- **Christmas event (until January 1st 2027, 6:00 AM local time)**: the 🎄 Christmas button left of your cash opens the Christmas menu: your snowflakes, the Christmastown Race (8 racers, about Ridge Runner / Midnight Express difficulty, race it as often as you like) and the snowflake shop. Christmastown pays 500, 350, 285, 200, 160, 80, 65, 20 snowflakes by place; every other race pays 100, 80, 65, 50, 40, 25, 10, 5 while the event runs.
  - Cars (Limited, shown with a red outline): Goofy Christmas Train ❄690 (goofy and slow), Presentmobile ❄900 (tiny one-seat gift box: pick the wrap and ribbon colours), Winter Express Train-Car ❄1,000 (cute grey steam engine on monster-truck tyres, puffs smoke), Snowmobile ❄1,200, Christmas Pickup ❄1,625 (tree in the bed, festive lights), Gingerbread Coupe ❄2,850, Elf Go Kart ❄3,700, Candy Cane Cruiser ❄3,300 (low red-and-white sport sedan, kidney grille, angel eyes, peppermint wheel caps), Claus Red Rocket ❄4,000 (1950s red convertible with chrome and whitewalls), Reindeer Muscle Car ❄5,000, Santa's Turbo Sleigh ❄14,000 (no wheels: hovers just above the road and flies).
  - Festive Wrap ❄300: a red and green paint for every car, forever (red body; green roof, side skirts, arches and spoilers).
  - Christmas Present ❄1,050: 0.5% 20,000 ❄, 3% 10,000 ❄, 6.5% $650,000, 20% 5 level-up tickets, 10% Christmas Turbo Boost (+5 upgrade levels on a car you pick, max level 10, usable only during the event), 30% $50,000, 20% $10,000 and 900 snowflakes, 10% $125,000.
  - Daily login rewards (Nov 25 to Dec 31): each day's cash and snowflakes unlock on that day and can be claimed for 2 weeks after. A day missed for longer can still be recovered by paying half of what it gives (miss $50k, pay $25k to get the $50k). A gold dot on the Christmas button means a reward is waiting.
  - Finishing the tutorial pays 75 snowflakes, at most once every 25 minutes.
  - After the event ends the race and shop disappear; anything you got stays yours. Secret code CHRISTMAS gives 1,800,000 snowflakes once per save (not in the code list, not reusable even with MULTIPLE).
- **Theme** (Settings): menu and button colour: Gold (default), Red, Blue, Pink, Green, Silver or White. Saved with your progress.
- **View grid** (Garage and Dealership): every car in a box with a small picture, its overall and top speed, and a Select (Garage) or Buy (Dealership) button. Sort by price ($ first, then snowflakes; the default), A-Z, Z-A, overall high/low, most/least driven; filter all, normal, limited, over/under $1M, overall 90+ / under 90, or SUVs, pickups and limos.
- **New pickups**: Taundie Hound ($380k, dark grey, 281 kph) and its big brother the Taundie Titan ($425k, silver, 276 kph).
- **Taundie Pico** ($50k, Common, Microcar, 105 kph): a tiny light-purple two-seater and the cheapest car to buy.
- **Taundie Swift** ($310k, Sport Coupe, 300 kph): a sleek, rounded two-door coupe. It uses a smooth lofted body (rounded cross-sections, fastback glass canopy, wrap-around lights) instead of the usual extruded shape.
- **Convertibles**: press **C** in a race (or the TOP button) to fold the roof away or put it back up, with a 5 second cooldown and a fold animation. The mode is remembered per car. Stock with a roof: Taundie Viperon and Taundie Classic ($500k, Vintage rarity, 1950s grand tourer with a vinyl soft-top). Stock top-down: Claus Red Rocket and Taundie SpeedR ($295k roadster). The camera key is now **V** for every car.
- **6 tracks**: Neon City (night, traffic, tunnel, neon signs), Taundie Ring (circuit with kerbs and grandstands), Sapphire Coast (sunset ocean highway), Eagle Ridge (mountain cliffs and tunnels), Mirage Flats (desert dunes and mesas) and the Taundie Legends Arena, a floodlit pro stadium with a full crowd, giant scoreboard and fireworks that hosts the Finale. Every track has roadside "Made by Austin" / "Made by AustinDaPizza" signs plus "Taundie Racing Legends" and "New cars coming soon" signs, and Sapphire Coast has a "Shoutout Elias" sign right after the start.
- **Limited Halloween event (until November 3, 2026, 17:04 UTC)**: the Spooky Town Race on a new foggy Halloween track (haunted houses, graveyards, dead trees, glowing jack-o-lanterns, bats and a full moon). Finish it in any place to win the **Taundie Pumpkin Mobile** free: a tall, round, ribbed orange pumpkin car (296 kph, 70 acceleration, 87 handling, Limited rarity) with a glowing jack-o-lantern face, chrome blower and pumpkin stem. After it ends the race and track disappear and the car can no longer be won; anyone who got it keeps it.
- **5 race types**: Sprint, Circuit, Highway Race (live traffic), Time Trial (gold/silver/bronze targets) and Grand Prix headline races. Every event is a single race (some have multiple laps), and the prize is paid as soon as you finish.
- **16 events**, all open from the start, with rising prize ranges (1st place: $40K–$60K, then $60K–$80K, $80K–$100K and up to $7M–$8M for the final championship), so the $10M cars are reachable.
- **Short races**: most last about a minute. A race ends 12 seconds after the winner finishes and never runs past 1:30.
- **Codes**: press the gold **Codes** button on the main menu (also in Settings), or double-click the TAUNDIE title for the full list: `AUSTIN` ($500,000), `0308` ($750,000), `BONUS` ($250,000 and +10 wins), `MULTIPLE` (codes can be reused), `CASH2` (2x cash from races) `DISCOUNT` (50% off your next car) and `LEVELS_PLZ` (+50 levels).
- **Customization**: paint (gloss, metallic, matte, chrome), wheels, spoilers, body kits, window tint, neon underglow and decals. Basic parts are free; the rest are bought with cash once and then work on every car.
- **Nitro** that charges from driving fast, drifting, near misses and clean turns. Style moves also pay bonus cash.
- Tire smoke, skid marks, sparks, screen shake, speed lines, nitro flames, synthesized engine sound, minimap, countdown lights, checkpoints and a first-time tutorial.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Accelerate | W / ↑ | GAS |
| Brake / reverse | S / ↓ | BRAKE |
| Steer | A D / ← → | ◀ ▶ |
| Nitro | Space | NITRO |
| Drift | Shift (or brake while turning) | BRAKE while turning |
| Reset car | R | RESET |
| Fly up / down (Hyperion only) | Q / E | UP / DOWN |

While flying, the Hyperion can leave the road to cut corners, up to a glowing airspace border about 40 m past the walls (26 m in Neon City).
| Camera / pause | V / Esc | II button |
| Convertible roof up / down | C (5 s cooldown) | TOP button |

**Daily tasks:** press the green Daily tasks button on the main menu. You get three random tasks (wins, car purchases, XP, top speed, race cash, cars passed). Finish all three for $50,000, +1 level and +3,000 XP; new tasks arrive 10 minutes later. Levelling needs at most 5,000 XP per level.

You can change hotkeys in **Settings → Hotkeys**: lefty I J K L driving, swap nitro and drift between Space and Shift, swap the fly keys, and pick R, M, P or Z for reset.

**Leaderboard:** all-time records (most wins, highest level, most money, top speed, fastest lap per track), mixed with a group of average bot racers, shared by everyone playing the published game. Set your racer name on the leaderboard or in Settings; without one you show as Anonymous plus a number from 0 to 1000.

**Upgrades:** in Customization, switch to Upgrades to raise a car through 10 levels (+42 kph total at Level 10, $151K in all), one level at a time per car. Each finished daily task also gives a level-up ticket that buys the next level for free.

**Cases:** in Customization → Cases, pick a case type, buy cases (1, 3 or 10 at a time) and open 1, 3, 10 or all of them. Each gives one random paid item for one random car you own. 80% of pulls are items that car does not have yet; 20% are items it already has, which pay $10,000 back.
- **Customization Case 1 (blue), $25,000:** any paid item. Paint 40%, neon 15%, spoiler 17.5%, wheels 17.5%, body kit 10%.
- **Customization Case 2 (red), $100,000:** only items worth $50,000 or more (Rose Gold, Widebody, Legend Aero, Rainbow neon…). Body kit 30%, wheels 20%, spoiler 20%, neon 20%, paint 10%.

Every case plays its own opening animation with the item card rising out of it; use "Skip to results" when opening many.

Progress saves in the browser's local storage.

## Files

- `js/data.js` – cars, tracks, events, parts, save data
- `js/carmodel.js` – procedural car models and customization
- `js/track.js` – track geometry, terrain and the five environments
- `js/race.js` – driving physics, AI, traffic, effects, HUD
- `js/audio.js` – Web Audio engine and effect sounds
- `js/ui.js` – menus, garage, dealership, races, results, main loop
