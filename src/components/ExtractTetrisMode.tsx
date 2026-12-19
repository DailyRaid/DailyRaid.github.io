import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { localizedName, localizedShortName, useLang } from '../i18n/LanguageContext'
import type { GameStatus, ModeStats } from '../types/game'
import type { FleaItem } from '../types/tarkov'
import {
  GRID_AREA,
  GRID_COLS,
  GRID_ROWS,
  buildOccupiedMask,
  canPlaceItem,
  countMaskBits,
  decodeBackpackPlacements,
  encodeBackpackPlacements,
  evaluateBackpack,
  getPlacementMask,
  type BackpackPlacement,
  type BackpackSolution,
  type TetrisRank,
} from '../utils/backpackSolver'
import { formatRub } from '../utils/fleaPrice'
import { buildViralShareText } from '../utils/share'
import { CloseIcon, RefreshIcon } from './Icons'
import { ResultSummary } from './ResultSummary'

interface ExtractTetrisModeProps {
  items: readonly FleaItem[]
  totalArea: number
  solution: BackpackSolution
  savedGuesses: readonly string[]
  status: GameStatus
  stats: ModeStats
  dayNumber: number
  utcDate: string
  countdown: string
  isEndless: boolean
  nextUnfinishedLabel?: string
  onNextUnfinished?: () => void
  onSubmitExtract: (encodedPlacements: string, won: boolean) => void
  onNextEndless: () => void
  onShare: (shareText: string) => void
  onOpenModal: () => void
}

interface ActiveSelection {
  itemId: string
  rotated: boolean
  origin: 'loot' | 'bag'
  prevPlacement?: BackpackPlacement
}

interface DragState extends ActiveSelection {
  pointerId: number
  startX: number
  startY: number
  pointerX: number
  pointerY: number
  grabOffsetX: number
  grabOffsetY: number
  moved: boolean
}

interface HoverCell {
  x: number
  y: number
}

const DRAG_THRESHOLD_PX = 6
const PRICE_ANIMATION_MS = 700
const GRID_CELL_INDICES = Array.from({ length: GRID_AREA }, (_, idx) => idx)

function getRankBadgeClasses(rank: TetrisRank): string {
  switch (rank.code) {
    case 'S':
      return 'border-eft-accent-bright bg-eft-accent-muted text-eft-accent-bright'
    case 'A':
      return 'border-eft-correct bg-eft-correct-bg text-eft-correct'
    case 'B':
      return 'border-eft-partial bg-eft-partial-bg text-eft-partial'
    case 'C':
      return 'border-eft-wrong bg-eft-wrong-bg text-eft-wrong'
  }
}

function getDisplayDims(item: FleaItem, rotated: boolean): { width: number; height: number } {
  const canRotate = item.width !== item.height
  const isRot = rotated && canRotate
  return {
    width: isRot ? item.height : item.width,
    height: isRot ? item.width : item.height,
  }
}

function getCategoryAccent(category: FleaItem['category']): string {
  switch (category) {
    case 'Key':
      return 'border-eft-accent/50'
    case 'Meds':
      return 'border-eft-wrong/45'
    case 'Gear':
      return 'border-eft-info/45'
    default:
      return 'border-eft-border-strong'
  }
}

function formatCompactRub(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`
  if (value >= 10_000) return `${Math.round(value / 1_000)}k`
  return formatRub(value)
}

interface RotatedItemIconProps {
  item: FleaItem
  rotated: boolean
  failed: boolean
  onFail: (itemId: string) => void
  className?: string
}

/**
 * Renders an item icon sized in the item's native aspect ratio and rotates it smoothly
 * around its center so rotated rectangular items fill their swapped grid slots completely.
 */
function RotatedItemIcon({ item, rotated, failed, onFail, className = '' }: RotatedItemIconProps) {
  const { lang } = useLang()
  const shortLabel = localizedShortName(item, lang)
  const isRot = rotated && item.width !== item.height
  const innerStyle = isRot
    ? {
        width: `${(item.width / item.height) * 100}%`,
        height: `${(item.height / item.width) * 100}%`,
        transform: 'translate(-50%, -50%) rotate(90deg)',
      }
    : {
        width: '100%',
        height: '100%',
        transform: 'translate(-50%, -50%) rotate(0deg)',
      }

  return (
    <div className={`relative w-full h-full overflow-hidden pointer-events-none ${className}`}>
      <div
        className="absolute left-1/2 top-1/2 flex items-center justify-center p-1 transition-transform duration-200 ease-out"
        style={innerStyle}
      >
        {failed ? (
          <span className="font-mono text-[10px] uppercase tracking-wider text-eft-text-muted text-center leading-tight">
            {shortLabel}
          </span>
        ) : (
          <img
            src={item.iconLink}
            alt={shortLabel}
            width={item.width * 64}
            height={item.height * 64}
            loading="lazy"
            decoding="async"
            draggable={false}
            onError={() => onFail(item.id)}
            className="max-h-full max-w-full object-contain select-none"
          />
        )}
      </div>
    </div>
  )
}

export function ExtractTetrisMode({
  items,
  totalArea,
  solution,
  savedGuesses,
  status,
  stats,
  dayNumber,
  utcDate,
  countdown,
  isEndless,
  nextUnfinishedLabel,
  onNextUnfinished,
  onSubmitExtract,
  onNextEndless,
  onShare,
  onOpenModal,
}: ExtractTetrisModeProps) {
  const { lang, t } = useLang()
  const isLocked = status !== 'playing'

  const itemById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items])
  const optimalItemIds = useMemo(
    () => new Set(solution.optimalPlacements.map((p) => p.itemId)),
    [solution.optimalPlacements]
  )

  const [draftPlacements, setDraftPlacements] = useState<BackpackPlacement[]>(() =>
    decodeBackpackPlacements(savedGuesses[0], items)
  )
  const [held, setHeld] = useState<ActiveSelection | null>(null)
  const [drag, setDrag] = useState<DragState | null>(null)
  const [hoverCell, setHoverCell] = useState<HoverCell | null>(null)
  const [invalidFlash, setInvalidFlash] = useState(false)
  const [viewMode, setViewMode] = useState<'player' | 'optimal'>('player')
  const [failedImages, setFailedImages] = useState<Set<string>>(() => new Set())
  const [revealProgress, setRevealProgress] = useState(() => (isLocked ? 1 : 0))
  const [gridCellPx, setGridCellPx] = useState(64)

  const savedPlacements = useMemo(
    () => (isLocked ? decodeBackpackPlacements(savedGuesses[0], items) : []),
    [isLocked, savedGuesses, items]
  )
  const placements = isLocked && savedPlacements.length > 0 ? savedPlacements : draftPlacements
  const effectiveReveal = isLocked ? revealProgress : 0

  const gridRef = useRef<HTMLDivElement | null>(null)
  const dragRef = useRef<DragState | null>(null)
  const heldRef = useRef<ActiveSelection | null>(null)
  const invalidTimerRef = useRef<number | null>(null)
  const wasLockedRef = useRef(isLocked)

  useEffect(() => {
    dragRef.current = drag
  }, [drag])

  useEffect(() => {
    heldRef.current = held
  }, [held])

  // Track exact grid cell size so loot pile and drag ghost match the 5x4 grid scale.
  useEffect(() => {
    const el = gridRef.current
    if (!el) return
    const updateSize = () => {
      const rect = el.getBoundingClientRect()
      if (rect.width > 0) {
        setGridCellPx(rect.width / GRID_COLS)
      }
    }
    updateSize()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(updateSize)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  // Animate price count-up when transitioning from playing -> extracted.
  useEffect(() => {
    if (!isLocked) {
      wasLockedRef.current = false
      return
    }
    if (wasLockedRef.current) return
    wasLockedRef.current = true

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

    let rafId = 0
    if (prefersReduced) {
      rafId = window.requestAnimationFrame(() => setRevealProgress(1))
      return () => window.cancelAnimationFrame(rafId)
    }

    const start = performance.now()
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / PRICE_ANIMATION_MS)
      const eased = 1 - (1 - t) ** 3
      setRevealProgress(eased)
      if (t < 1) {
        rafId = window.requestAnimationFrame(tick)
      }
    }
    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [isLocked])

  useEffect(() => {
    return () => {
      if (invalidTimerRef.current !== null) {
        window.clearTimeout(invalidTimerRef.current)
      }
    }
  }, [])

  const markImageFailed = useCallback((itemId: string) => {
    setFailedImages((prev) => {
      if (prev.has(itemId)) return prev
      const next = new Set(prev)
      next.add(itemId)
      return next
    })
  }, [])

  const flashInvalid = useCallback(() => {
    setInvalidFlash(true)
    if (invalidTimerRef.current !== null) {
      window.clearTimeout(invalidTimerRef.current)
    }
    invalidTimerRef.current = window.setTimeout(() => {
      setInvalidFlash(false)
      invalidTimerRef.current = null
    }, 240)
  }, [])

  const activeItemState: ActiveSelection | null = drag?.moved ? drag : held
  const activeItem = activeItemState ? itemById.get(activeItemState.itemId) ?? null : null
  const activeDims =
    activeItem && activeItemState ? getDisplayDims(activeItem, activeItemState.rotated) : null

  // Compute occupied mask excluding the currently dragged/held item if it originated from the bag.
  const collisionMask = useMemo(() => {
    const excludedId = activeItemState?.origin === 'bag' ? activeItemState.itemId : null
    const filtered = excludedId
      ? placements.filter((p) => p.itemId !== excludedId)
      : placements
    return buildOccupiedMask(filtered)
  }, [placements, activeItemState])

  const placedIds = useMemo(() => new Set(placements.map((p) => p.itemId)), [placements])

  const unplacedItems = useMemo(
    () => items.filter((item) => !placedIds.has(item.id)),
    [items, placedIds]
  )

  const usedMask = useMemo(() => buildOccupiedMask(placements), [placements])
  const usedSlots = useMemo(() => countMaskBits(usedMask), [usedMask])

  const evaluation = useMemo(
    () => evaluateBackpack(placements, items, solution),
    [placements, items, solution]
  )

  const rankLabel = t.tetris.ranks[evaluation.rank.code].label
  const shareText = useMemo(
    () =>
      buildViralShareText({
        modeLabel: t.modes.tetris.label,
        dayNumber,
        utcDate,
        attemptsUsed: 1,
        maxAttempts: 1,
        won: evaluation.won,
        isEndless,
        currentStreak: stats.currentStreak,
        emojiGrid: evaluation.emojiGrid,
        scoreText: `${evaluation.efficiency}% (${rankLabel})`,
        endlessLabel: t.share.endless,
        streakLabel: t.share.streak(stats.currentStreak),
      }),
    [t, dayNumber, utcDate, evaluation, rankLabel, isEndless, stats.currentStreak]
  )

  const computeCellFromPointer = useCallback(
    (
      clientX: number,
      clientY: number,
      item: FleaItem,
      rotated: boolean,
      grabOffsetX?: number,
      grabOffsetY?: number
    ): HoverCell | null => {
      const el = gridRef.current
      if (!el) return null
      const rect = el.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return null

      const cellW = rect.width / GRID_COLS
      const cellH = rect.height / GRID_ROWS
      const dims = getDisplayDims(item, rotated)

      // When dragging by a grab offset, compute the item's top-left corner relative to the grid.
      if (grabOffsetX !== undefined && grabOffsetY !== undefined) {
        const ghostLeft = clientX - grabOffsetX
        const ghostTop = clientY - grabOffsetY
        const ghostRight = ghostLeft + dims.width * cellW
        const ghostBottom = ghostTop + dims.height * cellH
        const outsideGrid =
          ghostRight < rect.left + cellW * 0.25 ||
          ghostLeft > rect.right - cellW * 0.25 ||
          ghostBottom < rect.top + cellH * 0.25 ||
          ghostTop > rect.bottom - cellH * 0.25
        if (outsideGrid) return null
        return {
          x: Math.round((ghostLeft - rect.left) / cellW),
          y: Math.round((ghostTop - rect.top) / cellH),
        }
      }

      // Click-to-place / hover: center the item's preview near the cursor.
      if (
        clientX < rect.left ||
        clientX > rect.right ||
        clientY < rect.top ||
        clientY > rect.bottom
      ) {
        return null
      }
      const cursorCol = (clientX - rect.left) / cellW
      const cursorRow = (clientY - rect.top) / cellH
      return {
        x: Math.round(cursorCol - dims.width / 2),
        y: Math.round(cursorRow - dims.height / 2),
      }
    },
    []
  )

  const commitPlacement = useCallback(
    (selection: ActiveSelection, targetX: number, targetY: number): boolean => {
      const item = itemById.get(selection.itemId)
      if (!item) return false
      const dims = getDisplayDims(item, selection.rotated)
      const isRot = selection.rotated && item.width !== item.height

      const base = placements.filter((p) => p.itemId !== item.id)
      const baseMask = buildOccupiedMask(base)
      if (!canPlaceItem(baseMask, targetX, targetY, dims.width, dims.height)) {
        flashInvalid()
        return false
      }

      const nextPlacement: BackpackPlacement = {
        itemId: item.id,
        x: targetX,
        y: targetY,
        width: dims.width,
        height: dims.height,
        rotated: isRot,
      }
      setDraftPlacements([...base, nextPlacement])
      setHeld(null)
      setHoverCell(null)
      return true
    },
    [itemById, placements, flashInvalid]
  )

  const returnItemToLoot = useCallback((itemId: string) => {
    setDraftPlacements((prev) => prev.filter((p) => p.itemId !== itemId))
    setHeld((prev) => (prev?.itemId === itemId ? null : prev))
    setHoverCell(null)
  }, [])

  const cancelHeld = useCallback(() => {
    setHeld(null)
    setHoverCell(null)
  }, [])

  const toggleRotate = useCallback(() => {
    if (isLocked) return
    if (dragRef.current) {
      setDrag((prev) => {
        if (!prev) return null
        const item = itemById.get(prev.itemId)
        if (!item || item.width === item.height) return prev
        const nextRot = !prev.rotated
        // Recenter grab offset around the swapped dimensions for natural feel.
        const next = {
          ...prev,
          rotated: nextRot,
          grabOffsetX: prev.grabOffsetY,
          grabOffsetY: prev.grabOffsetX,
        }
        const cell = computeCellFromPointer(
          next.pointerX,
          next.pointerY,
          item,
          nextRot,
          next.grabOffsetX,
          next.grabOffsetY
        )
        setHoverCell(cell)
        return next
      })
      return
    }
    setHeld((prev) => {
      if (!prev) return null
      const item = itemById.get(prev.itemId)
      if (!item || item.width === item.height) return prev
      return { ...prev, rotated: !prev.rotated }
    })
  }, [isLocked, itemById, computeCellFromPointer])

  // Keyboard shortcuts: R to rotate, Escape to cancel, Backspace/Delete to return held item to loot.
  useEffect(() => {
    if (isLocked) return
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const tag = target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return

      if (event.key === 'r' || event.key === 'R') {
        if (heldRef.current || dragRef.current) {
          event.preventDefault()
          toggleRotate()
        }
      } else if (event.key === 'Escape') {
        if (dragRef.current) {
          setDrag(null)
          setHoverCell(null)
        } else if (heldRef.current) {
          cancelHeld()
        }
      } else if (event.key === 'Backspace' || event.key === 'Delete') {
        const current = heldRef.current
        if (current && current.origin === 'bag') {
          event.preventDefault()
          returnItemToLoot(current.itemId)
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isLocked, toggleRotate, cancelHeld, returnItemToLoot])

  // Global pointer tracking for smooth drag-and-drop across both panels.
  const activeDragPointerId = drag?.pointerId ?? null
  useEffect(() => {
    if (activeDragPointerId === null || isLocked) return

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerId !== activeDragPointerId) return
      const current = dragRef.current
      if (!current) return

      const dist = Math.hypot(event.clientX - current.startX, event.clientY - current.startY)
      const moved = current.moved || dist >= DRAG_THRESHOLD_PX
      const next: DragState = {
        ...current,
        pointerX: event.clientX,
        pointerY: event.clientY,
        moved,
      }
      setDrag(next)

      if (moved) {
        const item = itemById.get(current.itemId)
        if (item) {
          setHoverCell(
            computeCellFromPointer(
              event.clientX,
              event.clientY,
              item,
              current.rotated,
              current.grabOffsetX,
              current.grabOffsetY
            )
          )
        }
      }
    }

    const handlePointerUp = (event: PointerEvent) => {
      if (event.pointerId !== activeDragPointerId) return
      const current = dragRef.current
      setDrag(null)
      if (!current) return

      if (!current.moved) {
        // Treat as a click / tap.
        setHeld((prev) => {
          if (prev && prev.itemId === current.itemId) {
            setHoverCell(null)
            return null
          }
          return {
            itemId: current.itemId,
            rotated: current.rotated,
            origin: current.origin,
            prevPlacement: current.prevPlacement,
          }
        })
        return
      }

      // Finished a drag gesture.
      const item = itemById.get(current.itemId)
      if (!item) {
        setHoverCell(null)
        return
      }

      const cell = computeCellFromPointer(
        event.clientX,
        event.clientY,
        item,
        current.rotated,
        current.grabOffsetX,
        current.grabOffsetY
      )

      if (cell) {
        const placed = commitPlacement(current, cell.x, cell.y)
        if (!placed) {
          setHoverCell(null)
        }
        return
      }

      // Dropped outside the grid: return item to the loot pile.
      if (current.origin === 'bag') {
        returnItemToLoot(current.itemId)
      } else {
        setHoverCell(null)
      }
    }

    const handlePointerCancel = () => {
      setDrag(null)
      setHoverCell(null)
    }

    window.addEventListener('pointermove', handlePointerMove)
    window.addEventListener('pointerup', handlePointerUp)
    window.addEventListener('pointercancel', handlePointerCancel)
    return () => {
      window.removeEventListener('pointermove', handlePointerMove)
      window.removeEventListener('pointerup', handlePointerUp)
      window.removeEventListener('pointercancel', handlePointerCancel)
    }
  }, [
    activeDragPointerId,
    isLocked,
    itemById,
    computeCellFromPointer,
    commitPlacement,
    returnItemToLoot,
  ])

  const startItemPointerDown = (
    event: ReactPointerEvent<HTMLElement>,
    item: FleaItem,
    origin: 'loot' | 'bag',
    placement?: BackpackPlacement
  ) => {
    if (isLocked || event.button !== 0) return
    event.stopPropagation()

    const rotated = placement ? placement.rotated : false
    const dims = getDisplayDims(item, rotated)
    const rect = event.currentTarget.getBoundingClientRect()
    // Scale grab offset into grid coordinates so ghost aligns with the 5x4 backpack slots.
    const ratioX = rect.width > 0 ? (event.clientX - rect.left) / rect.width : 0.5
    const ratioY = rect.height > 0 ? (event.clientY - rect.top) / rect.height : 0.5
    const grabOffsetX = Math.max(0, Math.min(1, ratioX)) * dims.width * gridCellPx
    const grabOffsetY = Math.max(0, Math.min(1, ratioY)) * dims.height * gridCellPx

    setDrag({
      pointerId: event.pointerId,
      itemId: item.id,
      rotated,
      origin,
      prevPlacement: placement,
      startX: event.clientX,
      startY: event.clientY,
      pointerX: event.clientX,
      pointerY: event.clientY,
      grabOffsetX,
      grabOffsetY,
      moved: false,
    })
  }

  const handleGridPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (isLocked || drag?.moved || !held) return
    const item = itemById.get(held.itemId)
    if (!item) return
    setHoverCell(computeCellFromPointer(event.clientX, event.clientY, item, held.rotated))
  }

  const handleGridClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (isLocked || !held) return
    const item = itemById.get(held.itemId)
    if (!item) return
    const cell = computeCellFromPointer(event.clientX, event.clientY, item, held.rotated)
    if (cell) {
      commitPlacement(held, cell.x, cell.y)
    }
  }

  const handleExtract = () => {
    if (isLocked || placements.length === 0) return
    setHeld(null)
    setDrag(null)
    setHoverCell(null)
    onSubmitExtract(encodeBackpackPlacements(placements), evaluation.won)
  }

  const handleClearBag = () => {
    if (isLocked) return
    setDraftPlacements([])
    setHeld(null)
    setHoverCell(null)
  }

  const displayedPlacements =
    isLocked && viewMode === 'optimal' ? solution.optimalPlacements : placements

  const previewValid = useMemo(() => {
    if (!activeItem || !activeDims || !hoverCell) return false
    return canPlaceItem(
      collisionMask,
      hoverCell.x,
      hoverCell.y,
      activeDims.width,
      activeDims.height
    )
  }, [activeItem, activeDims, hoverCell, collisionMask])

  const previewCells = useMemo(() => {
    const map = new Map<number, 'valid' | 'invalid'>()
    if (!activeItem || !activeDims || !hoverCell) return map
    const state: 'valid' | 'invalid' = previewValid ? 'valid' : 'invalid'
    for (let dy = 0; dy < activeDims.height; dy += 1) {
      const gy = hoverCell.y + dy
      if (gy < 0 || gy >= GRID_ROWS) continue
      for (let dx = 0; dx < activeDims.width; dx += 1) {
        const gx = hoverCell.x + dx
        if (gx < 0 || gx >= GRID_COLS) continue
        map.set(gy * GRID_COLS + gx, state)
      }
    }
    return map
  }, [activeItem, activeDims, hoverCell, previewValid])

  const previewMask = useMemo(() => {
    if (!activeItem || !activeDims || !hoverCell) return 0
    return getPlacementMask(hoverCell.x, hoverCell.y, activeDims.width, activeDims.height)
  }, [activeItem, activeDims, hoverCell])

  // Loot panel cell size scales down slightly on tight screens so 3-wide items fit comfortably.
  const lootCellPx = Math.max(46, Math.min(62, Math.floor(gridCellPx * 0.86)))
  const animatedPlayerValue = Math.round(evaluation.playerValue * effectiveReveal)
  const animatedOptimalValue = Math.round(evaluation.optimalValue * effectiveReveal)
  const valueGap = Math.max(0, evaluation.optimalValue - evaluation.playerValue)
  const canRotateActive = Boolean(activeItem && activeItem.width !== activeItem.height)

  return (
    <div className="space-y-5">
      {/* Main dual-panel Tarkov stash workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-5 items-start">
        {/* Left/Top Panel: Dead PMC Loot */}
        <section
          aria-label="Dead PMC Loot"
          onClick={() => {
            if (!isLocked && held?.origin === 'bag') {
              returnItemToLoot(held.itemId)
            }
          }}
          className={`tactical-card rounded-sm p-4 sm:p-5 space-y-3.5 transition-colors ${
            !isLocked &&
            ((drag?.moved && drag.origin === 'bag' && !hoverCell) || held?.origin === 'bag')
              ? 'border-eft-border-accent bg-eft-card-elevated/80'
              : ''
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-eft-border">
            <div className="space-y-0.5">
              <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-eft-accent">
                {isLocked ? t.tetris.lootEyebrowLocked : t.tetris.lootEyebrow}
              </p>
              <h3 className="font-display font-bold text-xl sm:text-2xl uppercase tracking-wide text-eft-text">
                {isLocked ? t.tetris.lootTitleLocked : t.tetris.lootTitle}
              </h3>
            </div>

            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider">
              <span className="px-2 py-1 rounded-sm border border-eft-border bg-eft-bg-deep text-eft-text-secondary">
                {t.tetris.itemCount(unplacedItems.length)}
              </span>
              {!isLocked && (
                <span
                  className="px-2 py-1 rounded-sm border border-eft-border bg-eft-bg-deep text-eft-text-muted"
                >
                  {t.tetris.totalSlots(totalArea)}
                </span>
              )}
            </div>
          </div>

          {unplacedItems.length === 0 ? (
            <div className="min-h-[140px] rounded-sm border border-dashed border-eft-border bg-eft-bg-deep/50 flex items-center justify-center p-6 text-center">
              <p className="font-mono text-xs uppercase tracking-wider text-eft-text-muted">
                {isLocked ? t.tetris.allPackedLocked : t.tetris.allPackedActive}
              </p>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2.5 items-start content-start min-h-[148px]">
              {unplacedItems.map((item) => {
                const isHeldHere = held?.itemId === item.id && !drag?.moved
                const isDraggingHere = drag?.moved && drag.itemId === item.id
                const wasOptimalMiss = isLocked && optimalItemIds.has(item.id)
                const area = item.width * item.height
                const revealedPrice = Math.round(item.avg24hPrice * effectiveReveal)
                const revealedRps = Math.round(revealedPrice / area)

                return (
                  <button
                    key={item.id}
                    type="button"
                    disabled={isLocked}
                    onPointerDown={(e) => startItemPointerDown(e, item, 'loot')}
                    onClick={(e) => e.stopPropagation()}
                    style={{
                      width: item.width * lootCellPx,
                      height: item.height * lootCellPx,
                    }}
                    title={
                      isLocked
                        ? t.tetris.itemTooltipLocked(
                            localizedName(item, lang),
                            formatRub(item.avg24hPrice),
                            item.width,
                            item.height
                          )
                        : t.tetris.itemTooltipActive(
                            localizedName(item, lang),
                            item.width,
                            item.height,
                            false
                          )
                    }
                    className={`group relative rounded-sm border bg-eft-bg-deep overflow-hidden text-left transition-[border-color,box-shadow,opacity,transform] ${
                      isLocked ? 'cursor-default' : 'cursor-grab active:cursor-grabbing touch-none select-none'
                    } ${
                      isHeldHere
                        ? 'border-eft-accent-bright ring-2 ring-eft-accent/60 bg-eft-accent-muted/40'
                        : isDraggingHere
                          ? 'opacity-30 border-dashed border-eft-accent'
                          : wasOptimalMiss
                            ? 'border-eft-correct bg-eft-correct-bg/35'
                            : `${getCategoryAccent(item.category)} hover:border-eft-accent`
                    }`}
                  >
                    {/* Subtle slot gridlines inside multi-slot items */}
                    {area > 1 && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 opacity-20"
                        style={{
                          backgroundImage:
                            'linear-gradient(to right, #6e706d 1px, transparent 1px), linear-gradient(to bottom, #6e706d 1px, transparent 1px)',
                          backgroundSize: `${lootCellPx}px ${lootCellPx}px`,
                        }}
                      />
                    )}

                    <RotatedItemIcon
                      item={item}
                      rotated={false}
                      failed={failedImages.has(item.id)}
                      onFail={markImageFailed}
                      className="p-0.5"
                    />

                    {/* Top-right size pill (or MISSED pill after extraction) */}
                    <span
                      className={`pointer-events-none absolute top-0.5 right-0.5 px-1 rounded-[2px] stat-mono text-[9px] font-semibold leading-tight ${
                        wasOptimalMiss
                          ? 'bg-eft-correct text-eft-bg-deep font-bold'
                          : 'bg-eft-bg-deep/90 text-eft-text-muted border border-eft-border/80'
                      }`}
                    >
                      {wasOptimalMiss ? t.tetris.optTag : `${item.width}x${item.height}`}
                    </span>

                    {/* Top-left shortName */}
                    <span className="pointer-events-none absolute top-0.5 left-0.5 max-w-[78%] truncate px-1 rounded-[2px] bg-eft-bg-deep/85 font-mono text-[9px] font-semibold text-eft-text leading-tight">
                      {localizedShortName(item, lang)}
                    </span>

                    {/* Held tag */}
                    {isHeldHere && (
                      <span className="pointer-events-none absolute bottom-0.5 inset-x-0.5 text-center rounded-[2px] bg-eft-accent text-eft-bg-deep font-mono text-[9px] font-bold uppercase tracking-wider leading-tight">
                        {t.tetris.selectedTag}
                      </span>
                    )}

                    {/* Price revealed ONLY after extraction */}
                    {isLocked && (
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/85 px-1 py-0.5 leading-none border-t border-eft-border/60">
                        <p className="stat-mono text-[10px] font-bold text-eft-accent-bright truncate">
                          ₽{formatCompactRub(revealedPrice)}
                        </p>
                        {item.height >= 2 && (
                          <p className="stat-mono text-[8px] text-eft-text-secondary truncate mt-0.5">
                            ₽{formatCompactRub(revealedRps)}/sl
                          </p>
                        )}
                      </div>
                    )}
                  </button>
                )
              })}
            </div>
          )}

          {!isLocked && (
            <div className="pt-2.5 border-t border-eft-border/70 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-eft-text-muted">
              <span>{t.tetris.pricesHidden}</span>
              {held?.origin === 'bag' ? (
                <span className="text-eft-accent-bright">{t.tetris.tapToReturn}</span>
              ) : (
                <span>{t.tetris.pressR}</span>
              )}
            </div>
          )}
        </section>

        {/* Right/Main Panel: 5×4 Tactical Backpack */}
        <section
          aria-label="5 by 4 Tactical Backpack"
          className="tactical-card rounded-sm p-4 sm:p-5 space-y-3.5 w-full lg:w-[412px] shrink-0"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-eft-accent">
                {isLocked && viewMode === 'optimal'
                  ? t.tetris.bagEyebrowOptimal
                  : t.tetris.bagEyebrow}
              </p>
              <h3 className="font-display font-bold text-xl sm:text-2xl uppercase tracking-wide text-eft-text">
                {isLocked && viewMode === 'optimal' ? t.tetris.bagTitleOptimal : t.tetris.bagTitle}
              </h3>
            </div>

            <div className="text-right">
              <p className="stat-mono text-sm font-bold text-eft-text">
                {isLocked && viewMode === 'optimal' ? solution.usedSlots : usedSlots} / {GRID_AREA}{' '}
                <span className="font-mono text-[10px] uppercase tracking-wider text-eft-text-muted font-normal">
                  {t.tetris.slotsUnit}
                </span>
              </p>
              <div className="w-28 h-1.5 rounded-[2px] bg-eft-bg-deep border border-eft-border overflow-hidden mt-1">
                <div
                  className={`h-full transition-all duration-200 ${
                    isLocked && viewMode === 'optimal'
                      ? 'bg-eft-correct'
                      : usedSlots === GRID_AREA
                        ? 'bg-eft-correct'
                        : 'bg-eft-accent'
                  }`}
                  style={{
                    width: `${(((isLocked && viewMode === 'optimal' ? solution.usedSlots : usedSlots) / GRID_AREA) * 100).toFixed(0)}%`,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Live 5×4 inventory grid */}
          <div
            ref={gridRef}
            onPointerMove={handleGridPointerMove}
            onPointerLeave={() => {
              if (!drag?.moved) setHoverCell(null)
            }}
            onClick={handleGridClick}
            className={`relative w-full aspect-[5/4] rounded-sm border-2 bg-[#0a0b0c] overflow-hidden select-none transition-colors ${
              invalidFlash
                ? 'border-eft-wrong'
                : isLocked && viewMode === 'optimal'
                  ? 'border-eft-correct/80'
                  : 'border-eft-border-strong'
            }`}
          >
            {/* Base 5×4 grid cells with green/red placement highlight */}
            <div className="grid grid-cols-5 grid-rows-4 w-full h-full">
              {GRID_CELL_INDICES.map((cellIndex) => {
                const highlight = previewCells.get(cellIndex)
                return (
                  <div
                    key={cellIndex}
                    className={`border border-[#202427] transition-colors duration-75 relative ${
                      highlight === 'valid'
                        ? 'bg-eft-correct/30 border-eft-correct'
                        : highlight === 'invalid'
                          ? 'bg-eft-wrong/35 border-eft-wrong'
                          : 'bg-[#0b0d0e]'
                    }`}
                  >
                    {/* Subtle corner tick matching EFT inventory slots */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-0 left-0 w-1 h-1 border-t border-l border-white/[0.04]"
                    />
                  </div>
                )
              })}
            </div>

            {/* Placed items overlay */}
            {displayedPlacements.map((p) => {
              const item = itemById.get(p.itemId)
              if (!item) return null
              const isHeldFromHere =
                !isLocked && viewMode === 'player' && held?.itemId === p.itemId && !drag?.moved
              const isDraggingFromHere =
                !isLocked && viewMode === 'player' && drag?.moved && drag.itemId === p.itemId
              const isOptimalView = isLocked && viewMode === 'optimal'
              const isInOptimal = isLocked && optimalItemIds.has(p.itemId)
              const revealedPrice = Math.round(item.avg24hPrice * effectiveReveal)
              const revealedRps = Math.round(revealedPrice / (item.width * item.height))

              return (
                <div
                  key={`${viewMode}:${p.itemId}`}
                  style={{
                    left: `${(p.x / GRID_COLS) * 100}%`,
                    top: `${(p.y / GRID_ROWS) * 100}%`,
                    width: `${(p.width / GRID_COLS) * 100}%`,
                    height: `${(p.height / GRID_ROWS) * 100}%`,
                  }}
                  className="absolute p-[2px] transition-opacity duration-150"
                >
                  <div
                    role={isLocked ? undefined : 'button'}
                    tabIndex={isLocked ? undefined : 0}
                    aria-label={
                      isLocked
                        ? `${localizedName(item, lang)}, ₽${formatRub(item.avg24hPrice)}`
                        : `${localizedName(item, lang)}, ${p.x + 1},${p.y + 1}`
                    }
                    onPointerDown={(e) => {
                      if (!isLocked) startItemPointerDown(e, item, 'bag', p)
                    }}
                    onClick={(e) => {
                      if (!isLocked) e.stopPropagation()
                    }}
                    onKeyDown={(e) => {
                      if (isLocked) return
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        setHeld({
                          itemId: p.itemId,
                          rotated: p.rotated,
                          origin: 'bag',
                          prevPlacement: p,
                        })
                      }
                    }}
                    title={
                      isLocked
                        ? t.tetris.bagTooltipLocked(
                            localizedName(item, lang),
                            formatRub(item.avg24hPrice),
                            formatRub(Math.round(item.avg24hPrice / (item.width * item.height)))
                          )
                        : t.tetris.itemTooltipActive(
                            localizedName(item, lang),
                            p.width,
                            p.height,
                            p.rotated
                          )
                    }
                    className={`group relative w-full h-full rounded-[2px] border overflow-hidden ${
                      isLocked
                        ? 'cursor-default'
                        : 'cursor-grab active:cursor-grabbing touch-none'
                    } ${
                      isHeldFromHere
                        ? 'border-eft-accent-bright bg-eft-accent-muted/60 ring-2 ring-eft-accent/70 z-10'
                        : isDraggingFromHere
                          ? 'opacity-25 border-dashed border-eft-accent bg-eft-card'
                          : isOptimalView
                            ? 'border-eft-correct bg-[#17281a]/95'
                            : isLocked
                              ? isInOptimal
                                ? 'border-eft-correct/85 bg-[#162319]/95'
                                : 'border-eft-partial/85 bg-[#241e12]/95'
                              : 'border-eft-border-accent/80 bg-[#1c2023]/95 hover:border-eft-accent-bright'
                    }`}
                  >
                    <RotatedItemIcon
                      item={item}
                      rotated={p.rotated}
                      failed={failedImages.has(item.id)}
                      onFail={markImageFailed}
                    />

                    {/* Item shortName */}
                    <span className="pointer-events-none absolute top-0.5 left-0.5 max-w-[76%] truncate px-1 rounded-[2px] bg-black/75 font-mono text-[9px] font-semibold text-eft-text leading-tight">
                      {localizedShortName(item, lang)}
                    </span>

                    {/* Rotation badge */}
                    {p.rotated && !isLocked && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute bottom-0.5 right-0.5 px-1 rounded-[2px] bg-black/75 font-mono text-[8px] text-eft-accent leading-tight"
                      >
                        90°
                      </span>
                    )}

                    {/* Quick 1-click remove button while unlocked */}
                    {!isLocked && (
                      <button
                        type="button"
                        aria-label={t.tetris.removeAria(localizedShortName(item, lang))}
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation()
                          returnItemToLoot(p.itemId)
                        }}
                        className="absolute top-0.5 right-0.5 h-4 w-4 rounded-[2px] bg-black/80 hover:bg-eft-wrong text-eft-text-muted hover:text-white flex items-center justify-center opacity-80 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 transition-opacity cursor-pointer"
                      >
                        <CloseIcon className="w-2.5 h-2.5" />
                      </button>
                    )}

                    {/* Post-extraction price & density reveal */}
                    {isLocked && (
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/85 px-1 py-0.5 leading-none border-t border-eft-border/60">
                        <p
                          className={`stat-mono text-[10px] font-bold truncate ${
                            isOptimalView || isInOptimal
                              ? 'text-eft-correct'
                              : 'text-eft-accent-bright'
                          }`}
                        >
                          ₽{formatCompactRub(revealedPrice)}
                        </p>
                        {p.height >= 2 && (
                          <p className="stat-mono text-[8px] text-eft-text-secondary truncate mt-0.5">
                            ₽{formatCompactRub(revealedRps)}/sl
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )
            })}

            {/* Ghost preview snapped to hovered cell */}
            {!isLocked && activeItem && activeDims && hoverCell && previewMask !== 0 && (
              <div
                style={{
                  left: `${(hoverCell.x / GRID_COLS) * 100}%`,
                  top: `${(hoverCell.y / GRID_ROWS) * 100}%`,
                  width: `${(activeDims.width / GRID_COLS) * 100}%`,
                  height: `${(activeDims.height / GRID_ROWS) * 100}%`,
                }}
                className="pointer-events-none absolute p-[2px] z-20"
              >
                <div
                  className={`w-full h-full rounded-[2px] border-2 flex items-center justify-center opacity-60 ${
                    previewValid
                      ? 'border-eft-correct bg-eft-correct/20'
                      : 'border-eft-wrong bg-eft-wrong/25'
                  }`}
                >
                  <RotatedItemIcon
                    item={activeItem}
                    rotated={Boolean(activeItemState?.rotated)}
                    failed={failedImages.has(activeItem.id)}
                    onFail={markImageFailed}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Interactive controls bar before extraction */}
          {!isLocked ? (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={toggleRotate}
                  disabled={!canRotateActive}
                  className={`flex-1 min-w-[112px] h-10 inline-flex items-center justify-center gap-1.5 rounded-sm border font-mono text-xs uppercase tracking-wider transition-colors ${
                    canRotateActive
                      ? 'border-eft-border-accent bg-eft-accent-muted hover:bg-eft-accent/25 text-eft-accent-bright cursor-pointer'
                      : 'border-eft-border bg-eft-bg-deep text-eft-text-muted/60 cursor-not-allowed'
                  }`}
                >
                  <RefreshIcon className="w-3.5 h-3.5" />
                  <span>{t.tetris.rotateBtn}</span>
                </button>

                {held?.origin === 'bag' && (
                  <button
                    type="button"
                    onClick={() => returnItemToLoot(held.itemId)}
                    className="h-10 px-3 rounded-sm border border-eft-border-strong bg-eft-card-elevated hover:bg-eft-wrong-bg hover:border-eft-wrong text-eft-text-secondary hover:text-eft-text font-mono text-xs uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    {t.tetris.returnBtn}
                  </button>
                )}

                {placements.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearBag}
                    className="h-10 px-3 rounded-sm border border-eft-border bg-eft-bg-deep hover:border-eft-border-strong text-eft-text-muted hover:text-eft-text font-mono text-xs uppercase tracking-wider transition-colors cursor-pointer"
                  >
                    {t.tetris.clearBtn}
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={handleExtract}
                disabled={placements.length === 0}
                className={`w-full h-12 rounded-sm border font-display font-bold text-lg uppercase tracking-[0.18em] transition-colors ${
                  placements.length > 0
                    ? 'border-eft-correct bg-eft-correct-bg hover:bg-eft-correct/35 text-eft-text cursor-pointer'
                    : 'border-eft-border bg-eft-bg-deep text-eft-text-muted/60 cursor-not-allowed'
                }`}
              >
                {placements.length > 0 ? t.tetris.extractBtn : t.tetris.packOneMin}
              </button>
            </div>
          ) : (
            /* Post-extraction comparison toggle & rank strip */
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2 rounded-sm border border-eft-border bg-eft-bg-deep p-2.5">
                <div>
                  <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-eft-text-muted">
                    {t.tetris.yourHaul}
                  </p>
                  <p className="stat-mono text-base font-bold text-eft-text">
                    ₽{formatRub(animatedPlayerValue)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-eft-correct">
                    {t.tetris.optimalHaul}
                  </p>
                  <p className="stat-mono text-base font-bold text-eft-correct">
                    ₽{formatRub(animatedOptimalValue)}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  setViewMode((prev) => (prev === 'player' ? 'optimal' : 'player'))
                }
                aria-pressed={viewMode === 'optimal'}
                className={`w-full h-10 inline-flex items-center justify-center gap-2 rounded-sm border font-mono text-xs uppercase tracking-wider transition-colors cursor-pointer ${
                  viewMode === 'optimal'
                    ? 'border-eft-correct bg-eft-correct-bg text-eft-text'
                    : 'border-eft-border-accent bg-eft-accent-muted hover:bg-eft-accent/25 text-eft-accent-bright'
                }`}
              >
                <span>
                  {viewMode === 'optimal'
                    ? t.tetris.backToYourBag
                    : t.tetris.compareOptimal}
                </span>
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Post-extraction rank badge & shared ResultSummary */}
      {isLocked && (
        <div className="space-y-4">
          <section className="tactical-card rounded-sm p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div
                className={`px-3.5 py-2 rounded-sm border-2 font-display font-bold text-2xl sm:text-3xl tracking-[0.08em] uppercase leading-none ${getRankBadgeClasses(evaluation.rank)}`}
              >
                {rankLabel}
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-eft-text-muted">
                  {t.tetris.efficiencyLabel}
                </p>
                <p className="stat-mono text-2xl font-bold text-eft-text leading-tight">
                  {evaluation.efficiency}%{' '}
                  <span className="text-xs font-mono font-normal text-eft-text-secondary">
                    ({evaluation.won ? t.tetris.clearedThreshold : t.tetris.belowThreshold})
                  </span>
                </p>
              </div>
            </div>

            <div className="text-left sm:text-right font-mono text-xs">
              {valueGap === 0 ? (
                <p className="text-eft-correct font-semibold uppercase tracking-wider">
                  {t.tetris.optimalBagText}
                </p>
              ) : (
                <p className="text-eft-text-secondary">
                  {t.tetris.leftOnTable}{' '}
                  <span className="stat-mono text-eft-accent-bright font-bold">
                    ₽{formatRub(valueGap)}
                  </span>
                </p>
              )}
              <p className="text-[10px] text-eft-text-muted mt-0.5 uppercase tracking-wider">
                {t.tetris.solvedIn(solution.solveTimeMs)}
              </p>
            </div>
          </section>

          <ResultSummary
            won={evaluation.won}
            attemptsUsed={1}
            maxAttempts={1}
            headline={
              evaluation.efficiency >= 95
                ? t.tetris.headlineBest(evaluation.efficiency)
                : evaluation.won
                  ? t.tetris.headlineWon(evaluation.efficiency)
                  : t.tetris.headlineLow(evaluation.efficiency)
            }
            revealLabel={`${t.tetris.rankPrefix} ${rankLabel}`}
            revealValue={`${evaluation.efficiency}%`}
            revealSubtext={`₽${formatRub(evaluation.playerValue)} / ₽${formatRub(evaluation.optimalValue)}`}
            shareText={shareText}
            countdown={countdown}
            isEndless={isEndless}
            stats={stats}
            nextButtonLabel={t.modes.tetris.nextEndlessLabel}
            nextUnfinishedLabel={nextUnfinishedLabel}
            onNextUnfinished={onNextUnfinished}
            onNextEndless={onNextEndless}
            onShare={onShare}
            onOpenModal={onOpenModal}
          />
        </div>
      )}

      {/* Floating pointer drag ghost */}
      {!isLocked && drag?.moved && activeItem && activeDims && (
        <div
          aria-hidden="true"
          style={{
            position: 'fixed',
            left: drag.pointerX - drag.grabOffsetX,
            top: drag.pointerY - drag.grabOffsetY,
            width: activeDims.width * gridCellPx,
            height: activeDims.height * gridCellPx,
            zIndex: 70,
          }}
          className={`pointer-events-none rounded-[2px] border-2 bg-eft-bg-deep/95 overflow-hidden ${
            hoverCell
              ? previewValid
                ? 'border-eft-correct'
                : 'border-eft-wrong'
              : 'border-eft-accent-bright'
          }`}
        >
          <RotatedItemIcon
            item={activeItem}
            rotated={drag.rotated}
            failed={failedImages.has(activeItem.id)}
            onFail={markImageFailed}
          />
          <span className="absolute top-0.5 left-0.5 px-1 rounded-[2px] bg-black/80 font-mono text-[9px] font-semibold text-eft-text">
            {localizedShortName(activeItem, lang)}
          </span>
        </div>
      )}
    </div>
  )
}
