import { useEffect, useRef, useState } from 'react'
import {
  formatCountdown,
  getMsUntilNextUtcMidnight,
  getUtcDateString,
} from '../utils/dailySeed'

export interface UtcCountdownSnapshot {
  utcDate: string
  msRemaining: number
  formatted: string
}

function readSnapshot(now: Date = new Date()): UtcCountdownSnapshot {
  const msRemaining = getMsUntilNextUtcMidnight(now)
  return {
    utcDate: getUtcDateString(now),
    msRemaining,
    formatted: formatCountdown(msRemaining),
  }
}

/**
 * Provides a live 1-second countdown to the next UTC midnight reset and invokes
 * `onDateRollover` whenever the UTC calendar date advances.
 */
export function useUtcCountdown(
  onDateRollover?: (nextUtcDate: string) => void
): UtcCountdownSnapshot {
  const [snapshot, setSnapshot] = useState<UtcCountdownSnapshot>(() => readSnapshot())
  const lastUtcDateRef = useRef(snapshot.utcDate)
  const onRolloverRef = useRef(onDateRollover)

  useEffect(() => {
    onRolloverRef.current = onDateRollover
  }, [onDateRollover])

  useEffect(() => {
    const tick = () => {
      const next = readSnapshot()
      if (next.utcDate !== lastUtcDateRef.current) {
        lastUtcDateRef.current = next.utcDate
        onRolloverRef.current?.(next.utcDate)
      }
      setSnapshot(next)
    }

    tick()
    const intervalId = window.setInterval(tick, 1000)

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        tick()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityOrFocus)
    window.addEventListener('focus', handleVisibilityOrFocus)

    return () => {
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus)
      window.removeEventListener('focus', handleVisibilityOrFocus)
    }
  }, [])

  return snapshot
}
