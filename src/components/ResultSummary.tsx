import { useLang } from '../i18n/LanguageContext'
import type { ModeStats } from '../types/game'
import { ArrowRightIcon, ClockIcon, RefreshIcon, ShareIcon } from './Icons'

interface ResultSummaryProps {
  won: boolean
  attemptsUsed: number
  maxAttempts: number
  revealLabel: string
  revealValue: string
  revealSubtext?: string
  headline?: string
  shareText: string
  countdown: string
  isEndless: boolean
  stats: ModeStats
  nextButtonLabel?: string
  nextUnfinishedLabel?: string
  onNextUnfinished?: () => void
  onNextEndless?: () => void
  onShare?: (shareText: string) => void
  onOpenModal?: () => void
}

export function ResultSummary({
  won,
  attemptsUsed,
  maxAttempts,
  revealLabel,
  revealValue,
  revealSubtext,
  headline,
  shareText,
  countdown,
  isEndless,
  stats,
  nextButtonLabel = 'Next Random Target',
  nextUnfinishedLabel,
  onNextUnfinished,
  onNextEndless,
  onShare,
  onOpenModal,
}: ResultSummaryProps) {
  const { t } = useLang()
  return (
    <div
      role="status"
      aria-live="polite"
      className={`rounded-sm border p-5 sm:p-6 space-y-5 ${
        won
          ? 'bg-eft-correct-bg/70 border-eft-correct'
          : 'bg-eft-wrong-bg/70 border-eft-wrong'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="space-y-1">
          <p
            className={`font-mono text-[11px] uppercase tracking-[0.22em] font-semibold ${
              won ? 'text-eft-correct' : 'text-eft-wrong'
            }`}
          >
            {won ? t.modal.cleared : t.modal.failed}
          </p>
          <h3 className="font-display font-bold text-2xl sm:text-3xl uppercase tracking-wide text-eft-text">
            {headline ??
              (won
                ? t.modal.guessesBadge(String(attemptsUsed), maxAttempts)
                : t.modal.failed)}
          </h3>
        </div>

        <div className="rounded-sm bg-eft-bg-deep/90 border border-eft-border-strong px-4 py-2.5 sm:text-right shrink-0">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-eft-text-muted">
            {revealLabel}
          </p>
          <p className="stat-mono text-2xl font-bold text-eft-accent-bright mt-0.5">
            {revealValue}
          </p>
          {revealSubtext && (
            <p className="stat-mono text-[11px] text-eft-text-secondary mt-0.5">
              {revealSubtext}
            </p>
          )}
        </div>
      </div>

      <div className="pt-4 border-t border-eft-border/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        {isEndless ? (
          <p className="font-mono text-xs text-eft-text-secondary uppercase tracking-wider">
            {t.modal.endlessNote}
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-4 text-xs font-mono">
            <span className="text-eft-text-secondary">
              {t.stats.streak.toUpperCase()}{' '}
              <strong className="stat-mono text-eft-text font-semibold">
                {stats.currentStreak}
              </strong>
            </span>
            <span className="text-eft-text-secondary">
              {t.stats.max.toUpperCase()}{' '}
              <strong className="stat-mono text-eft-text font-semibold">
                {stats.maxStreak}
              </strong>
            </span>
            <span className="text-eft-text-secondary">
              {t.stats.wins.toUpperCase()}{' '}
              <strong className="stat-mono text-eft-text font-semibold">
                {stats.totalWins}
              </strong>
            </span>
            <span className="inline-flex items-center gap-1.5 text-eft-accent">
              <ClockIcon className="w-3.5 h-3.5" />
              <span className="stat-mono font-semibold">{countdown}</span>
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {onOpenModal && (
            <button
              type="button"
              onClick={onOpenModal}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-sm border border-eft-border-strong bg-eft-bg-deep hover:bg-eft-card-elevated text-eft-text-secondary hover:text-eft-text font-mono text-xs uppercase tracking-wider transition-colors cursor-pointer"
            >
              {t.common.summary}
            </button>
          )}

          {onShare && (
            <button
              type="button"
              onClick={() => onShare(shareText)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-sm border border-eft-border-accent bg-eft-accent-muted hover:bg-eft-accent/25 text-eft-accent-bright font-mono text-xs uppercase tracking-wider transition-colors cursor-pointer"
            >
              <ShareIcon className="w-3.5 h-3.5" />
              <span>{t.common.shareResult}</span>
            </button>
          )}

          {isEndless && onNextEndless && (
            <button
              type="button"
              onClick={onNextEndless}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-sm border border-eft-border-strong bg-eft-card-elevated hover:bg-eft-olive-muted text-eft-text font-mono text-xs uppercase tracking-wider transition-colors cursor-pointer"
            >
              <RefreshIcon className="w-3.5 h-3.5" />
              <span>{nextButtonLabel}</span>
            </button>
          )}

          {nextUnfinishedLabel && onNextUnfinished && (
            <button
              type="button"
              onClick={onNextUnfinished}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-sm border border-eft-correct/70 bg-eft-correct-bg hover:bg-eft-correct/30 text-eft-text font-mono text-xs uppercase tracking-wider transition-colors cursor-pointer"
            >
              <span>{t.common.nextMode(nextUnfinishedLabel)}</span>
              <ArrowRightIcon className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
