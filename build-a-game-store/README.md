# Build A Game Store

A 3D idle tycoon. You start with an empty shop and $500, buy GameVerse consoles and accessories, place them on display, and grow the shop into a gaming retail empire.

## Play

Open `index.html` in a modern browser. It has no build step and no network dependencies, because Three.js is vendored in `lib/`. Double-clicking the file works. You can also serve the folder:

```sh
cd build-a-game-store
python3 -m http.server 8000   # then visit http://localhost:8000
```

## Rules

- Products earn money on their own every second while the game is open. **There are no offline earnings.**
- A product earns only after it has been **bought and placed** in the store.
- **Each item is bought once.** After that you can place it as many times as you like, but each product type earns only once.
- Each product has one **upgrade**. It costs 3× the product's price and triples that product's earnings.
- The shop has tabs for Consoles, Accessories, iPads (GameVerse TechPlayte tablets), Phones (GameVerse Project), Decorations and Cash Boosts.
- **Cash boosts** (×3, ×5, ×10) permanently multiply all income. They don't stack: the strongest one owned applies.
- **Carpets** (4×5 up to 17×17 tiles) lie on the floor, so products can stand on them. The couch takes 2×1 tiles.
- Tap a **poster frame** on the wall to hang a painting. Frames start black, and each painting costs $20.
- **Custom signs** show any text you type, up to 70 characters. Select a placed sign and tap **Text** to change its words or colour.
- Fun decorations: popcorn, pizza and ice cream stalls, washrooms, an 8×8 kids playground (slides, climbing wall, rope net, monkey bars, ball pit, swings) and a 19×12 go-kart race track with racing karts. Kid shoppers run into the playground to play.
- **Simulate Open Hours** fills the store with shoppers who walk around and stop to look at displays: about 10 at the starting size, rising to 200 in the biggest store, each appearing at their own random spot around the store. About 20% push shopping carts, 30% carry shopping bags and the rest walk empty-handed. It's just for show and doesn't change earnings.
- The shop has a code box. Each code can be redeemed once per save.
- **Store upgrades** (levels 1–100) cost money, and each one physically enlarges the single-floor building by one row of tiles.
- Themes and decorations unlock as the store level rises. A theme styles both the inside and the outside of the building. They are cosmetic only.
- Progress saves automatically to `localStorage` (every few seconds, and whenever the tab is hidden or closed).

## Controls

| | Mouse / keyboard | Touch |
|---|---|---|
| Rotate camera | Left-drag, Q / E | One-finger drag, two-finger twist |
| Pan | Right-drag, Shift-drag, WASD / arrows | Two-finger drag |
| Zoom | Wheel, + / − | Pinch |
| Select / place | Click | Tap |
| Rotate item | R | Rotate button |
| Move item | M | Move button, or long-press an item |
| Return item to inventory | Delete | Store button |
| Cancel | Esc | Cancel / Done buttons |

## Code layout

| File | Purpose |
|---|---|
| `js/data.js` | Product, decoration and theme data; level cost and store-size formulas |
| `js/state.js` | Game state, economy rules, buy/place/move/upgrade actions, income ticking, save/load |
| `js/models.js` | Procedural 3D models for every product and decoration, plus shop thumbnails |
| `js/paintings.js` | Paintings for the wall poster frames |
| `js/customers.js` | Open-hours shopper simulation (looks and pathfinding) |
| `js/world.js` | Renderer, lighting, store building and surroundings, items, picking, wall cutaways |
| `js/camera.js` | Tycoon camera with mouse, touch and keyboard input, and tap detection |
| `js/audio.js` | Procedural music and sound effects (Web Audio) |
| `js/ui.js` | Homepage, HUD, shop, side panels, settings, toasts |
| `js/main.js` | Boot, screens, placement and selection, events, main loop |
