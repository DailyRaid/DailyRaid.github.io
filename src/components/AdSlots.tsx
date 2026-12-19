interface SideAdSlotProps {
  id: 'ad-left' | 'ad-right'
  label?: string
}

/**
 * Sticky 160x600 skyscraper ad rail rendered only on desktop viewports (>= 1280px).
 */
export function SideAdSlot({ id, label = '160×600' }: SideAdSlotProps) {
  return (
    <aside
      id={id}
      aria-label="Advertisement"
      data-ad-slot={id}
      className="hidden xl:flex sticky top-[136px] w-[160px] h-[600px] shrink-0 flex-col items-center justify-center rounded-sm border border-dashed border-eft-border bg-eft-card/60 text-eft-text-muted select-none"
    >
      <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-eft-text-muted/70">
        Advertisement
      </span>
      <span className="stat-mono text-[11px] text-eft-text-muted/50 mt-1">
        {label}
      </span>
    </aside>
  )
}

interface BottomAdBannerProps {
  collapsed: boolean
  onToggleCollapse: () => void
}

/**
 * Sticky bottom ad container sized 320x50 on mobile and 728x90 on desktop,
 * with a subtle collapse toggle so players can reclaim vertical space.
 */
export function BottomAdBanner({
  collapsed,
  onToggleCollapse,
}: BottomAdBannerProps) {
  return (
    <div
      id="ad-bottom"
      aria-label="Advertisement"
      data-ad-slot="ad-bottom"
      data-collapsed={collapsed}
      className="fixed bottom-0 inset-x-0 z-30 flex flex-col items-center pointer-events-none"
    >
      <div className="pointer-events-auto flex items-center justify-center">
        <button
          type="button"
          onClick={onToggleCollapse}
          aria-expanded={!collapsed}
          aria-controls="ad-bottom-frame"
          className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-t-sm border border-b-0 border-eft-border bg-eft-bg-deep/95 text-[9px] font-mono uppercase tracking-[0.2em] text-eft-text-muted hover:text-eft-text transition-colors cursor-pointer"
        >
          <span>{collapsed ? 'Show Ad' : 'Hide Ad'}</span>
          <svg
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            className={`w-2.5 h-2.5 transition-transform ${collapsed ? 'rotate-180' : ''}`}
            aria-hidden="true"
          >
            <path d="m4 6 4 4 4-4" />
          </svg>
        </button>
      </div>

      {!collapsed && (
        <div
          id="ad-bottom-frame"
          className="pointer-events-auto w-full border-t border-eft-border bg-eft-bg-deep/95 backdrop-blur-sm py-1.5 px-2 flex items-center justify-center"
        >
          <div className="w-[320px] h-[50px] md:w-[728px] md:h-[90px] rounded-[2px] border border-dashed border-eft-border bg-eft-card/70 flex flex-col items-center justify-center text-eft-text-muted select-none">
            <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-eft-text-muted/70">
              Advertisement
            </span>
            <span className="stat-mono text-[10px] text-eft-text-muted/50">
              <span className="md:hidden">320×50</span>
              <span className="hidden md:inline">728×90</span>
            </span>
          </div>
        </div>
      )}
    </div>
  )
}
