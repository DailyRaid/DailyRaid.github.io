import type { FleaItem } from '../types/tarkov'

export const GRID_COLS = 5
export const GRID_ROWS = 4
export const GRID_AREA = GRID_COLS * GRID_ROWS // 20 slots

export interface BackpackPlacement {
  itemId: string
  x: number
  y: number
  width: number
  height: number
  rotated: boolean
}

export interface BackpackSolution {
  optimalValue: number
  optimalPlacements: BackpackPlacement[]
  optimalMask: number
  usedSlots: number
  solveTimeMs: number
  nodesVisited: number
}

export type TetrisRankCode = 'S' | 'A' | 'B' | 'C'
export type TetrisRankTitle = 'CHAD' | 'PMC' | 'SCAV' | 'TIMMY'

export interface TetrisRank {
  code: TetrisRankCode
  title: TetrisRankTitle
  label: string
}

/**
 * Returns the 20-bit occupancy mask for a rectangle placed at (x, y) with size (width, height),
 * or 0 if out of bounds.
 */
export function getPlacementMask(
  x: number,
  y: number,
  width: number,
  height: number
): number {
  if (x < 0 || y < 0 || x + width > GRID_COLS || y + height > GRID_ROWS) {
    return 0
  }
  let mask = 0
  for (let row = y; row < y + height; row += 1) {
    const rowOffset = row * GRID_COLS
    for (let col = x; col < x + width; col += 1) {
      mask |= 1 << (rowOffset + col)
    }
  }
  return mask
}

export function canPlaceItem(
  usedMask: number,
  x: number,
  y: number,
  width: number,
  height: number
): boolean {
  const mask = getPlacementMask(x, y, width, height)
  return mask !== 0 && (usedMask & mask) === 0
}

export function buildOccupiedMask(placements: readonly BackpackPlacement[]): number {
  let mask = 0
  for (const p of placements) {
    mask |= getPlacementMask(p.x, p.y, p.width, p.height)
  }
  return mask
}

export function countMaskBits(mask: number): number {
  let n = mask >>> 0
  let count = 0
  while (n !== 0) {
    n &= n - 1
    count += 1
  }
  return count
}

/**
 * Generates a compact 5x4 Wordle-style backpack grid (🟩 filled, ⬛ empty).
 */
export function formatMaskEmojiGrid(mask: number): string {
  const rows: string[] = []
  for (let y = 0; y < GRID_ROWS; y += 1) {
    let row = ''
    for (let x = 0; x < GRID_COLS; x += 1) {
      const bit = 1 << (y * GRID_COLS + x)
      row += (mask & bit) !== 0 ? '🟩' : '⬛'
    }
    rows.push(row)
  }
  return rows.join('\n')
}

export const TETRIS_WIN_EFFICIENCY = 70

export function getTetrisRank(efficiency: number): TetrisRank {
  if (efficiency >= 95) return { code: 'S', title: 'CHAD', label: 'S - CHAD' }
  if (efficiency >= 85) return { code: 'A', title: 'PMC', label: 'A - PMC' }
  if (efficiency >= 70) return { code: 'B', title: 'SCAV', label: 'B - SCAV' }
  return { code: 'C', title: 'TIMMY', label: 'C - TIMMY' }
}

export interface BackpackEvaluation {
  playerValue: number
  optimalValue: number
  efficiency: number
  rank: TetrisRank
  usedSlots: number
  occupiedMask: number
  emojiGrid: string
  won: boolean
}

export function evaluateBackpack(
  placements: readonly BackpackPlacement[],
  items: readonly FleaItem[],
  solution: BackpackSolution
): BackpackEvaluation {
  const itemById = new Map(items.map((item) => [item.id, item]))
  let playerValue = 0
  let mask = 0
  const seen = new Set<string>()

  for (const p of placements) {
    const item = itemById.get(p.itemId)
    if (!item || seen.has(p.itemId)) continue
    const expectedW = p.rotated ? item.height : item.width
    const expectedH = p.rotated ? item.width : item.height
    if (p.width !== expectedW || p.height !== expectedH) continue
    const pMask = getPlacementMask(p.x, p.y, p.width, p.height)
    if (pMask === 0 || (mask & pMask) !== 0) continue
    seen.add(p.itemId)
    mask |= pMask
    playerValue += item.avg24hPrice
  }

  const optimalValue = solution.optimalValue
  const efficiency = optimalValue > 0 ? Math.round((playerValue / optimalValue) * 100) : 0
  const rank = getTetrisRank(efficiency)

  return {
    playerValue,
    optimalValue,
    efficiency,
    rank,
    usedSlots: countMaskBits(mask),
    occupiedMask: mask,
    emojiGrid: formatMaskEmojiGrid(mask),
    won: efficiency >= TETRIS_WIN_EFFICIENCY,
  }
}

/**
 * Encodes backpack placements into a compact JSON string for localStorage persistence.
 */
export function encodeBackpackPlacements(placements: readonly BackpackPlacement[]): string {
  return JSON.stringify(
    placements.map((p) => [p.itemId, p.x, p.y, p.rotated ? 1 : 0])
  )
}

/**
 * Safely decodes persisted backpack placements against the current puzzle's items,
 * rejecting any tampered, out-of-bounds, overlapping, or unknown-item entries.
 */
export function decodeBackpackPlacements(
  raw: string | undefined,
  items: readonly FleaItem[]
): BackpackPlacement[] {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []

    const itemById = new Map(items.map((item) => [item.id, item]))
    const result: BackpackPlacement[] = []
    const seen = new Set<string>()
    let usedMask = 0

    for (const entry of parsed) {
      if (!Array.isArray(entry) || entry.length < 4) continue
      const [itemId, x, y, rotFlag] = entry
      if (
        typeof itemId !== 'string' ||
        typeof x !== 'number' ||
        typeof y !== 'number' ||
        !Number.isInteger(x) ||
        !Number.isInteger(y)
      ) {
        continue
      }
      const item = itemById.get(itemId)
      if (!item || seen.has(itemId)) continue
      const rotated = Boolean(rotFlag) && item.width !== item.height
      const width = rotated ? item.height : item.width
      const height = rotated ? item.width : item.height
      const mask = getPlacementMask(x, y, width, height)
      if (mask === 0 || (usedMask & mask) !== 0) continue

      seen.add(itemId)
      usedMask |= mask
      result.push({ itemId, x, y, width, height, rotated })
    }

    return result
  } catch {
    return []
  }
}

interface PrecomputedPlacement {
  x: number
  y: number
  width: number
  height: number
  rotated: boolean
  mask: number
}

interface MultiItem {
  item: FleaItem
  area: number
  price: number
  density: number
  shapeKey: string
  placements: PrecomputedPlacement[]
}

interface ShapeGroup {
  shapeKey: string
  area: number
  placements: PrecomputedPlacement[]
  items: MultiItem[]
}

function getCanonicalShapeKey(width: number, height: number): string {
  const minSide = Math.min(width, height)
  const maxSide = Math.max(width, height)
  return `${minSide}x${maxSide}`
}

function buildPlacementsForItem(item: FleaItem): PrecomputedPlacement[] {
  const orientations: Array<{ width: number; height: number; rotated: boolean }> = [
    { width: item.width, height: item.height, rotated: false },
  ]
  if (item.width !== item.height) {
    orientations.push({ width: item.height, height: item.width, rotated: true })
  }

  const placements: PrecomputedPlacement[] = []
  for (const o of orientations) {
    for (let y = 0; y <= GRID_ROWS - o.height; y += 1) {
      for (let x = 0; x <= GRID_COLS - o.width; x += 1) {
        const mask = getPlacementMask(x, y, o.width, o.height)
        if (mask !== 0) {
          placements.push({
            x,
            y,
            width: o.width,
            height: o.height,
            rotated: o.rotated,
            mask,
          })
        }
      }
    }
  }
  return placements
}

function packMultiSubset(subset: readonly MultiItem[]): BackpackPlacement[] | null {
  if (subset.length === 0) return []

  // Group items with identical canonical dimensions so we never test duplicate permutations.
  const groupMap = new Map<string, ShapeGroup>()
  for (const entry of subset) {
    const existing = groupMap.get(entry.shapeKey)
    if (existing) {
      existing.items.push(entry)
    } else {
      groupMap.set(entry.shapeKey, {
        shapeKey: entry.shapeKey,
        area: entry.area,
        placements: entry.placements,
        items: [entry],
      })
    }
  }

  // Place largest shapes first, breaking ties by fewest legal placements (most constrained first).
  const groups = [...groupMap.values()].sort(
    (a, b) => b.area - a.area || a.placements.length - b.placements.length
  )

  const chosen: BackpackPlacement[] = []
  const failedMasks = new Set<number>()

  const search = (
    groupIdx: number,
    inGroupIdx: number,
    minPosIdx: number,
    usedMask: number
  ): boolean => {
    if (groupIdx >= groups.length) return true

    // Memoize exact failed mask states at group boundaries.
    const stateKey = inGroupIdx === 0 ? usedMask * 32 + groupIdx : -1
    if (stateKey !== -1 && failedMasks.has(stateKey)) return false

    const group = groups[groupIdx]
    const placements = group.placements
    const entry = group.items[inGroupIdx]
    const remainingInGroup = group.items.length - inGroupIdx - 1
    const isLastInGroup = remainingInGroup === 0
    const nextGroupIdx = isLastInGroup ? groupIdx + 1 : groupIdx
    const nextInGroupIdx = isLastInGroup ? 0 : inGroupIdx + 1

    const limit = placements.length - remainingInGroup
    for (let pi = minPosIdx; pi < limit; pi += 1) {
      const p = placements[pi]
      if ((usedMask & p.mask) !== 0) continue

      // Note: preserve the item's native rotation flag (it may be rotated relative to the first item in the group).
      const rotated = p.width !== entry.item.width || p.height !== entry.item.height
      chosen.push({
        itemId: entry.item.id,
        x: p.x,
        y: p.y,
        width: p.width,
        height: p.height,
        rotated,
      })

      const nextMinPos = isLastInGroup ? 0 : pi + 1
      if (search(nextGroupIdx, nextInGroupIdx, nextMinPos, usedMask | p.mask)) {
        return true
      }

      chosen.pop()
    }

    if (stateKey !== -1) failedMasks.add(stateKey)
    return false
  }

  return search(0, 0, 0, 0) ? chosen : null
}

/**
 * Exact two-phase branch-and-bound 2D bin-packing solver with 90° rotation for a 5x4 backpack.
 *
 * Because objective value depends only on the chosen *subset* of items (not their positions):
 * 1. Factors out 1x1 items (they always fill any leftover empty slots in descending price order).
 * 2. Explores feasible-area subsets of multi-slot items ordered by exact total value descending
 *    (or branch-and-bound if >12 multi-slot items are supplied), pruning duplicates via value ordering.
 * 3. Runs a symmetry-reduced, memoized 2D bitmask feasibility packer on the highest-value subsets;
 *    the very first feasible subset is guaranteed mathematically optimal.
 */
export function solveOptimalBackpack(items: readonly FleaItem[]): BackpackSolution {
  const startMs = typeof performance !== 'undefined' ? performance.now() : Date.now()

  const multiItems: MultiItem[] = []
  const unitItems: FleaItem[] = []
  const placementsByShape = new Map<string, PrecomputedPlacement[]>()

  for (const item of items) {
    const area = item.width * item.height
    if (area <= 0 || area > GRID_AREA) continue
    if (area === 1) {
      unitItems.push(item)
      continue
    }
    const shapeKey = getCanonicalShapeKey(item.width, item.height)
    let placements = placementsByShape.get(shapeKey)
    if (!placements) {
      placements = buildPlacementsForItem(item)
      placementsByShape.set(shapeKey, placements)
    }
    if (placements.length === 0) continue
    multiItems.push({
      item,
      area,
      price: item.avg24hPrice,
      density: item.avg24hPrice / area,
      shapeKey,
      placements,
    })
  }

  multiItems.sort((a, b) => {
    const diff = b.density - a.density
    if (diff !== 0) return diff
    if (b.price !== a.price) return b.price - a.price
    if (b.area !== a.area) return b.area - a.area
    return a.item.id.localeCompare(b.item.id)
  })
  unitItems.sort((a, b) => b.avg24hPrice - a.avg24hPrice || a.id.localeCompare(b.id))

  // Prefix sums for optimal selection of top k 1x1 items in O(1).
  const unitPrefixSum = new Array<number>(unitItems.length + 1).fill(0)
  for (let i = 0; i < unitItems.length; i += 1) {
    unitPrefixSum[i + 1] = unitPrefixSum[i] + unitItems[i].avg24hPrice
  }

  const multiLen = multiItems.length
  const unitLen = unitItems.length

  let bestValue = -1
  let bestUnitCount = 0
  let bestMultiPlacements: BackpackPlacement[] = []
  let nodesVisited = 0

  if (multiLen <= 12) {
    // Collect all feasible-area subsets (at most 2^12 = 4096, typically <= 512 for 28-36 total slots).
    interface CandidateSubset {
      bitmask: number
      area: number
      unitCount: number
      totalValue: number
    }

    const candidates: CandidateSubset[] = []

    const enumerate = (idx: number, subsetMask: number, areaUsed: number, valueSum: number) => {
      nodesVisited += 1
      if (idx === multiLen) {
        const rem = GRID_AREA - areaUsed
        const takeUnits = rem < unitLen ? rem : unitLen
        candidates.push({
          bitmask: subsetMask,
          area: areaUsed,
          unitCount: takeUnits,
          totalValue: valueSum + unitPrefixSum[takeUnits],
        })
        return
      }

      const entry = multiItems[idx]
      if (areaUsed + entry.area <= GRID_AREA) {
        enumerate(idx + 1, subsetMask | (1 << idx), areaUsed + entry.area, valueSum + entry.price)
      }
      enumerate(idx + 1, subsetMask, areaUsed, valueSum)
    }

    enumerate(0, 0, 0, 0)

    candidates.sort(
      (a, b) =>
        b.totalValue - a.totalValue ||
        b.area - a.area ||
        a.bitmask - b.bitmask
    )

    for (let i = 0; i < candidates.length; i += 1) {
      const cand = candidates[i]
      const subset: MultiItem[] = []
      for (let bit = 0; bit < multiLen; bit += 1) {
        if ((cand.bitmask & (1 << bit)) !== 0) {
          subset.push(multiItems[bit])
        }
      }

      const packed = packMultiSubset(subset)
      if (packed !== null) {
        bestValue = cand.totalValue
        bestUnitCount = cand.unitCount
        bestMultiPlacements = packed
        break
      }
    }
  } else {
    // Admissible fractional knapsack upper bound fallback for large item counts (>12 multi-slot items).
    const computeUpperBound = (startIdx: number, remSlots: number): number => {
      if (remSlots <= 0) return 0
      let cap = remSlots
      let mi = startIdx
      let ui = 0
      let bound = 0

      while (cap > 0) {
        while (mi < multiLen && multiItems[mi].area > remSlots) {
          mi += 1
        }
        const hasMulti = mi < multiLen
        const hasUnit = ui < unitLen
        if (!hasMulti && !hasUnit) break

        const multiDensity = hasMulti ? multiItems[mi].density : -1
        const unitDensity = hasUnit ? unitItems[ui].avg24hPrice : -1

        if (unitDensity >= multiDensity) {
          bound += unitDensity
          ui += 1
          cap -= 1
        } else {
          const m = multiItems[mi]
          if (m.area <= cap) {
            bound += m.price
            cap -= m.area
            mi += 1
          } else {
            bound += m.density * cap
            cap = 0
          }
        }
      }

      return Math.floor(bound + 1e-6)
    }

    const activeSubset: MultiItem[] = []

    const branch = (idx: number, remSlots: number, currentValue: number) => {
      nodesVisited += 1

      const takeUnits = remSlots < unitLen ? remSlots : unitLen
      const totalWithUnits = currentValue + unitPrefixSum[takeUnits]
      if (totalWithUnits > bestValue) {
        const packed = packMultiSubset(activeSubset)
        if (packed !== null) {
          bestValue = totalWithUnits
          bestUnitCount = takeUnits
          bestMultiPlacements = packed
        }
      }

      if (idx >= multiLen || remSlots <= 0) return
      if (currentValue + computeUpperBound(idx, remSlots) <= bestValue) return

      const entry = multiItems[idx]
      if (entry.area <= remSlots) {
        activeSubset.push(entry)
        branch(idx + 1, remSlots - entry.area, currentValue + entry.price)
        activeSubset.pop()
      }

      if (currentValue + computeUpperBound(idx + 1, remSlots) > bestValue) {
        branch(idx + 1, remSlots, currentValue)
      }
    }

    branch(0, GRID_AREA, 0)
  }

  // Place the optimal 1x1 items into the first available empty cells of the winning mask.
  const finalPlacements = bestMultiPlacements.slice()
  let finalMask = buildOccupiedMask(bestMultiPlacements)
  let placedUnits = 0
  for (let y = 0; y < GRID_ROWS && placedUnits < bestUnitCount; y += 1) {
    for (let x = 0; x < GRID_COLS && placedUnits < bestUnitCount; x += 1) {
      const bit = 1 << (y * GRID_COLS + x)
      if ((finalMask & bit) === 0) {
        const unit = unitItems[placedUnits]
        finalPlacements.push({
          itemId: unit.id,
          x,
          y,
          width: 1,
          height: 1,
          rotated: false,
        })
        finalMask |= bit
        placedUnits += 1
      }
    }
  }

  const endMs = typeof performance !== 'undefined' ? performance.now() : Date.now()

  return {
    optimalValue: Math.max(0, bestValue),
    optimalPlacements: finalPlacements,
    optimalMask: finalMask,
    usedSlots: countMaskBits(finalMask),
    solveTimeMs: Math.round((endMs - startMs) * 100) / 100,
    nodesVisited,
  }
}
