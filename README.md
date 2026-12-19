# DailyRaid

Static Escape from Tarkov daily guessing game arcade deployed to GitHub Pages:
**https://dailyraid.github.io/tarkovdle/**

## Game Modes

1. **Flea Price** — Guess today's 24h average Flea Market price (`₽`) in 6 tries (`WIN ≤5%`, `Close ≤20%`, `Far >20%`).
2. **Weapon** — Deduce the firearm across Category, Caliber, Fire Rate (RPM), Ergonomics, Weight (kg), and Slot Size (`WxH`), with a silhouette hint after 4 wrong guesses.
3. **Ammo** — Identify the cartridge across Caliber, Damage, Penetration, Armor Damage %, and Tracer, with a hint after 4 wrong guesses.
4. **Zoomed Icon** — Identify a magnified Flea item or Weapon icon (`400% → 300% → 220% → 150% → 100%`, filters removed on guess 4).
5. **Loot Bag (Extract Tetris)** — Pack a 5×4 tactical backpack from 10 dead PMC items (28–36 total slots) with hidden prices, drag/click/rotate (`R`) controls, and an exact optimal packing solver.
6. **Connections (Intel Grid)** — Sort 16 Tarkov items into 4 non-overlapping categories across Yellow, Green, Blue, and Purple difficulty tiers with up to 4 mistakes.

All 6 modes share a deterministic UTC daily seed (`YYYY-MM-DD`), automatic UTC midnight reset, `localStorage` streaks, an Endless Mode toggle, viral emoji sharing, and responsive ad rails.

## Commands

```bash
npm ci                # Install dependencies
npm run dev           # Local Vite dev server
npm run sync:data     # Refresh src/data/*.json from tarkov.dev
npm run lint          # Run oxlint
npm run build         # Type-check and build static bundle into ./dist
```

## Data Pipeline & Deployment

- `scripts/fetch-tarkov-data.mjs` fetches live EFT item, weapon, and ammo data from `tarkov.dev`'s official static JSON API (`https://json.tarkov.dev/regular/{items,items_en}`, since `https://api.tarkov.dev/graphql` was retired with HTTP 410).
- `.github/workflows/deploy.yml` builds and deploys `./dist` to GitHub Pages on push to `main`, manual dispatch, and daily at `00:00 UTC` (committing updated `src/data/*.json` files when changed).
