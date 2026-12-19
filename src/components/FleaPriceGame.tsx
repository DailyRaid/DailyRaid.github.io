import { useMemo, useState, type FormEvent } from 'react'
import { localizedCategory, localizedName, localizedShortName, useLang } from '../i18n/LanguageContext'
import type { GameStatus, ModeStats } from '../types/game'
import type { FleaItem } from '../types/tarkov'
import {
  MAX_FLEA_ATTEMPTS,
  adjustRubValue,
  buildFleaEmojiGrid,
  evaluateFleaGuess,
  formatRub,
  formatRubInput,
  parseRubInput,
  type FleaGuessResult,
} from '../utils/fleaPrice'
import { buildViralShareText } from '../utils/share'
import { ArrowDownIcon, ArrowUpIcon, CheckIcon } from './Icons'
import { ResultSummary } from './ResultSummary'

interface FleaPriceGameProps {
  target: FleaItem
  guesses: readonly string[]
  status: GameStatus
  stats: ModeStats
  dayNumber: number
  utcDate: string
  countdown: string
  isEndless: boolean
  nextUnfinishedLabel?: string
  onNextUnfinished?: () => void
  onSubmitGuess: (rawGuess: string) => void
  onComplete: (won: boolean) => void
  onNextEndless: () => void
  onShare: (shareText: string) => void
  onOpenModal: () => void
}

const QUICK_ADJUSTMENTS = [
  { label: '-100k', delta: -100_000 },
  { label: '-10k', delta: -10_000 },
  { label: '-1k', delta: -1_000 },
  { label: '+1k', delta: 1_000 },
  { label: '+10k', delta: 10_000 },
  { label: '+100k', delta: 100_000 },
] as const

function ProximityBadge({ result }: { result: FleaGuessResult }) {
  const { t } = useLang()
  if (result.proximity === 'win') {
    return (
      <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-sm border border-eft-correct bg-eft-correct-bg text-eft-correct font-mono text-[11px] font-bold uppercase tracking-wider min-w-[78px]">
        {t.flea.badgeWin}
      </span>
    )
  }
  if (result.proximity === 'close') {
    return (
      <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-sm border border-eft-partial bg-eft-partial-bg text-eft-partial font-mono text-[11px] font-bold uppercase tracking-wider min-w-[78px]">
        {t.flea.badgeClose}
      </span>
    )
  }
  return (
    <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-sm border border-eft-wrong bg-eft-wrong-bg text-eft-wrong font-mono text-[11px] font-bold uppercase tracking-wider min-w-[78px]">
      {t.flea.badgeFar}
    </span>
  )
}

function DirectionLabel({ result }: { result: FleaGuessResult }) {
  const { t } = useLang()
  if (result.direction === 'higher') {
    return (
      <span className="inline-flex items-center gap-1 font-mono text-xs uppercase tracking-wider text-eft-accent-bright">
        <ArrowUpIcon className="w-3.5 h-3.5" />
        <span>{t.common.higher}</span>
      </span>
    )
  }
  if (result.direction === 'lower') {
    return (
      <span className="inline-flex items-center gap-1 font-mono text-xs uppercase tracking-wider text-eft-info">
        <ArrowDownIcon className="w-3.5 h-3.5" />
        <span>{t.common.lower}</span>
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 font-mono text-xs uppercase tracking-wider text-eft-correct">
      <CheckIcon className="w-3.5 h-3.5" />
      <span>{t.common.exact}</span>
    </span>
  )
}

export function FleaPriceGame({
  target,
  guesses,
  status,
  stats,
  dayNumber,
  utcDate,
  countdown,
  isEndless,
  nextUnfinishedLabel,
  onNextUnfinished,
  onSubmitGuess,
  onComplete,
  onNextEndless,
  onShare,
  onOpenModal,
}: FleaPriceGameProps) {
  const { lang, t } = useLang()
  const [inputValue, setInputValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [imgFailed, setImgFailed] = useState(false)
  const targetName = localizedName(target, lang)
  const targetShort = localizedShortName(target, lang)
  const targetCategory = localizedCategory(target, lang)

  const results = useMemo<FleaGuessResult[]>(() => {
    return guesses
      .map((raw) => parseRubInput(raw))
      .filter((val): val is number => val !== null)
      .map((guess) => evaluateFleaGuess(guess, target.avg24hPrice))
  }, [guesses, target.avg24hPrice])

  const isFinished = status !== 'playing'
  const isWon = status === 'won'
  const attemptsLeft = Math.max(0, MAX_FLEA_ATTEMPTS - results.length)
  const parsedInput = parseRubInput(inputValue)

  const closestGuess = useMemo(() => {
    if (results.length === 0) return null
    return results.reduce((best, cur) =>
      cur.percentOff < best.percentOff ? cur : best
    )
  }, [results])

  const shareText = useMemo(
    () =>
      buildViralShareText({
        modeLabel: t.modes.flea.label,
        dayNumber,
        utcDate,
        attemptsUsed: results.length,
        maxAttempts: MAX_FLEA_ATTEMPTS,
        won: isWon,
        isEndless,
        currentStreak: stats.currentStreak,
        emojiGrid: buildFleaEmojiGrid(results),
        endlessLabel: t.share.endless,
        streakLabel: t.share.streak(stats.currentStreak),
      }),
    [t, dayNumber, utcDate, results, isWon, isEndless, stats.currentStreak]
  )

  const handleInputChange = (raw: string) => {
    setInputValue(formatRubInput(raw))
    if (error) setError(null)
  }

  const handleAdjust = (delta: number) => {
    const next = adjustRubValue(parsedInput, delta)
    setInputValue(formatRub(next))
    if (error) setError(null)
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (isFinished) return

    const value = parseRubInput(inputValue)
    if (value === null) {
      setError(t.flea.invalidPrice)
      return
    }

    const evaluation = evaluateFleaGuess(value, target.avg24hPrice)
    const nextAttemptCount = results.length + 1

    onSubmitGuess(String(value))
    setInputValue('')
    setError(null)

    if (evaluation.proximity === 'win') {
      onComplete(true)
    } else if (nextAttemptCount >= MAX_FLEA_ATTEMPTS) {
      onComplete(false)
    }
  }

  const slotIndices = Array.from({ length: MAX_FLEA_ATTEMPTS }, (_, idx) => idx)

  return (
    <div className="space-y-5">
      {/* Target item dossier */}
      <section className="tactical-card rounded-sm p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
          {/* Stash-styled icon slot */}
          <div className="relative h-28 w-28 sm:h-32 sm:w-32 shrink-0 rounded-sm border border-eft-border-strong bg-eft-bg-deep flex items-center justify-center p-2 overflow-hidden">
            <div
              className="pointer-events-none absolute inset-0 opacity-25"
              style={{
                backgroundImage:
                  'linear-gradient(to right, #414548 1px, transparent 1px), linear-gradient(to bottom, #414548 1px, transparent 1px)',
                backgroundSize: '16px 16px',
              }}
            />
            {imgFailed ? (
              <span className="relative font-mono text-xs uppercase tracking-widest text-eft-text-muted text-center px-2">
                {targetShort}
              </span>
            ) : (
              <img
                src={target.iconLink}
                alt={targetName}
                width={128}
                height={128}
                loading="lazy"
                decoding="async"
                onError={() => setImgFailed(true)}
                className="relative max-h-full max-w-full object-contain"
              />
            )}
          </div>

          {/* Item details */}
          <div className="flex-1 min-w-0 w-full text-center sm:text-left space-y-3">
            <div className="space-y-1">
              <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-eft-accent">
                {t.flea.eyebrow}
              </p>
              <h3 className="font-display font-bold text-2xl sm:text-3xl leading-tight text-eft-text">
                {targetName}
              </h3>
            </div>

            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
              <div className="px-3 py-1.5 rounded-sm bg-eft-bg-deep border border-eft-border text-xs font-mono">
                <span className="text-eft-text-muted uppercase tracking-wider mr-1.5">
                  {t.flea.category}
                </span>
                <span className="text-eft-text font-semibold">{targetCategory}</span>
              </div>

              <div className="px-3 py-1.5 rounded-sm bg-eft-bg-deep border border-eft-border text-xs font-mono">
                <span className="text-eft-text-muted uppercase tracking-wider mr-1.5">
                  {t.flea.weight}
                </span>
                <span className="stat-mono text-eft-text font-semibold">
                  {target.weight.toFixed(target.weight < 0.1 ? 3 : 2)} kg
                </span>
              </div>

              <div className="px-3 py-1.5 rounded-sm bg-eft-bg-deep border border-eft-border text-xs font-mono">
                <span className="text-eft-text-muted uppercase tracking-wider mr-1.5">
                  {t.common.triesLeft}
                </span>
                <span
                  className={`stat-mono font-semibold ${
                    attemptsLeft <= 1 && !isFinished
                      ? 'text-eft-wrong'
                      : 'text-eft-accent-bright'
                  }`}
                >
                  {attemptsLeft}/{MAX_FLEA_ATTEMPTS}
                </span>
              </div>
            </div>

            <p className="text-xs text-eft-text-muted font-mono">
              {t.flea.proximityKey}{' '}
              <span className="text-eft-correct">{t.flea.winKey}</span> ·{' '}
              <span className="text-eft-partial">{t.flea.closeKey}</span> ·{' '}
              <span className="text-eft-wrong">{t.flea.farKey}</span>
            </p>
          </div>
        </div>
      </section>

      {/* Price input & quick adjustments */}
      {!isFinished && (
        <section className="tactical-card rounded-sm p-4 sm:p-5 space-y-3.5">
          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 stat-mono text-lg font-bold text-eft-accent"
              >
                ₽
              </span>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="off"
                value={inputValue}
                onChange={(e) => handleInputChange(e.target.value)}
                placeholder="45,000"
                aria-label={t.flea.priceAria}
                className="w-full h-12 pl-9 pr-16 rounded-sm bg-eft-bg-deep border border-eft-border-strong focus:border-eft-accent focus:outline-none stat-mono text-lg font-semibold text-eft-text placeholder:text-eft-text-muted/60 transition-colors"
              />
              {inputValue && (
                <button
                  type="button"
                  onClick={() => {
                    setInputValue('')
                    setError(null)
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 px-2 py-1 rounded-sm text-[10px] font-mono uppercase tracking-wider text-eft-text-muted hover:text-eft-text hover:bg-eft-card transition-colors cursor-pointer"
                >
                  {t.common.clear}
                </button>
              )}
            </div>

            <button
              type="submit"
              className="h-12 px-6 rounded-sm border border-eft-border-accent bg-eft-accent-muted hover:bg-eft-accent/25 text-eft-accent-bright font-display font-bold text-base uppercase tracking-[0.12em] transition-colors cursor-pointer shrink-0"
            >
              {t.flea.submitGuess}
            </button>
          </form>

          {/* Quick +/- adjustment buttons */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-mono uppercase tracking-[0.16em] text-eft-text-muted mr-1">
              {t.flea.adjust}
            </span>
            {QUICK_ADJUSTMENTS.map((adj) => {
              const isPositive = adj.delta > 0
              return (
                <button
                  key={adj.label}
                  type="button"
                  onClick={() => handleAdjust(adj.delta)}
                  className={`px-2.5 py-1.5 rounded-sm border stat-mono text-xs font-medium transition-colors cursor-pointer ${
                    isPositive
                      ? 'bg-eft-olive border-eft-border text-eft-text-secondary hover:text-eft-accent-bright hover:border-eft-border-accent'
                      : 'bg-eft-bg-deep border-eft-border text-eft-text-secondary hover:text-eft-text hover:border-eft-border-strong'
                  }`}
                >
                  {adj.label}
                </button>
              )
            })}
          </div>

          {error && (
            <p role="alert" className="text-xs font-mono text-eft-wrong">
              {error}
            </p>
          )}
        </section>
      )}

      {/* Result summary on win or after 6 failed attempts */}
      {isFinished && (
        <ResultSummary
          won={isWon}
          attemptsUsed={results.length}
          maxAttempts={MAX_FLEA_ATTEMPTS}
          revealLabel={t.flea.revealLabel}
          revealValue={`₽${formatRub(target.avg24hPrice)}`}
          revealSubtext={
            closestGuess
              ? t.flea.bestGuess((closestGuess.percentOff * 100).toFixed(1))
              : undefined
          }
          shareText={shareText}
          countdown={countdown}
          isEndless={isEndless}
          stats={stats}
          nextButtonLabel={t.modes.flea.nextEndlessLabel}
          nextUnfinishedLabel={nextUnfinishedLabel}
          onNextUnfinished={onNextUnfinished}
          onNextEndless={onNextEndless}
          onShare={onShare}
          onOpenModal={onOpenModal}
        />
      )}

      {/* 6-row guess ledger */}
      <section className="tactical-card rounded-sm p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.2em] text-eft-text-muted px-2">
          <span>{t.common.guessHistory}</span>
          <div className="hidden sm:flex items-center gap-12 pr-2">
            <span>{t.flea.direction}</span>
            <span>{t.flea.proximity}</span>
          </div>
        </div>

        <div className="space-y-2">
          {slotIndices.map((idx) => {
            const result = results[idx]
            if (!result) {
              return (
                <div
                  key={`empty-${idx}`}
                  className="h-12 px-3 rounded-sm border border-dashed border-eft-border/80 bg-eft-bg-deep/50 flex items-center gap-3"
                >
                  <span className="stat-mono text-xs text-eft-text-muted/60 w-6">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="text-xs font-mono uppercase tracking-widest text-eft-text-muted/40">
                    --
                  </span>
                </div>
              )
            }

            const rowBorder =
              result.proximity === 'win'
                ? 'border-eft-correct/70 bg-eft-correct-bg/40'
                : result.proximity === 'close'
                  ? 'border-eft-partial/70 bg-eft-partial-bg/35'
                  : 'border-eft-wrong/60 bg-eft-wrong-bg/30'

            return (
              <div
                key={`guess-${idx}-${result.guess}`}
                className={`min-h-12 px-3 py-2 rounded-sm border flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 ${rowBorder}`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="stat-mono text-xs text-eft-text-muted w-6 shrink-0">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="stat-mono text-base sm:text-lg font-bold text-eft-text tracking-tight">
                    ₽{formatRub(result.guess)}
                  </span>
                </div>

                <div className="flex items-center gap-3 sm:gap-6 ml-auto">
                  <DirectionLabel result={result} />
                  <ProximityBadge result={result} />
                </div>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
