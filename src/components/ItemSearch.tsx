import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { localizedName, localizedShortName, useLang } from '../i18n/LanguageContext'

export interface SearchableItem {
  id: string
  name: string
  nameRu?: string
  shortName: string
  shortNameRu?: string
  iconLink: string
  subtitle?: string
  subtitleRu?: string
}

interface ItemSearchProps<T extends SearchableItem> {
  items: readonly T[]
  excludedIds: ReadonlySet<string>
  placeholder?: string
  ariaLabel?: string
  disabled?: boolean
  onSelect: (item: T) => void
}

function normalizeQuery(text: string): string {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
}

function scoreField(text: string, rawQuery: string, normQuery: string, base: number): number {
  const lower = text.toLowerCase()
  const norm = normalizeQuery(text)
  if (lower === rawQuery) return base + 35
  if (lower.startsWith(rawQuery)) return base + 25
  if (normQuery.length > 0 && norm.startsWith(normQuery)) return base + 18
  if (lower.includes(rawQuery)) return base + 8
  if (normQuery.length > 0 && norm.includes(normQuery)) return base + 3
  return 0
}

/**
 * Matches queries against both English and Russian names/shortNames so players
 * can search "LEDX", "M4A1", or "SJ6" even while the UI is set to Russian.
 */
function scoreMatch(item: SearchableItem, rawQuery: string, normQuery: string): number {
  const candidates = [
    scoreField(item.shortName, rawQuery, normQuery, 65),
    scoreField(item.name, rawQuery, normQuery, 50),
    item.shortNameRu ? scoreField(item.shortNameRu, rawQuery, normQuery, 65) : 0,
    item.nameRu ? scoreField(item.nameRu, rawQuery, normQuery, 50) : 0,
  ]
  return Math.max(...candidates)
}

export function ItemSearch<T extends SearchableItem>({
  items,
  excludedIds,
  placeholder,
  ariaLabel = 'Search items',
  disabled = false,
  onSelect,
}: ItemSearchProps<T>) {
  const { lang, t } = useLang()
  const [query, setQuery] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const listboxId = useId()

  const effectivePlaceholder = placeholder ?? t.search.defaultPlaceholder

  const filtered = useMemo(() => {
    const trimmed = query.trim().toLowerCase()
    const norm = normalizeQuery(trimmed)
    const available = items.filter((item) => !excludedIds.has(item.id))

    if (!trimmed) {
      return available.slice(0, 12)
    }

    return available
      .map((item) => ({ item, score: scoreMatch(item, trimmed, norm) }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score
        return localizedShortName(a.item, lang).localeCompare(localizedShortName(b.item, lang))
      })
      .slice(0, 15)
      .map((entry) => entry.item)
  }, [items, excludedIds, query, lang])

  const safeActiveIndex = filtered.length === 0 ? -1 : Math.min(activeIndex, filtered.length - 1)

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handlePointerDown)
    return () => document.removeEventListener('mousedown', handlePointerDown)
  }, [])

  useEffect(() => {
    if (!isOpen || safeActiveIndex < 0) return
    const activeEl = listRef.current?.children[safeActiveIndex] as HTMLElement | undefined
    activeEl?.scrollIntoView({ block: 'nearest' })
  }, [isOpen, safeActiveIndex])

  const handleChoose = (item: T) => {
    onSelect(item)
    setQuery('')
    setActiveIndex(0)
    setIsOpen(false)
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (!isOpen) {
        setIsOpen(true)
        setActiveIndex(0)
      } else if (filtered.length > 0) {
        setActiveIndex((prev) => (prev + 1) % filtered.length)
      }
      return
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (!isOpen) {
        setIsOpen(true)
        setActiveIndex(Math.max(0, filtered.length - 1))
      } else if (filtered.length > 0) {
        setActiveIndex((prev) => (prev - 1 + filtered.length) % filtered.length)
      }
      return
    }

    if (event.key === 'Enter') {
      event.preventDefault()
      if (isOpen && safeActiveIndex >= 0 && filtered[safeActiveIndex]) {
        handleChoose(filtered[safeActiveIndex])
      } else if (!isOpen && query.trim().length > 0 && filtered.length > 0) {
        handleChoose(filtered[0])
      }
      return
    }

    if (event.key === 'Escape') {
      setIsOpen(false)
    }
  }

  const showDropdown = isOpen && !disabled

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-eft-accent"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>

        <input
          type="text"
          role="combobox"
          autoComplete="off"
          aria-label={ariaLabel}
          aria-expanded={showDropdown}
          aria-controls={listboxId}
          aria-autocomplete="list"
          aria-activedescendant={
            showDropdown && safeActiveIndex >= 0
              ? `${listboxId}-opt-${safeActiveIndex}`
              : undefined
          }
          disabled={disabled}
          value={query}
          placeholder={effectivePlaceholder}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value)
            setActiveIndex(0)
            setIsOpen(true)
          }}
          onKeyDown={handleKeyDown}
          className="w-full h-12 pl-10 pr-24 rounded-sm bg-eft-bg-deep border border-eft-border-strong focus:border-eft-accent focus:outline-none text-sm text-eft-text placeholder:text-eft-text-muted/70 transition-colors disabled:opacity-50"
        />

        <span className="pointer-events-none hidden sm:inline-flex items-center gap-1 absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[10px] uppercase tracking-wider text-eft-text-muted">
          <kbd className="px-1.5 py-0.5 rounded-[2px] border border-eft-border bg-eft-card">
            ↑↓
          </kbd>
          <kbd className="px-1.5 py-0.5 rounded-[2px] border border-eft-border bg-eft-card">
            ↵
          </kbd>
        </span>
      </div>

      {showDropdown && (
        <ul
          ref={listRef}
          id={listboxId}
          role="listbox"
          className="absolute z-30 mt-1.5 w-full max-h-72 overflow-y-auto rounded-sm border border-eft-border-strong bg-eft-bg-deep divide-y divide-eft-border/60"
        >
          {filtered.length === 0 ? (
            <li className="px-4 py-3 text-xs font-mono uppercase tracking-wider text-eft-text-muted">
              {t.search.empty}
            </li>
          ) : (
            filtered.map((item, idx) => {
              const isHighlighted = idx === safeActiveIndex
              const displayShort = localizedShortName(item, lang)
              const displayName = localizedName(item, lang)
              const displaySub = lang === 'ru' && item.subtitleRu ? item.subtitleRu : item.subtitle

              return (
                <li
                  key={item.id}
                  id={`${listboxId}-opt-${idx}`}
                  role="option"
                  aria-selected={isHighlighted}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onMouseDown={(e) => {
                    e.preventDefault()
                    handleChoose(item)
                  }}
                  className={`flex items-center gap-3 px-3 py-2 cursor-pointer transition-colors ${
                    isHighlighted
                      ? 'bg-eft-accent-muted text-eft-accent-bright'
                      : 'text-eft-text hover:bg-eft-card'
                  }`}
                >
                  <div className="h-9 w-12 shrink-0 rounded-[2px] border border-eft-border bg-eft-card flex items-center justify-center p-0.5 overflow-hidden">
                    <img
                      src={item.iconLink}
                      alt=""
                      width={48}
                      height={36}
                      loading="lazy"
                      decoding="async"
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2">
                      <span className="font-semibold text-sm truncate">{displayShort}</span>
                      {displaySub && (
                        <span className="font-mono text-[10px] uppercase tracking-wider text-eft-text-muted shrink-0">
                          {displaySub}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-eft-text-secondary truncate">{displayName}</p>
                  </div>
                </li>
              )
            })
          )}
        </ul>
      )}
    </div>
  )
}
