# Corgi Kaboom! 🐶💥

*Working title — renameable.*

An Exploding Kittens–style card game starring corgis, playable in the browser.
A 3D table scene with crisp, readable 2.5D cards. Installable as a PWA with
full offline play. Single player vs AI bots today; online realtime multiplayer
is on the roadmap.

**Status (2026-11-26):** M1 scaffold, M2 rules engine, and M3 playable DOM
loop complete (66 tests across engine, store, and UI). Next: M4 3D table.

## The game

- You vs **1–3 AI bots** (table size configurable before each game).
- Take turns drawing cards. Draw a **Boom Corgi** and you're out — unless you
  can defuse it. Last corgi standing wins.
- Full classic ruleset: defuses, nope chains, attacks, skips, shuffles,
  peeks, favors, and pair/triple/rainbow combos.

### Cards (corgi theme, classic mechanics)

| Corgi card | Classic equivalent | Effect |
| --- | --- | --- |
| Boom Corgi | Exploding Kitten | You explode unless you play a Treat |
| Treat | Defuse | Save yourself; put the Boom Corgi back into the deck anywhere |
| Bork! | Nope | Cancel the last action played (can be chained) |
| Zoomies | Attack | End your turn without drawing; next player takes two turns |
| Nap | Skip | End your turn without drawing |
| Shake | Shuffle | Shuffle the draw pile |
| Sniff | See the Future | Peek at the top three cards of the deck |
| Puppy Eyes | Favor | Force another player to give you a card of their choice |
| 5 corgi breeds | Cat cards | Combos: pair = steal a random card, triple = demand a named card, five different = take any card from the discard pile |

All names and art are original corgi theming — no copyrighted assets.
(Game mechanics themselves are not copyrightable.)

## Tech stack

| Concern | Choice |
| --- | --- |
| Build / app | Vite + React + TypeScript |
| 3D table scene | `@react-three/fiber` + `drei` (felt table, lighting, deck/discard piles, low-poly corgi avatars built from primitives) |
| Cards | DOM elements with CSS 3D transforms (flip/deal/draw animations) layered over the canvas — "2.5D" so card text stays crisp and readable |
| UI state | Zustand |
| Game rules | Pure TypeScript engine with seeded RNG |
| Tests | Vitest (engine rules) |
| PWA | `vite-plugin-pwa` (Workbox precache) — installable, fully offline |
| Styling | Plain CSS, responsive layout; mouse + touch |

## Architecture

The core decision that keeps future multiplayer cheap: **the rules engine is
pure and transport-agnostic.**

```
src/
  engine/   # pure TS: state types, seeded RNG, applyAction(state, action),
            # rule validation, bot heuristics. No DOM/React/three imports.
  scene/    # react-three-fiber table, seats, avatars, piles
  ui/       # React screens (setup → game → results), HUD, DOM cards
  store/    # Zustand store wrapping the engine
```

- UI, bots, and (future) network players all dispatch through the same
  `applyAction` interface.
- For online multiplayer, a Node + WebSocket server runs the **same engine**
  server-authoritatively; clients send actions and render state. No rewrite.

## Roadmap

- [x] **M1 — Scaffold:** Vite + React + TS, PWA plugin, Vitest, folder structure
- [x] **M2 — Engine + tests:** full rules, seeded RNG, bots (explosions, defuses, nope chains, attack stacking, combos)
- [x] **M3 — Playable loop:** DOM cards vs bots, guided actions, nope/defuse/give/peek prompts
- [ ] **M4 — 3D table:** R3F scene integrated with card animations
- [ ] **M5 — Polish + PWA:** responsive layout, offline/install verified, clean build
- [ ] **Later — Online multiplayer:** Node + WebSocket server reusing the engine
- [ ] **Later — Sound effects** (skipped in v1)

## Development

Commands become available after M1:

```sh
npm install
npm run dev      # local dev server
npm run build    # production build (typecheck + bundle)
npm run test     # engine, store, and UI tests (Vitest)
npm run preview  # serve the production build locally
```

## Assets

- Card art: hand-authored stylized SVG corgi icons (placeholders, crisp at any
  size, tiny downloads) — designed to be swappable for richer art later.
- 3D avatars: low-poly corgis assembled from Three.js primitives; no external
  model files.
