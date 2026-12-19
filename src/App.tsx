import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BottomAdBanner, SideAdSlot } from './components/AdSlots'
import { useHasActiveBottomAd } from './hooks/useHasActiveBottomAd'
import { AmmoGame } from './components/AmmoGame'
import { ConnectionsMode } from './components/ConnectionsMode'
import { ExtractTetrisMode } from './components/ExtractTetrisMode'
import { FleaPriceGame } from './components/FleaPriceGame'
import {
  AwardIcon,
  CheckIcon,
  ChevronDownIcon,
  FlameIcon,
  InfinityIcon,
  ModeIcon,
  TrophyIcon,
} from './components/Icons'
import { Navbar } from './components/Navbar'
import { ResultModal, type CompletedResultData } from './components/ResultModal'
import { WeaponGame } from './components/WeaponGame'
import { ZoomedIconGame, type ZoomableIconItem } from './components/ZoomedIconGame'
import ammoData from './data/ammo.json'
import fleaItemsData from './data/fleaItems.json'
import weaponsData from './data/weapons.json'
import { useGameStore } from './hooks/useGameStore'
import { useUtcCountdown } from './hooks/useUtcCountdown'
import { localizedCategory, localizedName, useLang } from './i18n/LanguageContext'
import { GAME_MODES, type GameMode, type PlayMode } from './types/game'
import type { Ammo, FleaItem, Weapon } from './types/tarkov'
import {
  MAX_AMMO_ATTEMPTS,
  MAX_WEAPON_ATTEMPTS,
  buildAmmoEmojiGrid,
  buildWeaponEmojiGrid,
  evaluateAmmoGuess,
  evaluateWeaponGuess,
} from './utils/attributeMatch'
import {
  decodeBackpackPlacements,
  evaluateBackpack,
  solveOptimalBackpack,
} from './utils/backpackSolver'
import {
  MAX_CONNECTIONS_MISTAKES,
  buildConnectionsShareText,
  evaluateConnectionsState,
  generateDailyConnectionsPuzzle,
  generateSeededConnectionsPuzzle,
} from './utils/connectionsGenerator'
import {
  MAX_FLEA_ATTEMPTS,
  buildFleaEmojiGrid,
  evaluateFleaGuess,
  formatRub,
  parseRubInput,
} from './utils/fleaPrice'
import { buildViralShareText, copyToClipboard } from './utils/share'
import {
  generateDailyTetrisPuzzle,
  generateSeededTetrisPuzzle,
} from './utils/tetrisGenerator'
import { MAX_ZOOMED_ATTEMPTS, buildZoomedEmojiGrid } from './utils/zoomedIcon'

const fleaItems = fleaItemsData as FleaItem[]
const weapons = weaponsData as Weapon[]
const ammo = ammoData as Ammo[]

// Zoomed Icon draws from fleaItems.json and weapons.json for distinct, recognizable silhouettes.
const zoomedIcons: ZoomableIconItem[] = [
  ...fleaItems.map((item) => ({
    id: item.id,
    name: item.name,
    nameRu: item.nameRu,
    shortName: item.shortName,
    shortNameRu: item.shortNameRu,
    iconLink: item.iconLink,
    subtitle: item.category,
    subtitleRu: item.categoryRu,
    category: item.category,
    categoryRu: item.categoryRu,
    source: 'flea' as const,
  })),
  ...weapons.map((weapon) => ({
    id: weapon.id,
    name: weapon.name,
    nameRu: weapon.nameRu,
    shortName: weapon.shortName,
    shortNameRu: weapon.shortNameRu,
    iconLink: weapon.iconLink,
    subtitle: weapon.category,
    subtitleRu: weapon.categoryRu,
    category: weapon.category,
    categoryRu: weapon.categoryRu,
    source: 'weapon' as const,
  })),
]

// Endless Loot Bag draws random puzzle seeds so every round creates a fresh 10-item dead PMC pile.
const TETRIS_SEED_POOL: readonly { id: string }[] = Array.from(
  { length: 1000 },
  (_, idx) => ({ id: `lootbag-${idx + 1}` })
)

// Endless Intel Grid draws random puzzle seeds for fresh non-overlapping 4x4 boards.
const CONNECTIONS_SEED_POOL: readonly { id: string }[] = Array.from(
  { length: 1000 },
  (_, idx) => ({ id: `connections-${idx + 1}` })
)

const POOL_BY_MODE: Record<GameMode, readonly { id: string }[]> = {
  flea: fleaItems,
  weapon: weapons,
  ammo: ammo,
  zoomed: zoomedIcons,
  tetris: TETRIS_SEED_POOL,
  connections: CONNECTIONS_SEED_POOL,
}

const AD_REFRESH_COOLDOWN_MS = 15_000

const weaponById = new Map(weapons.map((w) => [w.id, w]))
const ammoById = new Map(ammo.map((a) => [a.id, a]))

export function App() {
  const { lang, t } = useLang()
  const {
    state,
    utcDate,
    dayNumber,
    playMode,
    activeMode,
    endless,
    setActiveMode,
    setPlayMode,
    syncUtcDate,
    submitGuess,
    completeRound,
    ensureEndlessTarget,
    nextEndlessRound,
    getTargetForMode,
  } = useGameStore()

  const countdown = useUtcCountdown(syncUtcDate)
  const hasActiveBottomAd = useHasActiveBottomAd()
  const [modalOpen, setModalOpen] = useState(false)
  const [adCollapsed, setAdCollapsed] = useState(false)
  const [adRefreshCount, setAdRefreshCount] = useState(0)
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const modalTimerRef = useRef<number | null>(null)
  const toastTimerRef = useRef<number | null>(null)
  const lastAdRefreshRef = useRef<number>(0)
  const hasNavigatedRef = useRef(false)
  const initialModeRef = useRef(activeMode)
  const initialLangRef = useRef(lang)

  useEffect(() => {
    if (
      !hasNavigatedRef.current &&
      activeMode === initialModeRef.current &&
      lang === initialLangRef.current
    ) {
      return
    }
    hasNavigatedRef.current = true
    document.title = t.modes[activeMode].pageTitle
  }, [activeMode, lang, t])

  useEffect(() => {
    if (lastAdRefreshRef.current === 0) {
      lastAdRefreshRef.current = Date.now()
    }
  }, [])

  const maybeRefreshAds = useCallback(() => {
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return
    const now = Date.now()
    if (now - lastAdRefreshRef.current < AD_REFRESH_COOLDOWN_MS) return
    lastAdRefreshRef.current = now
    setAdRefreshCount((prev) => prev + 1)
  }, [])

  const clearModalTimer = useCallback(() => {
    if (modalTimerRef.current !== null) {
      window.clearTimeout(modalTimerRef.current)
      modalTimerRef.current = null
    }
  }, [])

  useEffect(() => {
    return () => {
      clearModalTimer()
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current)
      }
    }
  }, [clearModalTimer])

  const handleSelectMode = useCallback(
    (mode: GameMode) => {
      clearModalTimer()
      setModalOpen(false)
      if (mode !== activeMode) {
        maybeRefreshAds()
      }
      setActiveMode(mode)
    },
    [clearModalTimer, activeMode, maybeRefreshAds, setActiveMode]
  )

  const handleSelectPlayMode = useCallback(
    (next: PlayMode) => {
      clearModalTimer()
      setModalOpen(false)
      setPlayMode(next)
    },
    [clearModalTimer, setPlayMode]
  )

  const showToast = useCallback((message: string) => {
    setToastMessage(message)
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current)
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null)
      toastTimerRef.current = null
    }, 2400)
  }, [])

  const handleShare = useCallback(
    async (shareText: string) => {
      const ok = await copyToClipboard(shareText)
      showToast(ok ? t.toast.copied : t.toast.copyFailed)
    },
    [showToast, t.toast.copied, t.toast.copyFailed]
  )

  const handleComplete = useCallback(
    (mode: GameMode, won: boolean) => {
      completeRound(mode, won)
      clearModalTimer()
      // Allow flip / price count-up reveal animations to play before presenting the modal.
      const delay = mode === 'tetris' ? 780 : mode === 'weapon' || mode === 'ammo' ? 580 : 180
      modalTimerRef.current = window.setTimeout(() => {
        setModalOpen(true)
        modalTimerRef.current = null
      }, delay)
    },
    [clearModalTimer, completeRound]
  )

  const handleExtractTetris = useCallback(
    (encodedPlacements: string, won: boolean) => {
      submitGuess('tetris', encodedPlacements)
      handleComplete('tetris', won)
    },
    [submitGuess, handleComplete]
  )

  const currentModeMeta = useMemo(
    () => GAME_MODES.find((m) => m.id === activeMode) ?? GAME_MODES[0],
    [activeMode]
  )
  const activePool = POOL_BY_MODE[activeMode]
  const activeDaily = state.daily[activeMode]
  const activeStats = state.stats[activeMode]
  const activeEndless = endless[activeMode]
  const isEndless = playMode === 'endless'

  // Keep a valid random target assigned when browsing in Endless mode.
  useEffect(() => {
    if (isEndless) {
      ensureEndlessTarget(activeMode, activePool)
    }
  }, [isEndless, activeMode, activePool, ensureEndlessTarget])

  const fleaTarget = useMemo(() => getTargetForMode('flea', fleaItems), [getTargetForMode])
  const weaponTarget = useMemo(() => getTargetForMode('weapon', weapons), [getTargetForMode])
  const ammoTarget = useMemo(() => getTargetForMode('ammo', ammo), [getTargetForMode])
  const zoomedTarget = useMemo(
    () => getTargetForMode('zoomed', zoomedIcons),
    [getTargetForMode]
  )
  const tetrisSeedTarget = useMemo(
    () => getTargetForMode('tetris', TETRIS_SEED_POOL),
    [getTargetForMode]
  )
  const tetrisPuzzle = useMemo(() => {
    if (isEndless) {
      return generateSeededTetrisPuzzle(fleaItems, tetrisSeedTarget.id)
    }
    return generateDailyTetrisPuzzle(fleaItems, utcDate)
  }, [isEndless, tetrisSeedTarget.id, utcDate])
  const tetrisSolution = useMemo(
    () => solveOptimalBackpack(tetrisPuzzle.items),
    [tetrisPuzzle.items]
  )
  const connectionsSeedTarget = useMemo(
    () => getTargetForMode('connections', CONNECTIONS_SEED_POOL),
    [getTargetForMode]
  )
  const connectionsPuzzle = useMemo(() => {
    if (isEndless) {
      return generateSeededConnectionsPuzzle(
        weapons,
        ammo,
        fleaItems,
        connectionsSeedTarget.id
      )
    }
    return generateDailyConnectionsPuzzle(weapons, ammo, fleaItems, utcDate)
  }, [isEndless, connectionsSeedTarget.id, utcDate])

  const activeRoundState = isEndless ? activeEndless : activeDaily
  const isCompletedDaily = activeDaily.status !== 'playing'

  const nextUnfinishedMode = useMemo(() => {
    const startIdx = GAME_MODES.findIndex((m) => m.id === activeMode)
    for (let offset = 1; offset < GAME_MODES.length; offset += 1) {
      const candidate = GAME_MODES[(startIdx + offset) % GAME_MODES.length]
      if (state.daily[candidate.id].status === 'playing') {
        return candidate
      }
    }
    return null
  }, [activeMode, state.daily])

  const handleNextUnfinished = useCallback(() => {
    if (!nextUnfinishedMode) return
    clearModalTimer()
    setModalOpen(false)
    setPlayMode('daily')
    if (nextUnfinishedMode.id !== activeMode) {
      maybeRefreshAds()
    }
    setActiveMode(nextUnfinishedMode.id)
  }, [nextUnfinishedMode, clearModalTimer, setPlayMode, activeMode, maybeRefreshAds, setActiveMode])

  const handleNextEndlessForActive = useCallback(() => {
    clearModalTimer()
    setModalOpen(false)
    nextEndlessRound(activeMode, activePool)
  }, [clearModalTimer, nextEndlessRound, activeMode, activePool])

  const activeResult = useMemo<CompletedResultData | null>(() => {
    if (activeRoundState.status === 'playing') return null
    const won = activeRoundState.status === 'won'
    const guesses = activeRoundState.guesses

    if (activeMode === 'flea') {
      const evals = guesses
        .map((g) => parseRubInput(g))
        .filter((val): val is number => val !== null)
        .map((val) => evaluateFleaGuess(val, fleaTarget.avg24hPrice))
      const emojiGrid = buildFleaEmojiGrid(evals)
      const label = t.modes.flea.label
      return {
        mode: 'flea',
        modeLabel: label,
        won,
        attemptsUsed: evals.length,
        maxAttempts: MAX_FLEA_ATTEMPTS,
        answerName: localizedName(fleaTarget, lang),
        answerSubtext: t.flea.answerSubtext(
          formatRub(fleaTarget.avg24hPrice),
          localizedCategory(fleaTarget, lang)
        ),
        answerImage: fleaTarget.iconLink,
        emojiGrid,
        shareText: buildViralShareText({
          modeLabel: label,
          dayNumber,
          utcDate,
          attemptsUsed: evals.length,
          maxAttempts: MAX_FLEA_ATTEMPTS,
          won,
          isEndless,
          currentStreak: state.stats.flea.currentStreak,
          emojiGrid,
          endlessLabel: t.share.endless,
          streakLabel: t.share.streak(state.stats.flea.currentStreak),
        }),
      }
    }

    if (activeMode === 'weapon') {
      const evals = guesses
        .map((id) => weaponById.get(id))
        .filter((w): w is Weapon => Boolean(w))
        .map((w) => evaluateWeaponGuess(w, weaponTarget))
      const emojiGrid = buildWeaponEmojiGrid(evals)
      const label = t.modes.weapon.label
      return {
        mode: 'weapon',
        modeLabel: label,
        won,
        attemptsUsed: evals.length,
        maxAttempts: MAX_WEAPON_ATTEMPTS,
        answerName: localizedName(weaponTarget, lang),
        answerSubtext: `${weaponTarget.caliber} · ${weaponTarget.fireRate} RPM · ${weaponTarget.width}x${weaponTarget.height}`,
        answerImage: weaponTarget.iconLink,
        emojiGrid,
        shareText: buildViralShareText({
          modeLabel: label,
          dayNumber,
          utcDate,
          attemptsUsed: evals.length,
          maxAttempts: MAX_WEAPON_ATTEMPTS,
          won,
          isEndless,
          currentStreak: state.stats.weapon.currentStreak,
          emojiGrid,
          endlessLabel: t.share.endless,
          streakLabel: t.share.streak(state.stats.weapon.currentStreak),
        }),
      }
    }

    if (activeMode === 'ammo') {
      const evals = guesses
        .map((id) => ammoById.get(id))
        .filter((a): a is Ammo => Boolean(a))
        .map((a) => evaluateAmmoGuess(a, ammoTarget))
      const emojiGrid = buildAmmoEmojiGrid(evals)
      const label = t.modes.ammo.label
      return {
        mode: 'ammo',
        modeLabel: label,
        won,
        attemptsUsed: evals.length,
        maxAttempts: MAX_AMMO_ATTEMPTS,
        answerName: localizedName(ammoTarget, lang),
        answerSubtext: `DMG ${ammoTarget.damage} · PEN ${ammoTarget.penetrationPower} · ARM ${ammoTarget.armorDamage}%`,
        answerImage: ammoTarget.iconLink,
        emojiGrid,
        shareText: buildViralShareText({
          modeLabel: label,
          dayNumber,
          utcDate,
          attemptsUsed: evals.length,
          maxAttempts: MAX_AMMO_ATTEMPTS,
          won,
          isEndless,
          currentStreak: state.stats.ammo.currentStreak,
          emojiGrid,
          endlessLabel: t.share.endless,
          streakLabel: t.share.streak(state.stats.ammo.currentStreak),
        }),
      }
    }

    if (activeMode === 'tetris') {
      const placements = decodeBackpackPlacements(guesses[0], tetrisPuzzle.items)
      const evalResult = evaluateBackpack(placements, tetrisPuzzle.items, tetrisSolution)
      const itemById = new Map(tetrisPuzzle.items.map((item) => [item.id, item]))
      const showcaseItem =
        placements
          .map((p) => itemById.get(p.itemId))
          .filter((item): item is FleaItem => Boolean(item))
          .sort((a, b) => b.avg24hPrice - a.avg24hPrice)[0] ??
        itemById.get(tetrisSolution.optimalPlacements[0]?.itemId ?? '') ??
        tetrisPuzzle.items[0]
      const rankLabel = t.tetris.ranks[evalResult.rank.code].label
      const label = t.modes.tetris.label

      return {
        mode: 'tetris',
        modeLabel: label,
        won: evalResult.won,
        attemptsUsed: 1,
        maxAttempts: 1,
        answerLabel: t.tetris.answerLabel,
        answerName: `₽${formatRub(evalResult.playerValue)} · ${rankLabel}`,
        answerSubtext: t.tetris.shareSubtext(
          evalResult.efficiency,
          formatRub(evalResult.optimalValue),
          evalResult.usedSlots
        ),
        answerImage: showcaseItem.iconLink,
        emojiGrid: evalResult.emojiGrid,
        scoreBadge: `${evalResult.efficiency}% · ${rankLabel}`,
        shareText: buildViralShareText({
          modeLabel: label,
          dayNumber,
          utcDate,
          attemptsUsed: 1,
          maxAttempts: 1,
          won: evalResult.won,
          isEndless,
          currentStreak: state.stats.tetris.currentStreak,
          emojiGrid: evalResult.emojiGrid,
          scoreText: `${evalResult.efficiency}% (${rankLabel})`,
          endlessLabel: t.share.endless,
          streakLabel: t.share.streak(state.stats.tetris.currentStreak),
        }),
      }
    }

    if (activeMode === 'connections') {
      const summary = evaluateConnectionsState(connectionsPuzzle, guesses)
      const showcaseCard =
        summary.solvedGroups[0]?.cards[0] ?? connectionsPuzzle.cards[0]
      const label = t.modes.connections.label
      return {
        mode: 'connections',
        modeLabel: label,
        won: summary.status === 'won',
        attemptsUsed: summary.mistakesUsed,
        maxAttempts: MAX_CONNECTIONS_MISTAKES,
        answerLabel: t.connections.answerLabel,
        answerName: t.connections.answerName(summary.solvedGroups.length),
        answerSubtext: t.connections.answerSubtext(
          summary.mistakesUsed,
          MAX_CONNECTIONS_MISTAKES,
          utcDate
        ),
        answerImage: showcaseCard.iconLink,
        emojiGrid: summary.emojiGrid,
        scoreBadge: t.connections.scoreBadge(summary.mistakesUsed, MAX_CONNECTIONS_MISTAKES),
        shareText: buildConnectionsShareText({
          dayNumber,
          utcDate,
          isEndless,
          currentStreak: state.stats.connections.currentStreak,
          emojiGrid: summary.emojiGrid,
          modeLabel: label,
          endlessLabel: t.share.endless,
          streakLabel: t.share.streak(state.stats.connections.currentStreak),
        }),
      }
    }

    const emojiGrid = buildZoomedEmojiGrid(guesses, zoomedTarget.id)
    const label = t.modes.zoomed.label
    return {
      mode: 'zoomed',
      modeLabel: label,
      won,
      attemptsUsed: guesses.length,
      maxAttempts: MAX_ZOOMED_ATTEMPTS,
      answerName: localizedName(zoomedTarget, lang),
      answerSubtext: `${lang === 'ru' ? zoomedTarget.categoryRu : zoomedTarget.category} · ${zoomedTarget.source === 'weapon' ? t.zoom.weaponSource : t.zoom.fleaSource}`,
      answerImage: zoomedTarget.iconLink,
      emojiGrid,
      shareText: buildViralShareText({
        modeLabel: label,
        dayNumber,
        utcDate,
        attemptsUsed: guesses.length,
        maxAttempts: MAX_ZOOMED_ATTEMPTS,
        won,
        isEndless,
        currentStreak: state.stats.zoomed.currentStreak,
        emojiGrid,
        endlessLabel: t.share.endless,
        streakLabel: t.share.streak(state.stats.zoomed.currentStreak),
      }),
    }
  }, [
    activeRoundState.status,
    activeRoundState.guesses,
    activeMode,
    fleaTarget,
    weaponTarget,
    ammoTarget,
    zoomedTarget,
    tetrisPuzzle,
    tetrisSolution,
    connectionsPuzzle,
    utcDate,
    dayNumber,
    isEndless,
    state.stats,
    lang,
    t,
  ])

  const nextEndlessLabel = t.modes[activeMode].nextEndlessLabel
  const nextUnfinishedLabel = nextUnfinishedMode
    ? t.modes[nextUnfinishedMode.id].label
    : undefined

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar
        activeMode={activeMode}
        playMode={playMode}
        countdown={countdown.formatted}
        utcDate={utcDate}
        dayNumber={dayNumber}
        dailyState={state.daily}
        onSelectMode={handleSelectMode}
        onSelectPlayMode={handleSelectPlayMode}
      />

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-8">
        <div className="flex items-start justify-center gap-6">
          <SideAdSlot id="ad-left" refreshKey={adRefreshCount} />

          <div
            className={`w-full min-w-0 space-y-6 ${
              activeMode === 'tetris' ? 'max-w-5xl' : 'max-w-3xl'
            }`}
          >
            {/* Active mode banner & stats strip */}
            <section className="tactical-card rounded-sm p-5 sm:p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-5">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-eft-accent">
                {currentModeMeta.tag}
              </span>
              <span className="text-eft-border-strong">•</span>
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-sm font-mono text-[10px] uppercase tracking-widest border ${
                  playMode === 'daily'
                    ? 'bg-eft-accent-muted border-eft-border-accent text-eft-accent-bright'
                    : 'bg-eft-olive-muted border-eft-border-strong text-eft-text-secondary'
                }`}
              >
                {playMode === 'daily' ? (
                  <span>{t.playMode.dailyBadge(dayNumber)}</span>
                ) : (
                  <>
                    <InfinityIcon className="w-3 h-3" />
                    <span>{t.playMode.endlessBadge(activeEndless.round)}</span>
                  </>
                )}
              </span>

              {playMode === 'daily' && isCompletedDaily && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-eft-correct-bg border border-eft-correct text-eft-correct font-mono text-[10px] uppercase tracking-widest">
                  <CheckIcon className="w-3 h-3" />
                  <span>{activeDaily.status === 'won' ? t.playMode.cleared : t.playMode.completed}</span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-3">
              <ModeIcon mode={activeMode} className="w-6 h-6 text-eft-accent shrink-0" />
              <h1 className="font-display font-bold text-3xl uppercase tracking-wide text-eft-text">
                {t.modes[activeMode].label}
              </h1>
            </div>

            <p className="text-sm text-eft-text-secondary max-w-2xl">
              {t.modes[activeMode].description}
            </p>
          </div>

          {/* Per-mode daily stats */}
          <div className="grid grid-cols-3 gap-2.5 shrink-0">
            <div className="rounded-sm border border-eft-border bg-eft-bg-deep px-3.5 py-2.5 min-w-[92px]">
              <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-eft-text-muted">
                <FlameIcon className="w-3 h-3 text-eft-accent" />
                <span>{t.stats.streak}</span>
              </div>
              <p className="stat-mono text-xl font-bold text-eft-text mt-1">
                {activeStats.currentStreak}
              </p>
            </div>

            <div className="rounded-sm border border-eft-border bg-eft-bg-deep px-3.5 py-2.5 min-w-[92px]">
              <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-eft-text-muted">
                <AwardIcon className="w-3 h-3 text-eft-accent" />
                <span>{t.stats.max}</span>
              </div>
              <p className="stat-mono text-xl font-bold text-eft-text mt-1">
                {activeStats.maxStreak}
              </p>
            </div>

            <div className="rounded-sm border border-eft-border bg-eft-bg-deep px-3.5 py-2.5 min-w-[92px]">
              <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-eft-text-muted">
                <TrophyIcon className="w-3 h-3 text-eft-accent" />
                <span>{t.stats.wins}</span>
              </div>
              <p className="stat-mono text-xl font-bold text-eft-text mt-1">
                {activeStats.totalWins}
              </p>
            </div>
          </div>
        </section>

        {/* Active game board */}
        {activeMode === 'flea' ? (
          <FleaPriceGame
            key={`${playMode}:${fleaTarget.id}`}
            target={fleaTarget}
            guesses={activeRoundState.guesses}
            status={activeRoundState.status}
            stats={activeStats}
            dayNumber={dayNumber}
            utcDate={utcDate}
            countdown={countdown.formatted}
            isEndless={isEndless}
            nextUnfinishedLabel={nextUnfinishedLabel}
            onNextUnfinished={nextUnfinishedMode ? handleNextUnfinished : undefined}
            onSubmitGuess={(guess) => submitGuess('flea', guess)}
            onComplete={(won) => handleComplete('flea', won)}
            onNextEndless={handleNextEndlessForActive}
            onShare={handleShare}
            onOpenModal={() => setModalOpen(true)}
          />
        ) : activeMode === 'weapon' ? (
          <WeaponGame
            key={`${playMode}:${weaponTarget.id}`}
            weapons={weapons}
            target={weaponTarget}
            guesses={activeRoundState.guesses}
            status={activeRoundState.status}
            stats={activeStats}
            dayNumber={dayNumber}
            utcDate={utcDate}
            countdown={countdown.formatted}
            isEndless={isEndless}
            nextUnfinishedLabel={nextUnfinishedLabel}
            onNextUnfinished={nextUnfinishedMode ? handleNextUnfinished : undefined}
            onSubmitGuess={(weaponId) => submitGuess('weapon', weaponId)}
            onComplete={(won) => handleComplete('weapon', won)}
            onNextEndless={handleNextEndlessForActive}
            onShare={handleShare}
            onOpenModal={() => setModalOpen(true)}
          />
        ) : activeMode === 'ammo' ? (
          <AmmoGame
            key={`${playMode}:${ammoTarget.id}`}
            ammoList={ammo}
            target={ammoTarget}
            guesses={activeRoundState.guesses}
            status={activeRoundState.status}
            stats={activeStats}
            dayNumber={dayNumber}
            utcDate={utcDate}
            countdown={countdown.formatted}
            isEndless={isEndless}
            nextUnfinishedLabel={nextUnfinishedLabel}
            onNextUnfinished={nextUnfinishedMode ? handleNextUnfinished : undefined}
            onSubmitGuess={(ammoId) => submitGuess('ammo', ammoId)}
            onComplete={(won) => handleComplete('ammo', won)}
            onNextEndless={handleNextEndlessForActive}
            onShare={handleShare}
            onOpenModal={() => setModalOpen(true)}
          />
        ) : activeMode === 'zoomed' ? (
          <ZoomedIconGame
            key={`${playMode}:${zoomedTarget.id}`}
            items={zoomedIcons}
            target={zoomedTarget}
            guesses={activeRoundState.guesses}
            status={activeRoundState.status}
            stats={activeStats}
            dayNumber={dayNumber}
            utcDate={utcDate}
            countdown={countdown.formatted}
            isEndless={isEndless}
            nextUnfinishedLabel={nextUnfinishedLabel}
            onNextUnfinished={nextUnfinishedMode ? handleNextUnfinished : undefined}
            onSubmitGuess={(itemId) => submitGuess('zoomed', itemId)}
            onComplete={(won) => handleComplete('zoomed', won)}
            onNextEndless={handleNextEndlessForActive}
            onShare={handleShare}
            onOpenModal={() => setModalOpen(true)}
          />
        ) : activeMode === 'tetris' ? (
          <ExtractTetrisMode
            key={`${playMode}:${tetrisPuzzle.seedKey}`}
            items={tetrisPuzzle.items}
            totalArea={tetrisPuzzle.totalArea}
            solution={tetrisSolution}
            savedGuesses={activeRoundState.guesses}
            status={activeRoundState.status}
            stats={activeStats}
            dayNumber={dayNumber}
            utcDate={utcDate}
            countdown={countdown.formatted}
            isEndless={isEndless}
            nextUnfinishedLabel={nextUnfinishedLabel}
            onNextUnfinished={nextUnfinishedMode ? handleNextUnfinished : undefined}
            onSubmitExtract={handleExtractTetris}
            onNextEndless={handleNextEndlessForActive}
            onShare={handleShare}
            onOpenModal={() => setModalOpen(true)}
          />
        ) : (
          <ConnectionsMode
            key={`${playMode}:${connectionsPuzzle.seedKey}`}
            puzzle={connectionsPuzzle}
            rawGuesses={activeRoundState.guesses}
            status={activeRoundState.status}
            stats={activeStats}
            dayNumber={dayNumber}
            utcDate={utcDate}
            countdown={countdown.formatted}
            isEndless={isEndless}
            nextUnfinishedLabel={nextUnfinishedLabel}
            onNextUnfinished={nextUnfinishedMode ? handleNextUnfinished : undefined}
            onSubmitGuess={(encoded) => submitGuess('connections', encoded)}
            onComplete={(won) => handleComplete('connections', won)}
            onNextEndless={handleNextEndlessForActive}
            onShare={handleShare}
            onOpenModal={() => setModalOpen(true)}
          />
        )}

            {/* Collapsible below-the-fold guide for players and search indexing */}
            <section
              aria-label={t.about.sectionAria}
              className="tactical-card rounded-sm"
            >
              <details className="group">
                <summary className="list-none cursor-pointer px-5 py-4 flex items-center justify-between gap-4 select-none focus:outline-none focus-visible:ring-1 focus-visible:ring-eft-accent rounded-sm [&::-webkit-details-marker]:hidden">
                  <div className="min-w-0">
                    <span className="block font-mono text-[10px] uppercase tracking-[0.2em] text-eft-accent">
                      {t.about.eyebrow}
                    </span>
                    <h2 className="font-display font-bold text-xl uppercase tracking-wide text-eft-text leading-tight mt-0.5">
                      {t.about.title}
                    </h2>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="hidden sm:inline font-mono text-[11px] uppercase tracking-wider text-eft-text-muted">
                      {t.about.summary}
                    </span>
                    <span className="inline-flex h-7 w-7 items-center justify-center rounded-sm border border-eft-border bg-eft-bg-deep text-eft-text-secondary transition-transform duration-200 group-open:rotate-180">
                      <ChevronDownIcon className="w-4 h-4" />
                    </span>
                  </div>
                </summary>

                <div className="px-5 pb-5 pt-4 border-t border-eft-border space-y-5 text-sm text-eft-text-secondary leading-relaxed">
                  <p>{t.about.intro}</p>

                  <div className="space-y-3">
                    <h2 className="font-display font-semibold text-base uppercase tracking-wider text-eft-accent-bright">
                      {t.about.modesHeading}
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {t.about.modes.map((item) => (
                        <div
                          key={item.mode}
                          className="rounded-sm border border-eft-border bg-eft-bg-deep p-3 space-y-1"
                        >
                          <div className="flex items-center gap-2 text-eft-text font-semibold text-xs font-mono uppercase tracking-wider">
                            <ModeIcon mode={item.mode} className="w-3.5 h-3.5 text-eft-accent shrink-0" />
                            <span>{item.name}</span>
                          </div>
                          <p className="text-xs text-eft-text-secondary leading-relaxed">
                            {item.detail}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <h2 className="font-display font-semibold text-base uppercase tracking-wider text-eft-accent-bright">
                      {t.about.faqHeading}
                    </h2>
                    <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {t.about.faqs.map((faq) => (
                        <div
                          key={faq.question}
                          className="rounded-sm border border-eft-border bg-eft-bg-deep p-3 space-y-1"
                        >
                          <dt className="text-xs font-semibold text-eft-text">
                            {faq.question}
                          </dt>
                          <dd className="text-xs text-eft-text-secondary leading-relaxed">
                            {faq.answer}
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                </div>
              </details>
            </section>
          </div>

          <SideAdSlot id="ad-right" refreshKey={adRefreshCount} />
        </div>
      </main>

      <footer
        className={`border-t border-eft-border pt-4 ${
          hasActiveBottomAd && !adCollapsed ? 'pb-[76px] md:pb-[118px]' : 'pb-6'
        }`}
      >
        <div className="max-w-3xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] font-mono text-eft-text-muted">
          <span>
            DailyRaid · {t.footer.dataFrom}{' '}
            <a
              href="https://tarkov.dev"
              target="_blank"
              rel="noreferrer"
              className="text-eft-text-secondary hover:text-eft-accent underline underline-offset-2"
            >
              tarkov.dev
            </a>
          </span>
          <span>{t.footer.disclaimer}</span>
        </div>
      </footer>

      <BottomAdBanner
        collapsed={adCollapsed}
        refreshKey={adRefreshCount}
        onToggleCollapse={() => setAdCollapsed((prev) => !prev)}
      />

      <ResultModal
        open={modalOpen}
        result={activeResult}
        stats={activeStats}
        dayNumber={dayNumber}
        countdown={countdown.formatted}
        isEndless={isEndless}
        nextUnfinishedModeLabel={nextUnfinishedLabel ?? null}
        nextEndlessLabel={nextEndlessLabel}
        onClose={() => setModalOpen(false)}
        onShare={handleShare}
        onNextUnfinished={nextUnfinishedMode ? handleNextUnfinished : undefined}
        onNextEndless={isEndless ? handleNextEndlessForActive : undefined}
      />

      {/* Clipboard toast notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className={`pointer-events-none fixed left-1/2 -translate-x-1/2 z-[60] inline-flex items-center gap-2 px-4 py-2 rounded-sm border border-eft-correct bg-eft-bg-deep text-eft-text font-mono text-xs uppercase tracking-wider ${
            hasActiveBottomAd && !adCollapsed ? 'bottom-20 md:bottom-28' : 'bottom-6'
          }`}
        >
          <CheckIcon className="w-3.5 h-3.5 text-eft-correct" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  )
}

export default App
