import { useEffect } from 'react'
import { useLang } from '../i18n/LanguageContext'
import type { GameMode, ModeStats } from '../types/game'
import {
  ArrowRightIcon,
  AwardIcon,
  CloseIcon,
  FlameIcon,
  RefreshIcon,
  ShareIcon,
  TrophyIcon,
} from './Icons'

export interface CompletedResultData {
  mode: GameMode
  modeLabel: string
  won: boolean
  attemptsUsed: number
  maxAttempts: number
  answerName: string
  answerLabel?: string
  answerSubtext?: string
  answerImage: string
  emojiGrid: string
  shareText: string
  scoreBadge?: string
}

interface ResultModalProps {
  open: boolean
  result: CompletedResultData | null
  stats: ModeStats
  dayNumber: number
  countdown: string
  isEndless: boolean
  nextUnfinishedModeLabel?: string | null
  nextEndlessLabel?: string
  onClose: () => void
  onShare: (shareText: string) => void
  onNextUnfinished?: () => void
  onNextEndless?: () => void
}

export function ResultModal({
  open,
  result,
  stats,
  dayNumber,
  countdown,
  isEndless,
  nextUnfinishedModeLabel,
  nextEndlessLabel = 'Play Next Round',
  onClose,
  onShare,
  onNextUnfinished,
  onNextEndless,
}: ResultModalProps) {
  const { t } = useLang()

  useEffect(() => {
    if (!open) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  if (!open || !result) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80"
      role="dialog"
      aria-modal="true"
      aria-labelledby="result-modal-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="relative w-full max-w-md rounded-sm border border-eft-border-strong bg-eft-card overflow-hidden">
        {/* Top accent bar */}
        <div
          className={`h-1 w-full ${result.won ? 'bg-eft-correct' : 'bg-eft-wrong'}`}
        />

        <button
          type="button"
          onClick={onClose}
          aria-label={t.modal.closeAria}
          className="absolute top-3.5 right-3.5 p-1.5 rounded-sm text-eft-text-muted hover:text-eft-text hover:bg-eft-card-elevated transition-colors cursor-pointer"
        >
          <CloseIcon className="w-4 h-4" />
        </button>

        <div className="p-5 sm:p-6 space-y-5">
          {/* Header */}
          <div className="pr-8 space-y-1">
            <p
              className={`font-mono text-[11px] uppercase tracking-[0.22em] font-semibold ${
                result.won ? 'text-eft-correct' : 'text-eft-wrong'
              }`}
            >
              {result.won ? t.modal.cleared : t.modal.failed}
            </p>
            <h2
              id="result-modal-title"
              className="font-display font-bold text-2xl sm:text-3xl uppercase tracking-wide text-eft-text leading-tight"
            >
              {result.modeLabel}
            </h2>
            <p className="font-mono text-[11px] text-eft-text-muted uppercase tracking-wider">
              {isEndless ? t.modal.endlessTag : t.modal.dailyTag(dayNumber)} ·{' '}
              <span className="stat-mono text-eft-text-secondary">
                {result.scoreBadge ??
                  t.modal.guessesBadge(
                    result.won ? String(result.attemptsUsed) : 'X',
                    result.maxAttempts
                  )}
              </span>
            </p>
          </div>

          {/* Answer + image showcase */}
          <div className="rounded-sm border border-eft-border-accent bg-eft-bg-deep p-3.5 flex items-center gap-4">
            <div className="h-16 w-20 shrink-0 rounded-sm border border-eft-border bg-eft-card flex items-center justify-center p-1.5">
              <img
                src={result.answerImage}
                alt={result.answerName}
                width={80}
                height={64}
                loading="lazy"
                decoding="async"
                className="max-h-full max-w-full object-contain"
              />
            </div>
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-eft-accent">
                {result.answerLabel ?? t.modal.answer}
              </p>
              <p className="font-display font-bold text-xl text-eft-text leading-tight truncate">
                {result.answerName}
              </p>
              {result.answerSubtext && (
                <p className="stat-mono text-xs text-eft-text-secondary truncate">
                  {result.answerSubtext}
                </p>
              )}
            </div>
          </div>

          {/* Streak & stats */}
          {isEndless ? (
            <div className="rounded-sm border border-eft-border bg-eft-bg-deep px-3.5 py-2.5 text-center font-mono text-xs text-eft-text-secondary">
              {t.modal.endlessNote}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-sm border border-eft-border bg-eft-bg-deep px-3 py-2 text-center">
                <div className="flex items-center justify-center gap-1 text-[10px] font-mono uppercase tracking-wider text-eft-text-muted">
                  <FlameIcon className="w-3 h-3 text-eft-accent" />
                  {t.stats.streak}
                </div>
                <p className="stat-mono text-xl font-bold text-eft-text mt-0.5">
                  {stats.currentStreak}
                </p>
              </div>
              <div className="rounded-sm border border-eft-border bg-eft-bg-deep px-3 py-2 text-center">
                <div className="flex items-center justify-center gap-1 text-[10px] font-mono uppercase tracking-wider text-eft-text-muted">
                  <AwardIcon className="w-3 h-3 text-eft-accent" />
                  {t.stats.max}
                </div>
                <p className="stat-mono text-xl font-bold text-eft-text mt-0.5">
                  {stats.maxStreak}
                </p>
              </div>
              <div className="rounded-sm border border-eft-border bg-eft-bg-deep px-3 py-2 text-center">
                <div className="flex items-center justify-center gap-1 text-[10px] font-mono uppercase tracking-wider text-eft-text-muted">
                  <TrophyIcon className="w-3 h-3 text-eft-accent" />
                  {t.stats.wins}
                </div>
                <p className="stat-mono text-xl font-bold text-eft-text mt-0.5">
                  {stats.totalWins}
                </p>
              </div>
            </div>
          )}

          {/* Emoji grid preview */}
          {result.emojiGrid && (
            <div className="rounded-sm border border-eft-border bg-eft-bg-deep p-3 text-center">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-eft-text-muted mb-1.5">
                {t.modal.shareGrid}
              </p>
              <pre className="font-sans text-base leading-snug whitespace-pre-wrap select-all">
                {result.emojiGrid}
              </pre>
            </div>
          )}

          {/* Actions */}
          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => onShare(result.shareText)}
              className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-sm border border-eft-border-accent bg-eft-accent-muted hover:bg-eft-accent/25 text-eft-accent-bright font-display font-bold text-base uppercase tracking-[0.12em] transition-colors cursor-pointer"
            >
              <ShareIcon className="w-4 h-4" />
              <span>{t.common.shareResult}</span>
            </button>

            {isEndless && onNextEndless && (
              <button
                type="button"
                onClick={() => {
                  onNextEndless()
                  onClose()
                }}
                className="w-full h-10 inline-flex items-center justify-center gap-2 rounded-sm border border-eft-border-strong bg-eft-card-elevated hover:bg-eft-olive-muted text-eft-text font-mono text-xs uppercase tracking-widest transition-colors cursor-pointer"
              >
                <RefreshIcon className="w-3.5 h-3.5" />
                <span>{nextEndlessLabel}</span>
              </button>
            )}

            {nextUnfinishedModeLabel && onNextUnfinished && (
              <button
                type="button"
                onClick={() => {
                  onNextUnfinished()
                  onClose()
                }}
                className="w-full h-10 inline-flex items-center justify-center gap-2 rounded-sm border border-eft-correct/70 bg-eft-correct-bg hover:bg-eft-correct/30 text-eft-text font-mono text-xs uppercase tracking-widest transition-colors cursor-pointer"
              >
                <span>{t.common.nextUnfinished(nextUnfinishedModeLabel)}</span>
                <ArrowRightIcon className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {!isEndless && (
            <p className="text-center font-mono text-[10px] uppercase tracking-[0.18em] text-eft-text-muted">
              {t.modal.nextReset} <span className="stat-mono text-eft-accent">{countdown}</span>{' '}
              {t.modal.utcSuffix}
            </p>
          )}
        </div>
      </div>
    </div>
  )
}
