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
  const completedCount = GAME_MODES.filter(
    (m) => dailyState[m.id].status !== 'playing'
  ).length

  return (
    <header className="sticky top-0 z-20 border-b border-eft-border bg-eft-bg-deep/95 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-4 sm:px-6">
        {/* Top utility bar */}
        <div className="min-h-16 py-2.5 flex flex-wrap items-center justify-between gap-3">
          {/* Brand title */}
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-sm border border-eft-border-accent bg-eft-accent-muted flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
              <span className="font-display font-bold text-eft-accent-bright text-xl tracking-wider leading-none">
                D
              </span>
            </div>
            <div className="leading-none">
              <h1 className="font-display font-bold text-xl sm:text-2xl tracking-[0.14em] uppercase text-eft-text">
                Daily<span className="text-eft-accent">Raid</span>
              </h1>
              <p className="text-[10px] font-mono uppercase tracking-[0.2em] text-eft-text-muted mt-1">
                Raid #{dayNumber} · {completedCount}/{GAME_MODES.length} Done
              </p>
            </div>
          </div>

          {/* Right controls: UTC countdown + Daily/Endless toggle */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div
              className="flex items-center gap-2 px-3 py-1.5 rounded-sm bg-eft-card border border-eft-border"
              title={`Daily targets reset at 00:00 UTC (current date: ${utcDate})`}
            >
              <ClockIcon className="w-3.5 h-3.5 text-eft-accent shrink-0" />
              <div className="flex items-baseline gap-1.5 leading-none">
                <span className="hidden sm:inline text-[10px] font-mono uppercase tracking-[0.16em] text-eft-text-muted">
                  UTC Reset
                </span>
                <span className="stat-mono text-xs sm:text-sm font-semibold text-eft-text tracking-wider">
                  {countdown}
                </span>
              </div>
            </div>

            <div
              role="group"
              aria-label="Play mode"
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
                <span>Daily</span>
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
                <span>Endless</span>
              </button>
            </div>
          </div>
        </div>

        {/* 6-tab mode switcher */}
        <nav
          aria-label="Game modes"
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5 pb-2.5 pt-1 border-t border-eft-border/70"
        >
          {GAME_MODES.map((mode) => {
            const isActive = activeMode === mode.id
            const modeDaily = dailyState[mode.id]
            const isCompleted = modeDaily.status !== 'playing'
            const isWon = modeDaily.status === 'won'

            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => onSelectMode(mode.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex items-center justify-center gap-2 px-3 py-2 rounded-sm border text-xs sm:text-sm font-display font-semibold uppercase tracking-[0.09em] transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-eft-card-elevated border-eft-border-accent text-eft-accent-bright shadow-[inset_0_-2px_0_var(--color-eft-accent)]'
                    : 'bg-eft-card/60 border-eft-border text-eft-text-secondary hover:text-eft-text hover:border-eft-border-strong hover:bg-eft-card'
                }`}
              >
                <ModeIcon
                  mode={mode.id}
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-eft-accent' : 'text-eft-text-muted'
                  }`}
                />
                <span className="truncate">{mode.tabLabel ?? mode.label}</span>

                {isCompleted && (
                  <span
                    className="inline-flex items-center justify-center h-4 w-4 rounded-full bg-eft-correct text-eft-text shrink-0 shadow-sm"
                    title={
                      isWon
                        ? mode.id === 'tetris'
                          ? 'Extracted today'
                          : mode.id === 'connections'
                            ? 'Decoded today'
                            : `Completed today (${modeDaily.guesses.length} guesses)`
                        : 'Finished for today'
                    }
                    aria-label={isWon ? 'Completed today (won)' : 'Completed today'}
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
