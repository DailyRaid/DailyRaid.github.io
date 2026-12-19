import { useLang } from '../i18n/LanguageContext'
import {
  GAME_MODES,
  type GameMode,
  type ModeDailyState,
  type PlayMode,
} from '../types/game'
import { CalendarIcon, CheckIcon, ClockIcon, InfinityIcon, ModeIcon } from './Icons'

interface NavbarProps {
  activeMode: GameMode
  playMode: PlayMode
  countdown: string
  utcDate: string
  dayNumber: number
  dailyState: Record<GameMode, ModeDailyState>
  onSelectMode: (mode: GameMode) => void
  onSelectPlayMode: (playMode: PlayMode) => void
}

export function Navbar({
  activeMode,
  playMode,
  countdown,
  utcDate,
  dayNumber,
  dailyState,
  onSelectMode,
  onSelectPlayMode,
}: NavbarProps) {
  const { lang, setLang, t } = useLang()

  const completedCount = GAME_MODES.filter(
    (m) => dailyState[m.id].status !== 'playing'
  ).length

  return (
    <header className="sticky top-0 z-20 border-b border-eft-border bg-eft-bg-deep">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Top utility bar */}
        <div className="min-h-16 py-2.5 flex flex-wrap items-center justify-between gap-3">
          {/* Brand logo */}
          <button
            type="button"
            onClick={() => onSelectMode('flea')}
            className="flex flex-col items-start text-left cursor-pointer shrink-0 focus:outline-none focus-visible:ring-1 focus-visible:ring-eft-accent rounded-sm"
            aria-label={t.brand.homeAria}
          >
            <img
              src="/logo.png"
              alt="DailyRaid"
              width={2688}
              height={1512}
              loading="eager"
              decoding="async"
              fetchPriority="high"
              className="h-14 sm:h-16 md:h-20 w-auto object-contain block -my-2 sm:-my-3"
            />
            <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-eft-text-muted mt-0.5 leading-none">
              {t.brand.raidLabel(dayNumber, completedCount, GAME_MODES.length)}
            </span>
          </button>

          {/* Right controls: Language switch + UTC countdown + Daily/Endless toggle */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
            {/* Compact EN | RU switch */}
            <div
              role="group"
              aria-label="Language"
              className="inline-flex rounded-sm border border-eft-border bg-eft-bg p-0.5"
            >
              <button
                type="button"
                onClick={() => setLang('en')}
                aria-pressed={lang === 'en'}
                className={`px-2 py-1 rounded-[2px] text-[11px] font-mono uppercase tracking-wider transition-colors cursor-pointer ${
                  lang === 'en'
                    ? 'bg-eft-accent-muted text-eft-accent-bright border border-eft-border-accent'
                    : 'text-eft-text-muted hover:text-eft-text border border-transparent'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => setLang('ru')}
                aria-pressed={lang === 'ru'}
                className={`px-2 py-1 rounded-[2px] text-[11px] font-mono uppercase tracking-wider transition-colors cursor-pointer ${
                  lang === 'ru'
                    ? 'bg-eft-accent-muted text-eft-accent-bright border border-eft-border-accent'
                    : 'text-eft-text-muted hover:text-eft-text border border-transparent'
                }`}
              >
                RU
              </button>
            </div>

            <div
              className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-sm bg-eft-card border border-eft-border"
              title={t.brand.utcTooltip(utcDate)}
            >
              <ClockIcon className="w-3.5 h-3.5 text-eft-accent shrink-0" />
              <div className="flex items-baseline gap-1.5 leading-none">
                <span className="hidden sm:inline text-[10px] font-mono uppercase tracking-[0.16em] text-eft-text-muted">
                  {t.brand.utcReset}
                </span>
                <span className="stat-mono text-xs sm:text-sm font-semibold text-eft-text tracking-wider">
                  {countdown}
                </span>
              </div>
            </div>

            <div
              role="group"
              aria-label={t.playMode.groupAria}
              className="inline-flex rounded-sm border border-eft-border bg-eft-bg p-0.5"
            >
              <button
                type="button"
                onClick={() => onSelectPlayMode('daily')}
                aria-pressed={playMode === 'daily'}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] text-[11px] font-mono uppercase tracking-wider transition-colors cursor-pointer ${
                  playMode === 'daily'
                    ? 'bg-eft-accent-muted text-eft-accent-bright border border-eft-border-accent'
                    : 'text-eft-text-muted hover:text-eft-text border border-transparent'
                }`}
              >
                <CalendarIcon className="w-3 h-3" />
                <span>{t.playMode.daily}</span>
              </button>
              <button
                type="button"
                onClick={() => onSelectPlayMode('endless')}
                aria-pressed={playMode === 'endless'}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] text-[11px] font-mono uppercase tracking-wider transition-colors cursor-pointer ${
                  playMode === 'endless'
                    ? 'bg-eft-olive-muted text-eft-text border border-eft-border-strong'
                    : 'text-eft-text-muted hover:text-eft-text border border-transparent'
                }`}
              >
                <InfinityIcon className="w-3.5 h-3.5" />
                <span>{t.playMode.endless}</span>
              </button>
            </div>
          </div>
        </div>

        {/* 6-tab mode switcher */}
        <nav
          aria-label={t.playMode.navAria}
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5 pb-2.5 pt-1 border-t border-eft-border/70"
        >
          {GAME_MODES.map((mode) => {
            const isActive = activeMode === mode.id
            const modeDaily = dailyState[mode.id]
            const isCompleted = modeDaily.status !== 'playing'
            const isWon = modeDaily.status === 'won'
            const localizedMode = t.modes[mode.id]

            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => onSelectMode(mode.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex items-center justify-center gap-2 px-3 py-2 rounded-sm border text-xs sm:text-sm font-display font-semibold uppercase tracking-[0.09em] transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-eft-card-elevated border-eft-border-accent text-eft-accent-bright border-b-2 border-b-eft-accent'
                    : 'bg-eft-card/60 border-eft-border text-eft-text-secondary hover:text-eft-text hover:border-eft-border-strong hover:bg-eft-card'
                }`}
              >
                <ModeIcon
                  mode={mode.id}
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-eft-accent' : 'text-eft-text-muted'
                  }`}
                />
                <span className="truncate">{localizedMode.tabLabel}</span>

                {isCompleted && (
                  <span
                    className="inline-flex items-center justify-center h-4 w-4 rounded-[2px] bg-eft-correct text-eft-text shrink-0"
                    title={
                      isWon
                        ? localizedMode.completedTooltip(modeDaily.guesses.length)
                        : localizedMode.finishedTooltip
                    }
                    aria-label={isWon ? t.playMode.cleared : t.playMode.completed}
                  >
                    <CheckIcon className="w-2.5 h-2.5" />
                  </span>
                )}
              </button>
            )
          })}
        </nav>
      </div>
    </header>
  )
}
