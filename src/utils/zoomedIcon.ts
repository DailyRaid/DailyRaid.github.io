import { hashString, mulberry32 } from './dailySeed'

export const MAX_ZOOMED_ATTEMPTS = 5

export const ZOOM_LEVELS = [4, 3, 2.2, 1.5, 1] as const

export const FILTER_LEVELS = [
  'grayscale(85%) blur(2.5px)',
  'grayscale(65%) blur(1.8px)',
  'grayscale(45%) blur(1.1px)',
  'none',
  'none',
] as const

export interface CropPoint {
  x: number // percentage 0..100
  y: number // percentage 0..100
}

export interface ZoomStage {
  stageIndex: number
  zoom: number
  zoomPercent: number
  filter: string
  filterActive: boolean
}

/**
 * Generates a deterministic focal point inside [28%, 72%] of the icon frame
 * so every player sees the exact same cropped region for a given item ID.
 */
export function getDeterministicCropPoint(itemId: string): CropPoint {
  const rng = mulberry32(hashString(`zoom-crop:${itemId}`))
  rng()
  const x = Math.round(28 + rng() * 44)
  const y = Math.round(28 + rng() * 44)
  return { x, y }
}

/**
 * Returns zoom scale and CSS filter for the current number of wrong guesses.
 * Progresses 400% -> 300% -> 220% -> 150% -> 100%, removing the filter at guess 4
 * (or immediately once the round finishes).
 */
export function getZoomStage(wrongCount: number, isFinished: boolean): ZoomStage {
  const stageIndex = isFinished
    ? ZOOM_LEVELS.length - 1
    : Math.max(0, Math.min(wrongCount, ZOOM_LEVELS.length - 1))
  const zoom = ZOOM_LEVELS[stageIndex]
  const filter = FILTER_LEVELS[stageIndex]
  return {
    stageIndex,
    zoom,
    zoomPercent: Math.round(zoom * 100),
    filter,
    filterActive: filter !== 'none',
  }
}

/**
 * Builds the emoji row for Zoomed Icon mode.
 */
export function buildZoomedEmojiGrid(guesses: readonly string[], targetId: string): string {
  return guesses.map((id) => (id === targetId ? '🟩' : '🟥')).join('')
}
