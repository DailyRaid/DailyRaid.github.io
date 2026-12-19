import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { localizedName, localizedShortName, useLang } from '../i18n/LanguageContext'
import type { GameStatus, ModeStats } from '../types/game'
import {
  CONNECTIONS_GROUP_SIZE,
  CONNECTION_TIER_META,
  MAX_CONNECTIONS_MISTAKES,
  buildConnectionsShareText,
  encodeConnectionsGuess,
  evaluateConnectionsState,
  type ConnectionCard,
  type ConnectionGroup,
  type ConnectionsPuzzle,
} from '../utils/connectionsGenerator'
import { ResultSummary } from './ResultSummary'

interface ConnectionsModeProps {
  puzzle: ConnectionsPuzzle
  rawGuesses: readonly string[]
  status: GameStatus
  stats: ModeStats
  dayNumber: number
  utcDate: string
  countdown: string
  isEndless: boolean
  nextUnfinishedLabel?: string
  onNextUnfinished?: () => void
  onSubmitGuess: (encodedGuess: string) => void
  onComplete: (won: boolean) => void
  onNextEndless: () => void
  onShare: (shareText: string) => void
  onOpenModal: () => void
}

const REVEAL_STEP_MS = 650
const TOAST_DURATION_MS = 1800
const SHAKE_DURATION_MS = 460

function shuffleIds(ids: readonly string[]): string[] {
  const copy = ids.slice()
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

export function ConnectionsMode({
  puzzle,
  rawGuesses,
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
}: ConnectionsModeProps) {
  const { lang, t } = useLang()
  const evalState = useMemo(
    () => evaluateConnectionsState(puzzle, rawGuesses),
    [puzzle, rawGuesses]
  )

  const cardById = useMemo(
    () => new Map(puzzle.cards.map((card) => [card.id, card])),
    [puzzle.cards]
  )

  const [cardOrderIds, setCardOrderIds] = useState<string[]>(() =>
    puzzle.cards.map((card) => card.id)
  )
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [shakeIds, setShakeIds] = useState<Set<string>>(() => new Set())
  const [shakeNonce, setShakeNonce] = useState(0)
  const [feedbackToast, setFeedbackToast] = useState<string | null>(null)
  const [failedImages, setFailedImages] = useState<Set<string>>(() => new Set())
  const [lossRevealedCount, setLossRevealedCount] = useState<number>(() =>
    status === 'lost' ? evalState.unsolvedGroups.length : 0
  )

  const toastTimerRef = useRef<number | null>(null)
  const shakeTimerRef = useRef<number | null>(null)
  const completeCalledRef = useRef(status !== 'playing')
  const wasLostOnMountRef = useRef(status === 'lost')

  const clearTimers = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current)
      toastTimerRef.current = null
    }
    if (shakeTimerRef.current !== null) {
      window.clearTimeout(shakeTimerRef.current)
      shakeTimerRef.current = null
    }
  }, [])

  useEffect(() => {
    return () => clearTimers()
  }, [clearTimers])

  const showFeedback = useCallback((message: string) => {
    setFeedbackToast(message)
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current)
    }
    toastTimerRef.current = window.setTimeout(() => {
      setFeedbackToast(null)
      toastTimerRef.current = null
    }, TOAST_DURATION_MS)
  }, [])

  const triggerShake = useCallback((ids: readonly string[]) => {
    setShakeIds(new Set(ids))
    setShakeNonce((prev) => prev + 1)
    if (shakeTimerRef.current !== null) {
      window.clearTimeout(shakeTimerRef.current)
    }
    shakeTimerRef.current = window.setTimeout(() => {
      setShakeIds(new Set())
      shakeTimerRef.current = null
    }, SHAKE_DURATION_MS)
  }, [])

  // On loss (mistakes hit 0), reveal remaining unsolved categories one by one before opening ResultModal.
  const isOutOfMistakes = evalState.status === 'lost'
  const totalUnsolvedCount = evalState.unsolvedGroups.length
  useEffect(() => {
    if (!isOutOfMistakes) return
    if (wasLostOnMountRef.current) return

    if (lossRevealedCount < totalUnsolvedCount) {
      const timer = window.setTimeout(() => {
        setLossRevealedCount((prev) => Math.min(totalUnsolvedCount, prev + 1))
      }, REVEAL_STEP_MS)
      return () => window.clearTimeout(timer)
    }

    if (!completeCalledRef.current) {
      completeCalledRef.current = true
      const timer = window.setTimeout(() => {
        onComplete(false)
      }, 450)
      return () => window.clearTimeout(timer)
    }
  }, [isOutOfMistakes, lossRevealedCount, totalUnsolvedCount, onComplete])

  // Notify parent when all 4 groups are solved cleanly.
  useEffect(() => {
    if (evalState.status !== 'won' || completeCalledRef.current) return
    completeCalledRef.current = true
    const timer = window.setTimeout(() => {
      onComplete(true)
    }, 520)
    return () => window.clearTimeout(timer)
  }, [evalState.status, onComplete])

  const isBoardLocked = status !== 'playing' || evalState.status !== 'playing'

  const revealedGroups: ConnectionGroup[] = useMemo(() => {
    if (!isOutOfMistakes) return evalState.solvedGroups
    const count = status === 'lost' ? totalUnsolvedCount : lossRevealedCount
    return [...evalState.solvedGroups, ...evalState.unsolvedGroups.slice(0, count)]
  }, [
    isOutOfMistakes,
    status,
    evalState.solvedGroups,
    evalState.unsolvedGroups,
    lossRevealedCount,
    totalUnsolvedCount,
  ])

  const revealedCardIds = useMemo(
    () => new Set(revealedGroups.flatMap((g) => g.cards.map((c) => c.id))),
    [revealedGroups]
  )

  const orderedRemainingCards: ConnectionCard[] = useMemo(() => {
    const out: ConnectionCard[] = []
    for (const id of cardOrderIds) {
      if (revealedCardIds.has(id)) continue
      const card = cardById.get(id)
      if (card) out.push(card)
    }
    return out
  }, [cardOrderIds, revealedCardIds, cardById])

  const shareText = useMemo(
    () =>
      buildConnectionsShareText({
        dayNumber,
        utcDate,
        isEndless,
        currentStreak: stats.currentStreak,
        emojiGrid: evalState.emojiGrid,
        modeLabel: t.modes.connections.label,
        endlessLabel: t.share.endless,
        streakLabel: t.share.streak(stats.currentStreak),
      }),
    [t, dayNumber, utcDate, isEndless, stats.currentStreak, evalState.emojiGrid]
  )

  const handleToggleCard = (cardId: string) => {
    if (isBoardLocked) return
    setSelectedIds((prev) => {
      if (prev.includes(cardId)) {
        return prev.filter((id) => id !== cardId)
      }
      if (prev.length >= CONNECTIONS_GROUP_SIZE) return prev
      return [...prev, cardId]
    })
  }

  const handleShuffle = () => {
    if (isBoardLocked) return
    const unsolvedIds = orderedRemainingCards.map((c) => c.id)
    const shuffled = shuffleIds(unsolvedIds)
    const solvedIds = cardOrderIds.filter((id) => revealedCardIds.has(id))
    setCardOrderIds([...solvedIds, ...shuffled])
  }

  const handleDeselectAll = () => {
    if (isBoardLocked) return
    setSelectedIds([])
  }

  const handleSubmit = () => {
    if (isBoardLocked || selectedIds.length !== CONNECTIONS_GROUP_SIZE) return

    const sortedKey = encodeConnectionsGuess(selectedIds)
    if (evalState.submittedKeys.has(sortedKey)) {
      showFeedback(t.connections.alreadyGuessed)
      return
    }

    // Check tier counts for immediate shake / toast feedback.
    const counts = new Map<number, number>()
    for (const id of selectedIds) {
      const tier = puzzle.tierByCardId[id]
      counts.set(tier, (counts.get(tier) ?? 0) + 1)
    }
    const maxMatch = Math.max(...counts.values())
    const isCorrect = maxMatch === CONNECTIONS_GROUP_SIZE
    const isOneAway = !isCorrect && maxMatch === CONNECTIONS_GROUP_SIZE - 1

    // Persist in exact selection order so share rows reflect the player's submitted order.
    onSubmitGuess(selectedIds.join('|'))

    if (isCorrect) {
      setSelectedIds([])
      setFeedbackToast(null)
    } else {
      triggerShake(selectedIds)
      if (isOneAway) {
        showFeedback(t.connections.oneAway)
      }
      // If this mistake empties the remaining attempts, clear selection so remaining banners reveal cleanly.
      if (evalState.mistakesLeft <= 1) {
        setSelectedIds([])
      }
    }
  }

  const markImageFailed = (id: string) => {
    setFailedImages((prev) => {
      if (prev.has(id)) return prev
      const next = new Set(prev)
      next.add(id)
      return next
    })
  }

  const isFinished = status !== 'playing'
  const isWon = status === 'won'

  return (
    <div className="space-y-5">
      {/* Main board panel */}
      <section className="tactical-card rounded-sm p-4 sm:p-5 space-y-4">
        {/* Header strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-eft-border">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-eft-accent">
              {t.connections.eyebrow}
            </p>
            <h3 className="font-display font-bold text-xl sm:text-2xl uppercase tracking-wide text-eft-text">
              {t.connections.title}
            </h3>
          </div>

          <div className="flex items-center gap-2">
            {feedbackToast && (
              <span
                role="status"
                aria-live="assertive"
                className="px-2.5 py-1 rounded-sm border border-eft-border-accent bg-eft-bg-deep text-eft-accent-bright font-mono text-xs font-semibold uppercase tracking-wider"
              >
                {feedbackToast}
              </span>
            )}
            <span className="px-2 py-1 rounded-sm border border-eft-border bg-eft-bg-deep font-mono text-[11px] uppercase tracking-wider text-eft-text-secondary">
              {t.connections.groupsCount(revealedGroups.length)}
            </span>
          </div>
        </div>

        {/* Solved category banners + remaining 4×N tactical grid */}
        <div className="space-y-2.5">
          {revealedGroups.map((group) => {
            const meta = CONNECTION_TIER_META[group.tier]
            return (
              <div
                key={group.id}
                style={{
                  backgroundColor: meta.bgHex,
                  color: meta.textHex,
                }}
                className="conn-pop w-full rounded-sm px-4 py-3 text-center"
              >
                <p className="font-display font-bold text-lg sm:text-xl uppercase tracking-[0.06em] leading-tight">
                  {lang === 'ru' ? group.titleRu : group.title}
                </p>
                <p className="font-mono text-[10px] sm:text-[11px] font-medium uppercase tracking-wider mt-0.5 opacity-80">
                  {lang === 'ru' ? group.explanationRu : group.explanation}
                </p>
                <p className="font-mono text-[11px] sm:text-xs font-semibold mt-1.5 opacity-95 leading-snug">
                  {group.cards.map((c) => localizedName(c, lang)).join(' · ')}
                </p>
              </div>
            )
          })}

          {orderedRemainingCards.length > 0 && (
            <div className="grid grid-cols-4 gap-2 sm:gap-2.5">
              {orderedRemainingCards.map((card) => {
                const isSelected = selectedIds.includes(card.id)
                const isShaking = shakeIds.has(card.id)
                const imgFailed = failedImages.has(card.id)
                const displayName = localizedName(card, lang)
                const displayShort = localizedShortName(card, lang)

                return (
                  <button
                    key={`${card.id}:${isShaking ? shakeNonce : 0}`}
                    type="button"
                    disabled={isBoardLocked}
                    onClick={() => handleToggleCard(card.id)}
                    aria-pressed={isSelected}
                    title={displayName}
                    style={
                      isSelected
                        ? {
                            borderColor: '#9a8866',
                            backgroundColor: 'rgba(154, 136, 102, 0.24)',
                            boxShadow: 'inset 0 0 0 1px #9a8866, 0 0 14px rgba(154,136,102,0.22)',
                          }
                        : undefined
                    }
                    className={`relative min-h-[82px] sm:min-h-[96px] rounded-sm border px-1.5 py-2 flex flex-col items-center justify-center gap-1.5 text-center transition-[background-color,border-color,box-shadow,transform] select-none ${
                      isBoardLocked
                        ? 'cursor-default opacity-80 border-eft-border bg-eft-bg-deep'
                        : isSelected
                          ? 'cursor-pointer text-eft-text'
                          : 'cursor-pointer border-eft-border-strong bg-eft-bg-deep hover:border-eft-accent/70 hover:bg-eft-card-elevated text-eft-text'
                    } ${isShaking ? 'conn-shake' : ''}`}
                  >
                    <div className="h-9 sm:h-11 w-full flex items-center justify-center">
                      {imgFailed ? (
                        <span className="font-mono text-[10px] uppercase tracking-wider text-eft-text-muted">
                          {displayShort.slice(0, 4)}
                        </span>
                      ) : (
                        <img
                          src={card.iconLink}
                          alt={displayName}
                          width={80}
                          height={44}
                          loading="lazy"
                          decoding="async"
                          draggable={false}
                          onError={() => markImageFailed(card.id)}
                          className="max-h-full max-w-[90%] object-contain pointer-events-none"
                        />
                      )}
                    </div>
                    <span className="font-mono text-[10px] sm:text-[11px] font-bold leading-tight tracking-tight line-clamp-2 w-full">
                      {displayShort}
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {/* Mistakes indicator & action bar */}
        <div className="pt-3 border-t border-eft-border flex flex-col sm:flex-row items-center justify-between gap-3">
          {/* Mistakes Remaining dots */}
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-eft-text-secondary">
              {t.connections.mistakesRemaining}
            </span>
            <div
              className="flex items-center gap-1.5"
              role="img"
              aria-label={`${evalState.mistakesLeft} of ${MAX_CONNECTIONS_MISTAKES} mistakes remaining`}
            >
              {Array.from({ length: MAX_CONNECTIONS_MISTAKES }, (_, idx) => {
                const active = idx < evalState.mistakesLeft
                return (
                  <span
                    key={idx}
                    className={`h-3 w-3 rounded-[2px] border transition-colors duration-150 ${
                      active
                        ? 'bg-[#9a8866] border-[#c7b48b]'
                        : 'bg-eft-bg-deep border-eft-border opacity-40'
                    }`}
                  />
                )
              })}
            </div>
          </div>

          {!isBoardLocked && (
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={handleShuffle}
                className="h-9 px-3.5 rounded-sm border border-eft-border-strong bg-eft-bg-deep hover:border-eft-accent text-eft-text-secondary hover:text-eft-text font-mono text-xs uppercase tracking-wider transition-colors cursor-pointer"
              >
                {t.connections.shuffle}
              </button>
              <button
                type="button"
                onClick={handleDeselectAll}
                disabled={selectedIds.length === 0}
                className={`h-9 px-3.5 rounded-sm border font-mono text-xs uppercase tracking-wider transition-colors ${
                  selectedIds.length > 0
                    ? 'border-eft-border-strong bg-eft-bg-deep hover:border-eft-accent text-eft-text-secondary hover:text-eft-text cursor-pointer'
                    : 'border-eft-border bg-eft-bg-deep/50 text-eft-text-muted/50 cursor-not-allowed'
                }`}
              >
                {t.connections.deselectAll}
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={selectedIds.length !== CONNECTIONS_GROUP_SIZE}
                className={`h-9 px-5 rounded-sm border font-display font-bold text-sm uppercase tracking-[0.14em] transition-colors ${
                  selectedIds.length === CONNECTIONS_GROUP_SIZE
                    ? 'border-eft-border-accent bg-eft-accent-muted hover:bg-eft-accent/30 text-eft-accent-bright cursor-pointer'
                    : 'border-eft-border bg-eft-bg-deep text-eft-text-muted/50 cursor-not-allowed'
                }`}
              >
                {t.connections.submit}
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Post-game summary */}
      {isFinished && (
        <ResultSummary
          won={isWon}
          attemptsUsed={evalState.mistakesUsed}
          maxAttempts={MAX_CONNECTIONS_MISTAKES}
          headline={
            isWon
              ? evalState.mistakesUsed === 0
                ? t.connections.headlinePerfect
                : t.connections.headlineWon(evalState.mistakesUsed)
              : t.connections.headlineLost
          }
          revealLabel={t.connections.revealLabel}
          revealValue={`${evalState.solvedGroups.length}/4`}
          revealSubtext={t.connections.mistakesUsed(evalState.mistakesUsed, MAX_CONNECTIONS_MISTAKES)}
          shareText={shareText}
          countdown={countdown}
          isEndless={isEndless}
          stats={stats}
          nextButtonLabel={t.modes.connections.nextEndlessLabel}
          nextUnfinishedLabel={nextUnfinishedLabel}
          onNextUnfinished={onNextUnfinished}
          onNextEndless={onNextEndless}
          onShare={onShare}
          onOpenModal={onOpenModal}
        />
      )}

      {/* Guess history strip (4-color rows) */}
      {evalState.guesses.length > 0 && (
        <section className="tactical-card rounded-sm p-4 space-y-2.5">
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-eft-text-muted">
            {t.common.guessHistory}
          </p>
          <div className="flex flex-wrap gap-2">
            {evalState.guesses.map((guess, idx) => (
              <div
                key={`${guess.key}-${idx}`}
                className="inline-flex items-center gap-2 px-2.5 py-1 rounded-sm border border-eft-border bg-eft-bg-deep font-mono text-xs"
              >
                <span className="stat-mono text-[10px] text-eft-text-muted">
                  {String(idx + 1).padStart(2, '0')}
                </span>
                <span className="tracking-wider text-sm leading-none">{guess.emojis}</span>
                {guess.isOneAway && (
                  <span className="text-[10px] uppercase tracking-wider text-eft-partial">
                    {t.connections.oneAwayShort}
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
