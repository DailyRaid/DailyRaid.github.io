export const SITE_URL = 'https://dailyraid.github.io/tarkovdle/'

export interface ViralShareOptions {
  modeLabel: string
  dayNumber: number
  utcDate?: string
  attemptsUsed: number
  maxAttempts: number
  won: boolean
  isEndless: boolean
  currentStreak: number
  emojiGrid: string
  scoreText?: string
  url?: string
}

export function getShareUrl(): string {
  return SITE_URL
}

/**
 * Formats a unified Wordle-style share block containing brand, mode name,
 * UTC date, score, current daily streak, emoji grid, and canonical site URL.
 */
export function buildViralShareText(options: ViralShareOptions): string {
  const score =
    options.scoreText ?? `${options.won ? options.attemptsUsed : 'X'}/${options.maxAttempts}`
  const datePart = !options.isEndless && options.utcDate ? ` (${options.utcDate})` : ''
  const header = options.isEndless
    ? `DAILYRAID · ${options.modeLabel} (Endless) ${score}`
    : `DAILYRAID #${options.dayNumber} · ${options.modeLabel}${datePart} ${score}`

  const lines = [header]
  if (!options.isEndless) {
    lines.push(`🔥 Streak: ${options.currentStreak}`)
  }
  if (options.emojiGrid.trim()) {
    lines.push('', options.emojiGrid.trim())
  }
  lines.push('', options.url ?? getShareUrl())
  return lines.join('\n')
}

/**
 * Copies text to the clipboard with a legacy fallback when navigator.clipboard is unavailable.
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Fall through to execCommand fallback.
  }

  try {
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.setAttribute('readonly', '')
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    document.body.appendChild(textarea)
    textarea.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(textarea)
    return ok
  } catch {
    return false
  }
}
