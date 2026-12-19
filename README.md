# DailyRaid

Static Escape from Tarkov daily guessing games hosted on GitHub Pages:
**https://dailyraid.github.io/tarkovdle/**

Data sourced from `tarkov.dev`. Fan-made project, not affiliated with Battlestate Games.

## Modes

1. **Flea Price**: Guess the 24h average Flea price (RUB) in 6 tries (`<=5%` win, `<=20%` close).
2. **Weapon**: Match category, caliber, RPM, ergonomics, weight, and slot size in 8 tries. Hint unlocks after 4 misses.
3. **Ammo**: Match caliber, damage, penetration, armor damage %, and tracer in 8 tries. Hint unlocks after 4 misses.
4. **Zoomed Icon**: Identify a cropped item or weapon icon (`400% -> 300% -> 220% -> 150% -> 100%`, filters off on guess 4).
5. **Loot Bag**: Pack a 5x4 backpack from 10 items (28-36 total slots) with prices hidden until extract.
6. **Connections**: Group 16 items into 4 hidden categories with up to 4 mistakes.

All modes share a UTC daily seed (`YYYY-MM-DD`), midnight resets with saved streaks in `localStorage`, and an Endless mode.

## Commands

```bash
npm ci                # Install dependencies
npm run dev           # Local Vite dev server
npm run sync:data     # Refresh src/data/*.json from tarkov.dev
npm run lint          # Run oxlint
npm run build         # Type-check and build ./dist
```
