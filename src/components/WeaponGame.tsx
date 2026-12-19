import { useMemo, useState } from 'react'
import { localizedCategory, localizedName, localizedShortName, useLang } from '../i18n/LanguageContext'
import type { GameStatus, ModeStats } from '../types/game'
import type { Weapon } from '../types/tarkov'
import {
  MAX_WEAPON_ATTEMPTS,
  buildWeaponEmojiGrid,
  evaluateWeaponGuess,
  type WeaponGuessEvaluation,
} from '../utils/attributeMatch'
import { buildViralShareText } from '../utils/share'
import { AttributeCell, HintPanel } from './AttributeCell'
import { ItemSearch, type SearchableItem } from './ItemSearch'
import { ResultSummary } from './ResultSummary'

interface WeaponGameProps {
  weapons: readonly Weapon[]
  target: Weapon
  guesses: readonly string[]
  status: GameStatus
  stats: ModeStats
  dayNumber: number
  utcDate: string
  countdown: string
  isEndless: boolean
  nextUnfinishedLabel?: string
  onNextUnfinished?: () => void
  onSubmitGuess: (weaponId: string) => void
  onComplete: (won: boolean) => void
  onNextEndless: () => void
  onShare: (shareText: string) => void
  onOpenModal: () => void
}

interface SearchableWeapon extends SearchableItem {
  weapon: Weapon
}

export function WeaponGame({
  weapons,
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
}: WeaponGameProps) {
  const { lang, t } = useLang()
  // Capture initial hydrated count so saved rows do not replay flip animations on load.
  const [initialGuessCount] = useState(guesses.length)

  const weaponById = useMemo(
    () => new Map(weapons.map((w) => [w.id, w])),
    [weapons]
  )

  const searchableWeapons = useMemo<SearchableWeapon[]>(
    () =>
      weapons.map((weapon) => ({
        id: weapon.id,
        name: weapon.name,
        nameRu: weapon.nameRu,
        shortName: weapon.shortName,
        shortNameRu: weapon.shortNameRu,
        iconLink: weapon.iconLink,
        subtitle: `${weapon.category} · ${weapon.caliber}`,
        subtitleRu: `${weapon.categoryRu} · ${weapon.caliber}`,
        weapon,
      })),
    [weapons]
  )

  const evaluations = useMemo<WeaponGuessEvaluation[]>(() => {
    return guesses
      .map((id) => weaponById.get(id))
      .filter((w): w is Weapon => Boolean(w))
      .map((guess) => evaluateWeaponGuess(guess, target))
  }, [guesses, weaponById, target])

  const excludedIds = useMemo(() => new Set(guesses), [guesses])
  const isFinished = status !== 'playing'
  const isWon = status === 'won'
  const wrongCount = evaluations.filter((ev) => !ev.isExactWeapon).length
  const attemptsLeft = Math.max(0, MAX_WEAPON_ATTEMPTS - evaluations.length)

  const shareText = useMemo(
    () =>
      buildViralShareText({
        modeLabel: t.modes.weapon.label,
        dayNumber,
        utcDate,
        attemptsUsed: evaluations.length,
        maxAttempts: MAX_WEAPON_ATTEMPTS,
        won: isWon,
        isEndless,
        currentStreak: stats.currentStreak,
        emojiGrid: buildWeaponEmojiGrid(evaluations),
        endlessLabel: t.share.endless,
        streakLabel: t.share.streak(stats.currentStreak),
      }),
    [t, dayNumber, utcDate, evaluations, isWon, isEndless, stats.currentStreak]
  )

  // Show newest guesses at the top so the flip reveal is immediately visible.
  const displayRows = useMemo(
    () =>
      evaluations
        .map((evaluation, index) => ({ evaluation, index }))
        .reverse(),
    [evaluations]
  )

  const handleSelect = (item: SearchableWeapon) => {
    if (isFinished || excludedIds.has(item.id)) return
    const nextCount = evaluations.length + 1
    onSubmitGuess(item.id)
    if (item.id === target.id) {
      onComplete(true)
    } else if (nextCount >= MAX_WEAPON_ATTEMPTS) {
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
              {t.weapon.eyebrow}
            </p>
            <h3 className="font-display font-bold text-xl uppercase tracking-wide text-eft-text">
              {t.weapon.heading}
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
              {attemptsLeft}/{MAX_WEAPON_ATTEMPTS}
            </span>
          </div>
        </div>

        {!isFinished && (
          <ItemSearch
            items={searchableWeapons}
            excludedIds={excludedIds}
            placeholder={t.search.weaponPlaceholder}
            ariaLabel={t.search.weaponAria}
            onSelect={handleSelect}
          />
        )}

        <HintPanel
          wrongCount={wrongCount}
          isFinished={isFinished}
          iconLink={target.iconLink}
          shortName={localizedShortName(target, lang)}
          hintSubtitle={t.weapon.hintSubtitle}
        />
      </section>

      {/* Result summary */}
      {isFinished && (
        <ResultSummary
          won={isWon}
          attemptsUsed={evaluations.length}
          maxAttempts={MAX_WEAPON_ATTEMPTS}
          revealLabel={t.weapon.revealLabel}
          revealValue={localizedShortName(target, lang)}
          revealSubtext={`${target.caliber} · ${target.fireRate} RPM · ${target.width}x${target.height}`}
          shareText={shareText}
          countdown={countdown}
          isEndless={isEndless}
          stats={stats}
          nextButtonLabel={t.modes.weapon.nextEndlessLabel}
          nextUnfinishedLabel={nextUnfinishedLabel}
          onNextUnfinished={onNextUnfinished}
          onNextEndless={onNextEndless}
          onShare={onShare}
          onOpenModal={onOpenModal}
        />
      )}

      {/* 7-column comparison grid */}
      <section className="tactical-card rounded-sm p-4 sm:p-5 space-y-3">
        {displayRows.length === 0 ? (
          <div className="py-10 text-center space-y-1.5">
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-eft-text-muted">
              {t.common.noGuessesYet}
            </p>
            <p className="text-sm text-eft-text-secondary">
              {t.weapon.emptyHint}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto pb-1">
            <div className="min-w-[680px] space-y-2">
              <div className="grid grid-cols-[1.35fr_1fr_1.15fr_0.9fr_0.65fr_0.85fr_0.8fr] gap-1.5 px-0.5">
                {t.weapon.headers.map((header) => (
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
                const { weapon } = evaluation

                return (
                  <div
                    key={weapon.id}
                    className="grid grid-cols-[1.35fr_1fr_1.15fr_0.9fr_0.65fr_0.85fr_0.8fr] gap-1.5 items-stretch"
                  >
                    {/* Icon + ShortName */}
                    <div
                      className={`min-h-[68px] rounded-sm border px-2 py-1.5 flex flex-col items-center justify-center gap-1 text-center ${
                        evaluation.isExactWeapon
                          ? 'bg-eft-correct-bg border-eft-correct'
                          : 'bg-eft-bg-deep border-eft-border-strong'
                      } ${animate ? 'flip-tile' : ''}`}
                      title={localizedName(weapon, lang)}
                    >
                      <img
                        src={weapon.iconLink}
                        alt={localizedName(weapon, lang)}
                        width={80}
                        height={32}
                        loading="lazy"
                        decoding="async"
                        className="h-8 w-20 object-contain"
                      />
                      <span className="text-[11px] font-semibold text-eft-text leading-tight line-clamp-1">
                        {localizedShortName(weapon, lang)}
                      </span>
                    </div>

                    <AttributeCell
                      match={evaluation.category}
                      value={localizedCategory(weapon, lang)}
                      delayMs={90}
                      animate={animate}
                    />
                    <AttributeCell
                      match={evaluation.caliber}
                      value={weapon.caliber}
                      delayMs={180}
                      animate={animate}
                      mono
                    />
                    <AttributeCell
                      match={evaluation.fireRate.match}
                      value={`${weapon.fireRate} RPM`}
                      direction={evaluation.fireRate.direction}
                      delayMs={270}
                      animate={animate}
                      mono
                    />
                    <AttributeCell
                      match={evaluation.ergonomics.match}
                      value={String(weapon.ergonomics)}
                      direction={evaluation.ergonomics.direction}
                      delayMs={360}
                      animate={animate}
                      mono
                    />
                    <AttributeCell
                      match={evaluation.weight.match}
                      value={`${weapon.weight.toFixed(2)} kg`}
                      direction={evaluation.weight.direction}
                      delayMs={450}
                      animate={animate}
                      mono
                    />
                    <AttributeCell
                      match={evaluation.slotSize.match}
                      value={`${weapon.width}x${weapon.height}`}
                      direction={evaluation.slotSize.direction}
                      delayMs={540}
                      animate={animate}
                      mono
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
