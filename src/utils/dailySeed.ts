import type { GameMode } from '../types/game'

const MS_PER_DAY = 86_400_000
const DAILY_EPOCH_UTC_MS = Date.UTC(2026, 0, 1) // 2026-01-01T00:00:00Z

/**
 * Returns the UTC calendar date formatted as `YYYY-MM-DD`.
 */
export function getUtcDateString(date: Date = new Date()): string {
  const year = date.getUTCFullYear()
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const day = String(date.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Returns the 1-based day number since 2026-01-01 UTC for display and share cards.
 */
export function getDailyNumber(utcDate: string = getUtcDateString()): number {
  const [year, month, day] = utcDate.split('-').map(Number)
  const dateMs = Date.UTC(year, (month ?? 1) - 1, day ?? 1)
  return Math.max(1, Math.floor((dateMs - DAILY_EPOCH_UTC_MS) / MS_PER_DAY) + 1)
}

/**
 * Deterministic 32-bit FNV-1a string hash.
 */
export function hashString(input: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return hash >>> 0
}

/**
 * Deterministic Mulberry32 PRNG returning floats in [0, 1).
 */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296
  }
}

/**
 * Creates a deterministic PRNG seeded by `YYYY-MM-DD:mode`.
 */
export function createSeededRng(utcDate: string, mode: GameMode): () => number {
  const seed = hashString(`${utcDate}:${mode}`)
  return mulberry32(seed)
}

/**
 * Deterministically picks an array index for a given UTC date and mode.
 */
export function getDailyIndex(poolLength: number, utcDate: string, mode: GameMode): number {
  if (poolLength <= 0) {
    throw new Error(`Cannot select daily target from empty pool for mode "${mode}"`)
  }
  const rng = createSeededRng(utcDate, mode)
  // Advance once so closely related seed hashes spread evenly across the pool.
  rng()
  return Math.floor(rng() * poolLength)
}

/**
 * Returns the deterministic daily target item shared worldwide for the given UTC date and mode.
 */
export function getDailyTarget<T>(
  pool: readonly T[],
  mode: GameMode,
  utcDate: string = getUtcDateString()
): T {
  const index = getDailyIndex(pool.length, utcDate, mode)
  return pool[index]
}

/**
 * Picks a random target item for Endless mode, avoiding the immediately previous item when possible.
 */
export function getRandomTarget<T extends { id: string }>(
  pool: readonly T[],
  excludeId?: string | null
): T {
  if (pool.length === 0) {
    throw new Error('Cannot select random target from empty pool')
  }
  if (pool.length === 1 || !excludeId) {
    return pool[Math.floor(Math.random() * pool.length)]
  }
  const filtered = pool.filter((item) => item.id !== excludeId)
  const source = filtered.length > 0 ? filtered : pool
  return source[Math.floor(Math.random() * source.length)]
}

/**
 * Returns milliseconds remaining until the next 00:00:00 UTC rollover.
 */
export function getMsUntilNextUtcMidnight(now: Date = new Date()): number {
  const nextMidnightMs = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate() + 1,
    0,
    0,
    0,
    0
  )
  return Math.max(0, nextMidnightMs - now.getTime())
}

/**
 * Formats a millisecond duration as `HH:MM:SS`.
 */
export function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000))
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':')
}
