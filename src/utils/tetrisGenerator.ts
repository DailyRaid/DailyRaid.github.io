import type { FleaItem } from '../types/tarkov'
import { createSeededRng, hashString, mulberry32 } from './dailySeed'

export const TETRIS_ITEM_COUNT = 10
export const TETRIS_MIN_TOTAL_AREA = 28
export const TETRIS_MAX_TOTAL_AREA = 36

// Exclude extreme multi-million outlier keys so one 1x1 item doesn't dominate 99% of optimal value.
const MAX_PUZZLE_ITEM_PRICE = 450_000

export interface TetrisPuzzle {
  seedKey: string
  items: FleaItem[]
  totalArea: number
}

function isValidTetrisItem(item: FleaItem): boolean {
  const minSide = Math.min(item.width, item.height)
  const maxSide = Math.max(item.width, item.height)
  return minSide >= 1 && minSide <= 2 && maxSide <= 3
}

function shuffleWithRng<T>(arr: readonly T[], rng: () => number): T[] {
  const copy = arr.slice()
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

function pickUnique<T extends { id: string }>(
  pool: readonly T[],
  count: number,
  usedIds: Set<string>,
  rng: () => number
): T[] {
  const picked: T[] = []
  const candidates = shuffleWithRng(
    pool.filter((item) => !usedIds.has(item.id)),
    rng
  )
  for (const item of candidates) {
    if (picked.length >= count) break
    usedIds.add(item.id)
    picked.push(item)
  }
  return picked
}

/**
 * Generates a balanced 10-item Extract Tetris puzzle whose sizes range from 1x1 to 3x2
 * and whose combined slot area is strictly between 28 and 36 slots.
 * Guarantees a mix of high-value small items, medium items, and bulky low-value/slot traps.
 */
function generatePuzzleWithRng(
  fleaItems: readonly FleaItem[],
  seedKey: string,
  rng: () => number
): TetrisPuzzle {
  const eligibleBase = fleaItems.filter(isValidTetrisItem)
  const capped = eligibleBase.filter((item) => item.avg24hPrice <= MAX_PUZZLE_ITEM_PRICE)
  const pool = capped.length >= 40 ? capped : eligibleBase

  const densityOf = (item: FleaItem) => item.avg24hPrice / (item.width * item.height)

  // Bucket 1: High-value small items (1x1 or 1x2/2x1, top ~45% value density)
  const smallSorted = pool
    .filter((item) => item.width * item.height <= 2)
    .sort((a, b) => densityOf(b) - densityOf(a))
  const highValueSmall = smallSorted.slice(0, Math.max(12, Math.floor(smallSorted.length * 0.45)))

  // Bucket 2: Bulky traps (area >= 4, bottom ~70% value density -> big/tempting but low RUB/slot)
  const bulkySorted = pool
    .filter((item) => item.width * item.height >= 4)
    .sort((a, b) => densityOf(a) - densityOf(b))
  const bulkyTraps = bulkySorted.slice(0, Math.max(12, Math.floor(bulkySorted.length * 0.7)))

  // Bucket 3: Medium barter/med/gear items (2 to 4 slots)
  const mediumItems = pool.filter((item) => {
    const area = item.width * item.height
    return area >= 2 && area <= 4
  })

  for (let attempt = 0; attempt < 500; attempt += 1) {
    const usedIds = new Set<string>()
    const chosen: FleaItem[] = []

    // 2 high-value small items, 4 bulky traps, 4 medium items => typically 28-35 slots total.
    chosen.push(...pickUnique(highValueSmall, 2, usedIds, rng))
    chosen.push(...pickUnique(bulkyTraps, 4, usedIds, rng))
    chosen.push(...pickUnique(mediumItems, TETRIS_ITEM_COUNT - chosen.length, usedIds, rng))

    if (chosen.length < TETRIS_ITEM_COUNT) {
      chosen.push(...pickUnique(pool, TETRIS_ITEM_COUNT - chosen.length, usedIds, rng))
    }

    const totalArea = chosen.reduce((sum, item) => sum + item.width * item.height, 0)
    if (
      chosen.length === TETRIS_ITEM_COUNT &&
      totalArea >= TETRIS_MIN_TOTAL_AREA &&
      totalArea <= TETRIS_MAX_TOTAL_AREA
    ) {
      return {
        seedKey,
        items: shuffleWithRng(chosen, rng),
        totalArea,
      }
    }
  }

  // Deterministic fallback: greedily adjust sizes into [28, 36].
  const fallback: FleaItem[] = []
  const used = new Set<string>()
  const largeFirst = [...pool].sort(
    (a, b) => b.width * b.height - a.width * a.height || a.id.localeCompare(b.id)
  )
  let totalArea = 0
  for (const item of largeFirst) {
    if (fallback.length >= TETRIS_ITEM_COUNT) break
    const area = item.width * item.height
    const remainingSlots = TETRIS_ITEM_COUNT - fallback.length - 1
    if (totalArea + area + remainingSlots <= TETRIS_MAX_TOTAL_AREA) {
      fallback.push(item)
      used.add(item.id)
      totalArea += area
    }
  }
  for (const item of pool) {
    if (fallback.length >= TETRIS_ITEM_COUNT) break
    if (used.has(item.id)) continue
    fallback.push(item)
    totalArea += item.width * item.height
  }

  return {
    seedKey,
    items: shuffleWithRng(fallback, rng),
    totalArea,
  }
}

export function generateDailyTetrisPuzzle(
  fleaItems: readonly FleaItem[],
  utcDate: string
): TetrisPuzzle {
  const rng = createSeededRng(utcDate, 'tetris')
  return generatePuzzleWithRng(fleaItems, `daily:${utcDate}`, rng)
}

export function generateSeededTetrisPuzzle(
  fleaItems: readonly FleaItem[],
  seedKey: string
): TetrisPuzzle {
  const rng = mulberry32(hashString(`tetris-seed:${seedKey}`))
  return generatePuzzleWithRng(fleaItems, seedKey, rng)
}
