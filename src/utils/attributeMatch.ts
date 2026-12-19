import type { Ammo, Weapon } from '../types/tarkov'

export type CellMatch = 'exact' | 'close' | 'wrong'
export type CompareDirection = 'higher' | 'lower' | 'exact'

export interface NumericCellResult {
  match: CellMatch
  direction: CompareDirection
}

export const MAX_WEAPON_ATTEMPTS = 8
export const MAX_AMMO_ATTEMPTS = 8
export const HINT_UNLOCK_WRONG_COUNT = 4

export const NUMERIC_CLOSE_RATIO = 0.15 // 15% range for yellow "close" feedback

/**
 * Compares a guessed numeric stat against the target value.
 * `direction` points toward the target (`higher` when guess < target, `lower` when guess > target).
 */
export function compareNumeric(
  guess: number,
  target: number,
  closeRatio: number = NUMERIC_CLOSE_RATIO,
  epsilon: number = 0.0001
): NumericCellResult {
  const diff = guess - target
  if (Math.abs(diff) <= epsilon) {
    return { match: 'exact', direction: 'exact' }
  }
  const direction: CompareDirection = diff < 0 ? 'higher' : 'lower'
  const denominator = Math.max(Math.abs(target), 1e-6)
  const relDiff = Math.abs(diff) / denominator
  return {
    match: relDiff <= closeRatio ? 'close' : 'wrong',
    direction,
  }
}

export interface WeaponGuessEvaluation {
  weapon: Weapon
  isExactWeapon: boolean
  category: CellMatch
  caliber: CellMatch
  fireRate: NumericCellResult
  ergonomics: NumericCellResult
  weight: NumericCellResult
  slotSize: NumericCellResult
}

export function evaluateWeaponGuess(guess: Weapon, target: Weapon): WeaponGuessEvaluation {
  const guessArea = guess.width * guess.height
  const targetArea = target.width * target.height
  const exactSlots = guess.width === target.width && guess.height === target.height
  const slotDirection: CompareDirection =
    exactSlots || guessArea === targetArea
      ? 'exact'
      : guessArea < targetArea
        ? 'higher'
        : 'lower'

  // Slot size is close if total area matches (different shape), one dimension matches, or area is within 25%.
  const slotMatch: CellMatch = exactSlots
    ? 'exact'
    : guessArea === targetArea ||
        guess.width === target.width ||
        guess.height === target.height ||
        Math.abs(guessArea - targetArea) / Math.max(targetArea, 1) <= 0.25
      ? 'close'
      : 'wrong'

  return {
    weapon: guess,
    isExactWeapon: guess.id === target.id,
    category: guess.category === target.category ? 'exact' : 'wrong',
    caliber: guess.caliber === target.caliber ? 'exact' : 'wrong',
    fireRate: compareNumeric(guess.fireRate, target.fireRate, NUMERIC_CLOSE_RATIO, 0),
    ergonomics: compareNumeric(guess.ergonomics, target.ergonomics, NUMERIC_CLOSE_RATIO, 0),
    weight: compareNumeric(guess.weight, target.weight, NUMERIC_CLOSE_RATIO, 0.005),
    slotSize: { match: slotMatch, direction: slotDirection },
  }
}

export interface AmmoGuessEvaluation {
  ammo: Ammo
  isExactAmmo: boolean
  caliber: CellMatch
  damage: NumericCellResult
  penetrationPower: NumericCellResult
  armorDamage: NumericCellResult
  tracer: CellMatch
}

export function evaluateAmmoGuess(guess: Ammo, target: Ammo): AmmoGuessEvaluation {
  return {
    ammo: guess,
    isExactAmmo: guess.id === target.id,
    caliber: guess.caliber === target.caliber ? 'exact' : 'wrong',
    damage: compareNumeric(guess.damage, target.damage, NUMERIC_CLOSE_RATIO, 0),
    penetrationPower: compareNumeric(
      guess.penetrationPower,
      target.penetrationPower,
      NUMERIC_CLOSE_RATIO,
      0
    ),
    armorDamage: compareNumeric(guess.armorDamage, target.armorDamage, NUMERIC_CLOSE_RATIO, 0),
    tracer: guess.tracer === target.tracer ? 'exact' : 'wrong',
  }
}

function matchEmoji(match: CellMatch): string {
  return match === 'exact' ? '🟩' : match === 'close' ? '🟨' : '🟥'
}

export function buildWeaponEmojiGrid(
  evaluations: readonly WeaponGuessEvaluation[]
): string {
  return evaluations
    .map((ev) =>
      [
        matchEmoji(ev.category),
        matchEmoji(ev.caliber),
        matchEmoji(ev.fireRate.match),
        matchEmoji(ev.ergonomics.match),
        matchEmoji(ev.weight.match),
        matchEmoji(ev.slotSize.match),
      ].join('')
    )
    .join('\n')
}

export function buildWeaponShareText(
  dayNumber: number,
  evaluations: readonly WeaponGuessEvaluation[],
  won: boolean,
  isEndless: boolean
): string {
  const header = isEndless
    ? `DAILYRAID · Weapon (Endless) ${won ? evaluations.length : 'X'}/${MAX_WEAPON_ATTEMPTS}`
    : `DAILYRAID #${dayNumber} · Weapon ${won ? evaluations.length : 'X'}/${MAX_WEAPON_ATTEMPTS}`

  return `${header}\n${buildWeaponEmojiGrid(evaluations)}`
}

export function buildAmmoEmojiGrid(evaluations: readonly AmmoGuessEvaluation[]): string {
  return evaluations
    .map((ev) =>
      [
        matchEmoji(ev.caliber),
        matchEmoji(ev.damage.match),
        matchEmoji(ev.penetrationPower.match),
        matchEmoji(ev.armorDamage.match),
        matchEmoji(ev.tracer),
      ].join('')
    )
    .join('\n')
}

export function buildAmmoShareText(
  dayNumber: number,
  evaluations: readonly AmmoGuessEvaluation[],
  won: boolean,
  isEndless: boolean
): string {
  const header = isEndless
    ? `DAILYRAID · Ammo (Endless) ${won ? evaluations.length : 'X'}/${MAX_AMMO_ATTEMPTS}`
    : `DAILYRAID #${dayNumber} · Ammo ${won ? evaluations.length : 'X'}/${MAX_AMMO_ATTEMPTS}`

  return `${header}\n${buildAmmoEmojiGrid(evaluations)}`
}
