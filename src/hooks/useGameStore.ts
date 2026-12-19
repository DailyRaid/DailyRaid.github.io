import { useCallback, useEffect, useState } from 'react'
import {
  GAME_MODE_IDS,
  type EndlessRoundState,
  type GameMode,
  type GameStatus,
  type GameStoreState,
  type ModeDailyState,
  type ModeStats,
  type PlayMode,
} from '../types/game'
import {
  getDailyNumber,
  getDailyTarget,
  getRandomTarget,
  getUtcDateString,
} from '../utils/dailySeed'

export const STORAGE_KEY = 'tarkovdle:state:v1'
const STORE_VERSION = 1

function createEmptyDailyMode(): ModeDailyState {
  return {
    guesses: [],
    status: 'playing',
    lastCompletedDate: null,
    lastWonDate: null,
  }
}

function createEmptyStats(): ModeStats {
  return {
    currentStreak: 0,
    maxStreak: 0,
    totalWins: 0,
  }
}

function createEmptyEndlessMode(): EndlessRoundState {
  return {
    targetId: null,
    guesses: [],
    status: 'playing',
    round: 1,
  }
}

export function createDefaultState(utcDate: string = getUtcDateString()): GameStoreState {
  const daily = {} as Record<GameMode, ModeDailyState>
  const stats = {} as Record<GameMode, ModeStats>
  for (const mode of GAME_MODE_IDS) {
    daily[mode] = createEmptyDailyMode()
    stats[mode] = createEmptyStats()
  }
  return {
    version: STORE_VERSION,
    date: utcDate,
    playMode: 'daily',
    daily,
    stats,
  }
}

function createDefaultEndlessState(): Record<GameMode, EndlessRoundState> {
  const endless = {} as Record<GameMode, EndlessRoundState>
  for (const mode of GAME_MODE_IDS) {
    endless[mode] = createEmptyEndlessMode()
  }
  return endless
}

function isValidStatus(value: unknown): value is GameStatus {
  return value === 'playing' || value === 'won' || value === 'lost'
}

function sanitizeNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : 0
}

/**
 * Resets daily guess boards when the UTC date changes while preserving all streaks and win totals.
 */
export function rolloverIfNeeded(state: GameStoreState, currentUtcDate: string): GameStoreState {
  if (state.date === currentUtcDate) return state

  const nextDaily = {} as Record<GameMode, ModeDailyState>
  for (const mode of GAME_MODE_IDS) {
    const prev = state.daily[mode]
    nextDaily[mode] = {
      guesses: [],
      status: 'playing',
      lastCompletedDate: prev.lastCompletedDate,
      lastWonDate: prev.lastWonDate,
    }
  }

  return {
    ...state,
    date: currentUtcDate,
    daily: nextDaily,
  }
}

export function parseStoredState(raw: string | null, currentUtcDate: string): GameStoreState {
  if (!raw) return createDefaultState(currentUtcDate)

  try {
    const parsed = JSON.parse(raw) as Partial<GameStoreState> | null
    if (!parsed || typeof parsed !== 'object' || typeof parsed.date !== 'string') {
      return createDefaultState(currentUtcDate)
    }

    const base = createDefaultState(parsed.date)
    base.playMode = parsed.playMode === 'endless' ? 'endless' : 'daily'

    for (const mode of GAME_MODE_IDS) {
      const storedDaily = parsed.daily?.[mode]
      if (storedDaily && typeof storedDaily === 'object') {
        base.daily[mode] = {
          guesses: Array.isArray(storedDaily.guesses)
            ? storedDaily.guesses.filter((g): g is string => typeof g === 'string')
            : [],
          status: isValidStatus(storedDaily.status) ? storedDaily.status : 'playing',
          lastCompletedDate:
            typeof storedDaily.lastCompletedDate === 'string'
              ? storedDaily.lastCompletedDate
              : null,
          lastWonDate:
            typeof storedDaily.lastWonDate === 'string' ? storedDaily.lastWonDate : null,
        }
      }

      const storedStats = parsed.stats?.[mode]
      if (storedStats && typeof storedStats === 'object') {
        const currentStreak = sanitizeNumber(storedStats.currentStreak)
        const maxStreak = Math.max(currentStreak, sanitizeNumber(storedStats.maxStreak))
        base.stats[mode] = {
          currentStreak,
          maxStreak,
          totalWins: sanitizeNumber(storedStats.totalWins),
        }
      }
    }

    return rolloverIfNeeded(base, currentUtcDate)
  } catch {
    return createDefaultState(currentUtcDate)
  }
}

export function applyDailyGuess(
  state: GameStoreState,
  mode: GameMode,
  guess: string
): GameStoreState {
  const modeState = state.daily[mode]
  if (modeState.status !== 'playing') return state

  return {
    ...state,
    daily: {
      ...state.daily,
      [mode]: {
        ...modeState,
        guesses: [...modeState.guesses, guess],
      },
    },
  }
}

export function applyDailyCompletion(
  state: GameStoreState,
  mode: GameMode,
  won: boolean
): GameStoreState {
  const modeState = state.daily[mode]
  if (modeState.status !== 'playing' || modeState.lastCompletedDate === state.date) {
    return state
  }

  const prevStats = state.stats[mode]
  const nextCurrentStreak = won ? prevStats.currentStreak + 1 : 0
  const nextMaxStreak = Math.max(prevStats.maxStreak, nextCurrentStreak)
  const nextTotalWins = won ? prevStats.totalWins + 1 : prevStats.totalWins

  return {
    ...state,
    daily: {
      ...state.daily,
      [mode]: {
        ...modeState,
        status: won ? 'won' : 'lost',
        lastCompletedDate: state.date,
        lastWonDate: won ? state.date : modeState.lastWonDate,
      },
    },
    stats: {
      ...state.stats,
      [mode]: {
        currentStreak: nextCurrentStreak,
        maxStreak: nextMaxStreak,
        totalWins: nextTotalWins,
      },
    },
  }
}

function loadInitialState(): GameStoreState {
  const today = getUtcDateString()
  if (typeof window === 'undefined') return createDefaultState(today)
  try {
    return parseStoredState(window.localStorage.getItem(STORAGE_KEY), today)
  } catch {
    return createDefaultState(today)
  }
}

export function useGameStore() {
  const [state, setState] = useState<GameStoreState>(loadInitialState)
  const [activeMode, setActiveMode] = useState<GameMode>('flea')
  const [endless, setEndless] = useState<Record<GameMode, EndlessRoundState>>(
    createDefaultEndlessState
  )

  // Persist daily progress, streaks, stats, and playMode preference to localStorage.
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // Ignore storage quota or private-browsing errors.
    }
  }, [state])

  // Sync across browser tabs if another tab updates progress or rolls over the day.
  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY) return
      setState(parseStoredState(event.newValue, getUtcDateString()))
    }
    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [])

  const syncUtcDate = useCallback((nextUtcDate: string) => {
    setState((prev) => rolloverIfNeeded(prev, nextUtcDate))
  }, [])

  const setPlayMode = useCallback((playMode: PlayMode) => {
    setState((prev) => (prev.playMode === playMode ? prev : { ...prev, playMode }))
  }, [])

  const togglePlayMode = useCallback(() => {
    setState((prev) => ({
      ...prev,
      playMode: prev.playMode === 'daily' ? 'endless' : 'daily',
    }))
  }, [])

  const submitGuess = useCallback(
    (mode: GameMode, guess: string) => {
      if (state.playMode === 'endless') {
        setEndless((prev) => {
          const current = prev[mode]
          if (current.status !== 'playing') return prev
          return {
            ...prev,
            [mode]: {
              ...current,
              guesses: [...current.guesses, guess],
            },
          }
        })
        return
      }
      setState((prev) => applyDailyGuess(prev, mode, guess))
    },
    [state.playMode]
  )

  const completeRound = useCallback(
    (mode: GameMode, won: boolean) => {
      if (state.playMode === 'endless') {
        // Endless rounds never modify daily boards, streaks, or win totals.
        setEndless((prev) => {
          const current = prev[mode]
          if (current.status !== 'playing') return prev
          return {
            ...prev,
            [mode]: {
              ...current,
              status: won ? 'won' : 'lost',
            },
          }
        })
        return
      }
      setState((prev) => applyDailyCompletion(prev, mode, won))
    },
    [state.playMode]
  )

  const ensureEndlessTarget = useCallback(
    <T extends { id: string }>(mode: GameMode, pool: readonly T[]) => {
      setEndless((prev) => {
        const current = prev[mode]
        if (current.targetId && pool.some((item) => item.id === current.targetId)) {
          return prev
        }
        const picked = getRandomTarget(pool, current.targetId)
        return {
          ...prev,
          [mode]: {
            ...current,
            targetId: picked.id,
          },
        }
      })
    },
    []
  )

  const nextEndlessRound = useCallback(
    <T extends { id: string }>(mode: GameMode, pool: readonly T[]) => {
      setEndless((prev) => {
        const current = prev[mode]
        const picked = getRandomTarget(pool, current.targetId)
        return {
          ...prev,
          [mode]: {
            targetId: picked.id,
            guesses: [],
            status: 'playing',
            round: current.round + 1,
          },
        }
      })
    },
    []
  )

  const getTargetForMode = useCallback(
    <T extends { id: string }>(mode: GameMode, pool: readonly T[]): T => {
      if (state.playMode === 'endless') {
        const currentId = endless[mode].targetId
        const match = currentId ? pool.find((item) => item.id === currentId) : undefined
        return match ?? pool[0]
      }
      return getDailyTarget(pool, mode, state.date)
    },
    [endless, state.date, state.playMode]
  )

  const isModeCompletedToday = useCallback(
    (mode: GameMode): boolean => state.daily[mode].status !== 'playing',
    [state.daily]
  )

  const completedTodayCount = GAME_MODE_IDS.filter(
    (mode) => state.daily[mode].status !== 'playing'
  ).length

  return {
    state,
    utcDate: state.date,
    dayNumber: getDailyNumber(state.date),
    playMode: state.playMode,
    activeMode,
    endless,
    completedTodayCount,
    setActiveMode,
    setPlayMode,
    togglePlayMode,
    syncUtcDate,
    submitGuess,
    completeRound,
    ensureEndlessTarget,
    nextEndlessRound,
    getTargetForMode,
    isModeCompletedToday,
  }
}
