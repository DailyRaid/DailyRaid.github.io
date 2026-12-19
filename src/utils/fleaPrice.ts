export const MAX_FLEA_ATTEMPTS = 6
export const FLEA_WIN_THRESHOLD = 0.05 // Within 5% wins
export const FLEA_CLOSE_THRESHOLD = 0.2 // Within 20% is yellow / close

export type FleaDirection = 'higher' | 'lower' | 'exact'
export type FleaProximity = 'win' | 'close' | 'far'

export interface FleaGuessResult {
  guess: number
  diff: number
  percentOff: number // 0..∞ (e.g., 0.12 = 12% off)
  direction: FleaDirection
  proximity: FleaProximity
}

const rubNumberFormatter = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 0,
})

/**
 * Formats an integer rouble value with thousands separators (e.g. `45,000`).
 */
export function formatRub(value: number): string {
  return rubNumberFormatter.format(Math.round(value))
}

/**
 * Parses a user-entered formatted price string (e.g. `"45,000"`, `"₽ 45 000"`)
 * into a positive integer, or returns `null` when empty/invalid.
 */
export function parseRubInput(raw: string): number | null {
  const digits = raw.replace(/\D+/g, '')
  if (!digits) return null
  const parsed = Number.parseInt(digits, 10)
  if (!Number.isFinite(parsed) || parsed <= 0) return null
  return Math.min(parsed, 999_999_999)
}

/**
 * Formats a raw text input string with commas while typing.
 */
export function formatRubInput(raw: string): string {
  const parsed = parseRubInput(raw)
  return parsed === null ? '' : formatRub(parsed)
}

/**
 * Adjusts a price input by a delta, clamping to a minimum of 1 rouble.
 */
export function adjustRubValue(current: number | null, delta: number): number {
  const base = current ?? 0
  return Math.min(999_999_999, Math.max(1, base + delta))
}

/**
 * Evaluates a guessed flea market price against the target `avg24hPrice`.
 */
export function evaluateFleaGuess(guess: number, actual: number): FleaGuessResult {
  const diff = guess - actual
  const percentOff = actual > 0 ? Math.abs(diff) / actual : 0

  const direction: FleaDirection =
    diff < 0 ? 'higher' : diff > 0 ? 'lower' : 'exact'

  const proximity: FleaProximity =
    percentOff <= FLEA_WIN_THRESHOLD
      ? 'win'
      : percentOff <= FLEA_CLOSE_THRESHOLD
        ? 'close'
        : 'far'

  return {
    guess,
    diff,
    percentOff,
    direction,
    proximity,
  }
}

/**
 * Builds the emoji rows for Flea Price guesses.
 */
export function buildFleaEmojiGrid(results: readonly FleaGuessResult[]): string {
  return results
    .map((r) => {
      const color = r.proximity === 'win' ? '🟩' : r.proximity === 'close' ? '🟨' : '🟥'
      const arrow = r.direction === 'higher' ? '⬆️' : r.direction === 'lower' ? '⬇️' : '🎯'
      return `${color}${arrow}`
    })
    .join('\n')
}

/**
 * Builds a compact emoji share grid for completed Flea Price rounds.
 */
export function buildFleaShareText(
  dayNumber: number,
  results: readonly FleaGuessResult[],
  won: boolean,
  isEndless: boolean
): string {
  const header = isEndless
    ? `DAILYRAID · Flea Price (Endless) ${won ? results.length : 'X'}/${MAX_FLEA_ATTEMPTS}`
    : `DAILYRAID #${dayNumber} · Flea Price ${won ? results.length : 'X'}/${MAX_FLEA_ATTEMPTS}`

  return `${header}\n${buildFleaEmojiGrid(results)}`
}
