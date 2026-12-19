import { useState } from 'react'
import {
  HINT_UNLOCK_WRONG_COUNT,
  type CellMatch,
  type CompareDirection,
} from '../utils/attributeMatch'

interface AttributeCellProps {
  match: CellMatch
  value: string
  direction?: CompareDirection
  delayMs?: number
  animate?: boolean
  mono?: boolean
}

const MATCH_STYLES: Record<CellMatch, string> = {
  exact: 'bg-eft-correct-bg border-eft-correct text-eft-text',
  close: 'bg-eft-partial-bg border-eft-partial text-eft-text',
  wrong: 'bg-eft-wrong-bg border-eft-wrong/85 text-eft-text',
}

export function AttributeCell({
  match,
  value,
  direction = 'exact',
  delayMs = 0,
  animate = false,
  mono = false,
}: AttributeCellProps) {
  return (
    <div
      className={`min-h-[68px] rounded-sm border px-2 py-2 flex flex-col items-center justify-center text-center leading-tight ${
        MATCH_STYLES[match]
      } ${animate ? 'flip-tile' : ''}`}
      style={animate ? { animationDelay: `${delayMs}ms` } : undefined}
    >
      <span
        className={`text-xs sm:text-[13px] font-semibold break-words ${
          mono ? 'stat-mono' : ''
        }`}
      >
        {value}
      </span>

      {direction !== 'exact' && (
        <span
          className={`mt-1 inline-flex items-center gap-0.5 stat-mono text-[11px] font-bold uppercase tracking-wider ${
            match === 'close' ? 'text-eft-partial' : 'text-eft-accent-bright'
          }`}
          aria-label={direction === 'higher' ? 'Target is higher' : 'Target is lower'}
        >
          <span aria-hidden="true">{direction === 'higher' ? '↑' : '↓'}</span>
          <span className="text-[9px]">{direction === 'higher' ? 'HIGHER' : 'LOWER'}</span>
        </span>
      )}
    </div>
  )
}

interface HintPanelProps {
  wrongCount: number
  isFinished: boolean
  iconLink: string
  shortName: string
  hintSubtitle: string
}

export function HintPanel({
  wrongCount,
  isFinished,
  iconLink,
  shortName,
  hintSubtitle,
}: HintPanelProps) {
  const [revealed, setRevealed] = useState(false)
  const unlocked = wrongCount >= HINT_UNLOCK_WRONG_COUNT
  const remaining = Math.max(0, HINT_UNLOCK_WRONG_COUNT - wrongCount)
  const firstChar = shortName.trim().charAt(0).toUpperCase() || '?'

  if (isFinished) return null

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-mono text-eft-text-secondary">
          <span className="uppercase tracking-wider text-eft-text-muted">Legend:</span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-[2px] bg-eft-correct" /> Exact
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-[2px] bg-eft-partial" /> Close
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-[2px] bg-eft-wrong" /> Miss
          </span>
        </div>

        <button
          type="button"
          disabled={!unlocked}
          onClick={() => setRevealed((prev) => !prev)}
          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-sm border font-mono text-[11px] uppercase tracking-wider transition-colors ${
            unlocked
              ? 'border-eft-border-accent bg-eft-accent-muted text-eft-accent-bright hover:bg-eft-accent/25 cursor-pointer'
              : 'border-eft-border bg-eft-bg-deep text-eft-text-muted cursor-not-allowed'
          }`}
        >
          <span aria-hidden="true">{unlocked ? '◈' : '🔒'}</span>
          {unlocked
            ? revealed
              ? 'Hide Hint'
              : 'Reveal Hint'
            : `Hint (${wrongCount}/${HINT_UNLOCK_WRONG_COUNT} · ${remaining} more)`}
        </button>
      </div>

      {unlocked && revealed && (
        <div className="rounded-sm border border-eft-border-accent bg-eft-bg-deep/90 p-4 flex flex-col sm:flex-row items-center gap-4">
          <div className="h-20 w-36 shrink-0 rounded-sm border border-eft-border bg-eft-card flex items-center justify-center p-2 overflow-hidden">
            <img
              src={iconLink}
              alt="Target silhouette hint"
              className="max-h-full max-w-full object-contain select-none pointer-events-none"
              style={{
                filter:
                  'brightness(0) invert(0.82) sepia(0.25) saturate(0.8) drop-shadow(0 0 6px rgba(154, 136, 102, 0.35))',
                opacity: 0.72,
              }}
              draggable={false}
            />
          </div>
          <div className="text-center sm:text-left space-y-1">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-eft-accent">
              Tactical Recon Hint Unlocked
            </p>
            <p className="text-sm text-eft-text">
              Short name starts with{' '}
              <span className="stat-mono font-bold text-eft-accent-bright px-1.5 py-0.5 rounded-[2px] border border-eft-border-accent bg-eft-accent-muted">
                {firstChar}
              </span>
            </p>
            <p className="font-mono text-[11px] text-eft-text-muted">{hintSubtitle}</p>
          </div>
        </div>
      )}
    </div>
  )
}
