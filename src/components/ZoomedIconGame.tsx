import { useMemo, useState } from 'react'
import type { GameStatus, ModeStats } from '../types/game'
import { buildViralShareText } from '../utils/share'
import {
  MAX_ZOOMED_ATTEMPTS,
  ZOOM_LEVELS,
  buildZoomedEmojiGrid,
  getDeterministicCropPoint,
  getZoomStage,
} from '../utils/zoomedIcon'
import { CheckIcon } from './Icons'
import { ItemSearch, type SearchableItem } from './ItemSearch'
import { ResultSummary } from './ResultSummary'

export interface ZoomableIconItem extends SearchableItem {
  category: string
  source: 'flea' | 'weapon'
}

interface ZoomedIconGameProps {
  items: readonly ZoomableIconItem[]
  target: ZoomableIconItem
  guesses: readonly string[]
  status: GameStatus
  stats: ModeStats
  dayNumber: number
  utcDate: string
  countdown: string
  isEndless: boolean
  nextUnfinishedLabel?: string
  onNextUnfinished?: () => void
  onSubmitGuess: (itemId: string) => void
  onComplete: (won: boolean) => void
  onNextEndless: () => void
  onShare: (shareText: string) => void
  onOpenModal: () => void
}

export function ZoomedIconGame({
  items,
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
}: ZoomedIconGameProps) {
  const [imgFailed, setImgFailed] = useState(false)

  const itemById = useMemo(
    () => new Map(items.map((item) => [item.id, item])),
    [items]
  )

  const excludedIds = useMemo(() => new Set(guesses), [guesses])
  const isFinished = status !== 'playing'
  const isWon = status === 'won'

  const guessedItems = useMemo(
    () =>
      guesses
        .map((id) => itemById.get(id))
        .filter((item): item is ZoomableIconItem => Boolean(item)),
    [guesses, itemById]
  )

  const wrongCount = guessedItems.filter((item) => item.id !== target.id).length
  const attemptsLeft = Math.max(0, MAX_ZOOMED_ATTEMPTS - guessedItems.length)
  const cropPoint = useMemo(() => getDeterministicCropPoint(target.id), [target.id])
  const zoomStage = getZoomStage(wrongCount, isFinished)

  const emojiGrid = useMemo(
    () => buildZoomedEmojiGrid(guesses, target.id),
    [guesses, target.id]
  )

  const shareText = useMemo(
    () =>
      buildViralShareText({
        modeLabel: 'Zoomed Icon',
        dayNumber,
        utcDate,
        attemptsUsed: guessedItems.length,
        maxAttempts: MAX_ZOOMED_ATTEMPTS,
        won: isWon,
        isEndless,
        currentStreak: stats.currentStreak,
        emojiGrid,
      }),
    [dayNumber, utcDate, guessedItems.length, isWon, isEndless, stats.currentStreak, emojiGrid]
  )

  const handleSelect = (item: ZoomableIconItem) => {
    if (isFinished || excludedIds.has(item.id)) return
    const nextCount = guessedItems.length + 1
    onSubmitGuess(item.id)
    if (item.id === target.id) {
      onComplete(true)
    } else if (nextCount >= MAX_ZOOMED_ATTEMPTS) {
      onComplete(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Magnified square icon viewer + search */}
      <section className="tactical-card rounded-sm p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-eft-accent">
              Visual Recon · Flea Items &amp; Weapons
            </p>
            <h3 className="font-display font-bold text-xl uppercase tracking-wide text-eft-text">
              Identify the Zoomed Icon
            </h3>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`px-2.5 py-1 rounded-sm border font-mono text-[11px] font-semibold uppercase tracking-wider ${
                zoomStage.filterActive
                  ? 'bg-eft-bg-deep border-eft-border-strong text-eft-text-secondary'
                  : 'bg-eft-accent-muted border-eft-border-accent text-eft-accent-bright'
              }`}
            >
              <span className="stat-mono">{zoomStage.zoomPercent}%</span> Zoom
              {zoomStage.filterActive ? ' · Filtered' : ' · Clear'}
            </span>
            <span className="px-2.5 py-1 rounded-sm bg-eft-bg-deep border border-eft-border font-mono text-[11px]">
              <span className="text-eft-text-muted uppercase mr-1">Left</span>
              <span
                className={`stat-mono font-semibold ${
                  attemptsLeft <= 1 && !isFinished
                    ? 'text-eft-wrong'
                    : 'text-eft-accent-bright'
                }`}
              >
                {attemptsLeft}/{MAX_ZOOMED_ATTEMPTS}
              </span>
            </span>
          </div>
        </div>

        <div className="flex flex-col items-center gap-4">
          {/* Square frame with progressive zoom-out & filter removal */}
          <div className="relative h-64 w-64 sm:h-72 sm:w-72 rounded-sm border-2 border-eft-border-accent bg-eft-bg-deep overflow-hidden shadow-[inset_0_0_40px_rgba(0,0,0,0.85)]">
            <div
              className="pointer-events-none absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  'linear-gradient(to right, #414548 1px, transparent 1px), linear-gradient(to bottom, #414548 1px, transparent 1px)',
                backgroundSize: '24px 24px',
              }}
            />

            {imgFailed ? (
              <div className="h-full w-full flex items-center justify-center p-4 text-center">
                <span className="font-mono text-xs uppercase tracking-widest text-eft-text-muted">
                  Icon unavailable
                </span>
              </div>
            ) : (
              <img
                src={target.iconLink}
                alt={isFinished ? target.name : 'Zoomed mystery item'}
                draggable={false}
                onError={() => setImgFailed(true)}
                className="relative h-full w-full object-contain p-3 select-none pointer-events-none"
                style={{
                  transform: `scale(${zoomStage.zoom})`,
                  transformOrigin: `${cropPoint.x}% ${cropPoint.y}%`,
                  filter: zoomStage.filter,
                  transition:
                    'transform 550ms cubic-bezier(0.22, 1, 0.36, 1), filter 550ms ease',
                }}
              />
            )}

            {/* Tactical corner ticks */}
            <span className="pointer-events-none absolute top-2 left-2 h-3 w-3 border-t-2 border-l-2 border-eft-accent/70" />
            <span className="pointer-events-none absolute top-2 right-2 h-3 w-3 border-t-2 border-r-2 border-eft-accent/70" />
            <span className="pointer-events-none absolute bottom-2 left-2 h-3 w-3 border-b-2 border-l-2 border-eft-accent/70" />
            <span className="pointer-events-none absolute bottom-2 right-2 h-3 w-3 border-b-2 border-r-2 border-eft-accent/70" />
          </div>

          {/* Zoom step indicator */}
          <div className="flex flex-wrap items-center justify-center gap-1.5" aria-label="Zoom progression">
            {ZOOM_LEVELS.map((level, idx) => {
              const pct = Math.round(level * 100)
              const active = idx === zoomStage.stageIndex
              const passed = idx < zoomStage.stageIndex
              return (
                <span
                  key={level}
                  className={`stat-mono text-[10px] px-2 py-0.5 rounded-[2px] border transition-colors ${
                    active
                      ? 'bg-eft-accent-muted border-eft-border-accent text-eft-accent-bright font-semibold'
                      : passed
                        ? 'bg-eft-bg-deep border-eft-border text-eft-text-muted line-through'
                        : 'bg-eft-bg-deep border-eft-border text-eft-text-secondary'
                  }`}
                >
                  {pct}%
                </span>
              )
            })}
          </div>
        </div>

        {!isFinished && (
          <div className="max-w-xl mx-auto w-full">
            <ItemSearch
              items={items}
              excludedIds={excludedIds}
              placeholder="Search any Flea item or weapon..."
              ariaLabel="Search items and weapons"
              onSelect={handleSelect}
            />
          </div>
        )}
      </section>

      {/* Inline summary when finished */}
      {isFinished && (
        <ResultSummary
          won={isWon}
          attemptsUsed={guessedItems.length}
          maxAttempts={MAX_ZOOMED_ATTEMPTS}
          revealLabel="Identified Target"
          revealValue={target.name}
          revealSubtext={`${target.category} · ${target.source === 'weapon' ? 'Weapon' : 'Flea Item'}`}
          shareText={shareText}
          countdown={countdown}
          isEndless={isEndless}
          stats={stats}
          nextButtonLabel="Next Random Icon"
          nextUnfinishedLabel={nextUnfinishedLabel}
          onNextUnfinished={onNextUnfinished}
          onNextEndless={onNextEndless}
          onShare={() => onShare(shareText)}
          onOpenModal={onOpenModal}
        />
      )}

      {/* Guess history list */}
      <section className="tactical-card rounded-sm p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.2em] text-eft-text-muted px-1">
          <span>Guess History</span>
          <span>Status</span>
        </div>

        {guessedItems.length === 0 ? (
          <div className="py-6 text-center text-sm text-eft-text-secondary">
            Each wrong guess zooms out and clears the grayscale/blur filter by guess 4.
          </div>
        ) : (
          <div className="space-y-2">
            {guessedItems.map((item, idx) => {
              const matched = item.id === target.id
              return (
                <div
                  key={item.id}
                  className={`flex items-center justify-between gap-3 px-3 py-2 rounded-sm border ${
                    matched
                      ? 'bg-eft-correct-bg/60 border-eft-correct'
                      : 'bg-eft-wrong-bg/40 border-eft-wrong/70'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="stat-mono text-xs text-eft-text-muted w-6 shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="h-9 w-12 shrink-0 rounded-[2px] border border-eft-border bg-eft-bg-deep flex items-center justify-center p-0.5">
                      <img
                        src={item.iconLink}
                        alt=""
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-eft-text truncate">
                        {item.shortName}
                      </p>
                      <p className="text-[11px] text-eft-text-secondary truncate">
                        {item.name}
                      </p>
                    </div>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-sm border font-mono text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                      matched
                        ? 'bg-eft-correct-bg border-eft-correct text-eft-correct'
                        : 'bg-eft-wrong-bg border-eft-wrong text-eft-wrong'
                    }`}
                  >
                    {matched ? (
                      <>
                        <CheckIcon className="w-3 h-3" /> Match
                      </>
                    ) : (
                      'Miss'
                    )}
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
