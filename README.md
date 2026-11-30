# Corgi Kaboom! 🐶💥

*Working title — renameable.*

An Exploding Kittens–style card game starring corgis, playable in the browser.
A flat top-down table with illustrated cards and an SVG corgi cast. Installable
as a PWA with full offline play. Single player vs AI bots today; online
realtime multiplayer is on the roadmap.

**Status (2026-11-28):** M1 through M4 complete on the flat table (121 tests
across engine, store, interaction, and UI). Next: M5 polish + PWA verification.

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
| 5 corgi breeds | Cat cards | Combos: pair = steal a hidden card, triple = demand a named card, five different = take any card from the discard pile |

All names and art are original corgi theming — no copyrighted assets.
(Game mechanics themselves are not copyrightable.)

## Tech stack

| Concern | Choice |
| --- | --- |
| Build / app | Vite + React + TypeScript |
| Table | Flat DOM board: opponent tiles, turn arrows, draw/discard zones, status pill |
| Cards | Inline SVG icons + names in a fan hand; repeated actions stack with a ×N badge |
| Avatars | Hand-authored inline SVG corgi portraits, three variants |
| UI state | Zustand |
| Game rules | Pure TypeScript engine with seeded RNG |
| Tests | Vitest (engine, interaction, UI) |
| PWA | `vite-plugin-pwa` (Workbox precache) — installable, fully offline |
| Styling | Plain CSS, responsive layout; mouse + touch |

## Architecture

The core decision that keeps future multiplayer cheap: **the rules engine is
pure and transport-agnostic.**

```
src/
  engine/   # pure TS: state types, seeded RNG, applyAction(state, action),
            # rule validation, bot heuristics. No DOM/React imports.
  ui/       # React screens, flat table, SVG cards/avatars, interaction reducer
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
- [x] **M4 — Flat table:** top-down opponents with SVG portraits, draw/discard zones, status pill, fan hand with direct card interaction
- [ ] **M5 — Polish + PWA:** responsive layout, offline/install verified, clean build
- [ ] **Later — Online multiplayer:** Node + WebSocket server reusing the engine
- [ ] **Later — Sound effects** (skipped in v1)

## Controls

The table is the interface; there is no action bar.

- **Draw:** click the deck.
- **Play:** click a card in your hand. Breed cards are selected instead; click
  more to build a pair, triple or rainbow. Then click a corgi (or a discard
  card, for a rainbow) to finish the play.
- **Card guide:** hover or keyboard-focus a card to read its effect. On touch,
  tap once to inspect and tap again to play.
- **Target:** click a corgi when the hint asks for a target. A triple then
  asks you to name a breed.
- **Bork!:** click your Bork! card to cancel, or click the table to let it
  happen. Both choices are limited: after 10 seconds you auto-pass.
- **Treat:** click the Treat, then click the top, middle or bottom marker on
  the deck to hide the Boom Corgi. If the 10-second countdown expires, a
  Treat is played automatically and the Boom Corgi is hidden at a random
  position.
- **Puppy Eyes:** if you are forced to give a card and the countdown expires,
  a random card is given automatically.
- **Sniff:** the top three cards fan over the table; click to dismiss.
- **Draw animation:** every draw plays at the table centre. Your card is
  revealed to you; bot cards stay face-down unless a Boom Corgi is drawn.
  Draws queue, and play waits until the reveal finishes. Hands and counts stay
  frozen until the flip, so a hand filling early cannot spoil the card.
- **Keyboard / screen reader:** the **Actions** button opens an equivalent
  button panel without putting controls in the main gameplay path.

## Development

Commands become available after M1:

```sh
npm install
npm run dev      # http://localhost:5173/
npm run build    # production build (typecheck + bundle)
npm run test     # engine, store, interaction, and UI tests (Vitest)
npm run preview  # serve the build at http://localhost:4173/corgi-kaboom/
```

## Deployment

Live at <https://cheng-k.github.io/corgi-kaboom/>. Pushing to `main` runs
`.github/workflows/deploy.yml`: it installs, tests, builds, and publishes
`dist/` to GitHub Pages. Deploys only run from `main`.

Pull requests into `main` run `.github/workflows/ci.yml` (lint, tests, build).
To make that a merge gate, add a branch protection rule for `main` and
require the `checks` status check.

One-time repo setup:
- **Settings → Pages → Source: GitHub Actions**
- **Settings → Branches → Add branch protection rule for `main` → Require
  status checks to pass → `checks`**

The Vite `base` is `/` for the dev server and `/corgi-kaboom/` for builds and
preview; the PWA `start_url`/`scope` follow the same base.

## Assets

- Card art: hand-authored inline SVG corgi icons (crisp at any size, no
  downloads) — designed to be swappable for richer art later.
- Avatars: hand-authored inline SVG corgi portraits with per-bot accessories;
  no external image or model files.
