import { useMemo, useState } from 'react'
import { localizedName, localizedShortName, useLang } from '../i18n/LanguageContext'
import type { GameStatus, ModeStats } from '../types/game'
import type { Ammo } from '../types/tarkov'
import {
  MAX_AMMO_ATTEMPTS,
  buildAmmoEmojiGrid,
  evaluateAmmoGuess,
  type AmmoGuessEvaluation,
} from '../utils/attributeMatch'
import { buildViralShareText } from '../utils/share'
import { AttributeCell, HintPanel } from './AttributeCell'
import { ItemSearch, type SearchableItem } from './ItemSearch'
import { ResultSummary } from './ResultSummary'

interface AmmoGameProps {
  ammoList: readonly Ammo[]
  target: Ammo
  guesses: readonly string[]
  status: GameStatus
  stats: ModeStats
  dayNumber: number
  utcDate: string
  countdown: string
  isEndless: boolean
  nextUnfinishedLabel?: string
  onNextUnfinished?: () => void
  onSubmitGuess: (ammoId: string) => void
  onComplete: (won: boolean) => void
  onNextEndless: () => void
  onShare: (shareText: string) => void
  onOpenModal: () => void
}

interface SearchableAmmo extends SearchableItem {
  ammo: Ammo
}

export function AmmoGame({
  ammoList,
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
}: AmmoGameProps) {
  const { lang, t } = useLang()
  // Capture initial hydrated count so saved rows do not replay flip animations on load.
  const [initialGuessCount] = useState(guesses.length)

  const ammoById = useMemo(
    () => new Map(ammoList.map((a) => [a.id, a])),
    [ammoList]
  )

  const searchableAmmo = useMemo<SearchableAmmo[]>(
    () =>
      ammoList.map((ammo) => ({
        id: ammo.id,
        name: ammo.name,
        nameRu: ammo.nameRu,
        shortName: ammo.shortName,
        shortNameRu: ammo.shortNameRu,
        iconLink: ammo.iconLink,
        subtitle: ammo.caliber,
        subtitleRu: ammo.categoryRu,
        ammo,
      })),
    [ammoList]
  )

  const evaluations = useMemo<AmmoGuessEvaluation[]>(() => {
    return guesses
      .map((id) => ammoById.get(id))
      .filter((a): a is Ammo => Boolean(a))
      .map((guess) => evaluateAmmoGuess(guess, target))
  }, [guesses, ammoById, target])

  const excludedIds = useMemo(() => new Set(guesses), [guesses])
  const isFinished = status !== 'playing'
  const isWon = status === 'won'
  const wrongCount = evaluations.filter((ev) => !ev.isExactAmmo).length
  const attemptsLeft = Math.max(0, MAX_AMMO_ATTEMPTS - evaluations.length)

  const shareText = useMemo(
    () =>
      buildViralShareText({
        modeLabel: t.modes.ammo.label,
        dayNumber,
        utcDate,
        attemptsUsed: evaluations.length,
        maxAttempts: MAX_AMMO_ATTEMPTS,
        won: isWon,
        isEndless,
        currentStreak: stats.currentStreak,
        emojiGrid: buildAmmoEmojiGrid(evaluations),
        endlessLabel: t.share.endless,
        streakLabel: t.share.streak(stats.currentStreak),
      }),
    [t, dayNumber, utcDate, evaluations, isWon, isEndless, stats.currentStreak]
  )

  const displayRows = useMemo(
    () =>
      evaluations
        .map((evaluation, index) => ({ evaluation, index }))
        .reverse(),
    [evaluations]
  )

  const handleSelect = (item: SearchableAmmo) => {
    if (isFinished || excludedIds.has(item.id)) return
    const nextCount = evaluations.length + 1
    onSubmitGuess(item.id)
    if (item.id === target.id) {
      onComplete(true)
    } else if (nextCount >= MAX_AMMO_ATTEMPTS) {
      onComplete(false)
    }
  }

  return (
    <div className="space-y-5">
      {/* Search & controls */}
      <section className="tactical-card rounded-sm p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-eft-accent">
              {t.ammo.eyebrow}
            </p>
            <h3 className="font-display font-bold text-xl uppercase tracking-wide text-eft-text">
              {t.ammo.heading}
            </h3>
          </div>

          <div className="px-3 py-1.5 rounded-sm bg-eft-bg-deep border border-eft-border font-mono text-xs">
            <span className="text-eft-text-muted uppercase tracking-wider mr-1.5">
              {t.common.triesLeft}
            </span>
            <span
              className={`stat-mono font-semibold ${
                attemptsLeft <= 2 && !isFinished
                  ? 'text-eft-wrong'
                  : 'text-eft-accent-bright'
              }`}
            >
              {attemptsLeft}/{MAX_AMMO_ATTEMPTS}
            </span>
          </div>
        </div>

        {!isFinished && (
          <ItemSearch
            items={searchableAmmo}
            excludedIds={excludedIds}
            placeholder={t.search.ammoPlaceholder}
            ariaLabel={t.search.ammoAria}
            onSelect={handleSelect}
          />
        )}

        <HintPanel
          wrongCount={wrongCount}
          isFinished={isFinished}
          iconLink={target.iconLink}
          shortName={localizedShortName(target, lang)}
          hintSubtitle={t.ammo.hintSubtitle}
        />
      </section>

      {/* Result summary */}
      {isFinished && (
        <ResultSummary
          won={isWon}
          attemptsUsed={evaluations.length}
          maxAttempts={MAX_AMMO_ATTEMPTS}
          revealLabel={t.ammo.revealLabel}
          revealValue={localizedName(target, lang)}
          revealSubtext={`DMG ${target.damage} · PEN ${target.penetrationPower} · ARM ${target.armorDamage}% · ${target.tracer ? t.ammo.tracer : t.ammo.nonTracer}`}
          shareText={shareText}
          countdown={countdown}
          isEndless={isEndless}
          stats={stats}
          nextButtonLabel={t.modes.ammo.nextEndlessLabel}
          nextUnfinishedLabel={nextUnfinishedLabel}
          onNextUnfinished={onNextUnfinished}
          onNextEndless={onNextEndless}
          onShare={onShare}
          onOpenModal={onOpenModal}
        />
      )}

      {/* 6-column comparison grid */}
      <section className="tactical-card rounded-sm p-4 sm:p-5 space-y-3">
        {displayRows.length === 0 ? (
          <div className="py-10 text-center space-y-1.5">
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-eft-text-muted">
              {t.common.noGuessesYet}
            </p>
            <p className="text-sm text-eft-text-secondary">
              {t.ammo.emptyHint}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto pb-1">
            <div className="min-w-[660px] space-y-2">
              <div className="grid grid-cols-[1.5fr_1.15fr_0.85fr_0.9fr_0.95fr_0.75fr] gap-2 px-1">
                {t.ammo.headers.map((header) => (
                  <div
                    key={header}
                    className="text-center font-mono text-[10px] uppercase tracking-[0.16em] text-eft-text-muted pb-1 border-b border-eft-border"
                  >
                    {header}
                  </div>
                ))}
              </div>

              {displayRows.map(({ evaluation, index }) => {
                const animate = index >= initialGuessCount
                const { ammo } = evaluation

                return (
                  <div
                    key={ammo.id}
                    className="grid grid-cols-[1.5fr_1.15fr_0.85fr_0.9fr_0.95fr_0.75fr] gap-2 items-stretch"
                  >
                    {/* Icon + ShortName */}
                    <div
                      className={`min-h-[68px] rounded-sm border px-2 py-1.5 flex flex-col items-center justify-center gap-1 text-center ${
                        evaluation.isExactAmmo
                          ? 'bg-eft-correct-bg border-eft-correct'
                          : 'bg-eft-bg-deep border-eft-border-strong'
                      } ${animate ? 'flip-tile' : ''}`}
                      title={localizedName(ammo, lang)}
                    >
                      <img
                        src={ammo.iconLink}
                        alt={localizedName(ammo, lang)}
                        width={40}
                        height={32}
                        loading="lazy"
                        decoding="async"
                        className="h-8 w-10 object-contain"
                      />
                      <span className="text-[11px] font-semibold text-eft-text leading-tight line-clamp-1">
                        {localizedShortName(ammo, lang)}
                      </span>
                    </div>

                    <AttributeCell
                      match={evaluation.caliber}
                      value={lang === 'ru' ? ammo.categoryRu : ammo.caliber}
                      delayMs={90}
                      animate={animate}
                      mono
                    />
                    <AttributeCell
                      match={evaluation.damage.match}
                      value={String(ammo.damage)}
                      direction={evaluation.damage.direction}
                      delayMs={180}
                      animate={animate}
                      mono
                    />
                    <AttributeCell
                      match={evaluation.penetrationPower.match}
                      value={String(ammo.penetrationPower)}
                      direction={evaluation.penetrationPower.direction}
                      delayMs={270}
                      animate={animate}
                      mono
                    />
                    <AttributeCell
                      match={evaluation.armorDamage.match}
                      value={`${ammo.armorDamage}%`}
                      direction={evaluation.armorDamage.direction}
                      delayMs={360}
                      animate={animate}
                      mono
                    />
                    <AttributeCell
                      match={evaluation.tracer}
                      value={ammo.tracer ? t.common.yes : t.common.no}
                      delayMs={450}
                      animate={animate}
                    />
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
