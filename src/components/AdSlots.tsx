/**
 * Flip to `true` when real ad scripts are connected.
 * Keeping slots mounted (but hidden) prevents empty placeholder boxes from cluttering the UI.
 */
export const ADS_ENABLED = false

interface SideAdSlotProps {
  id: 'ad-left' | 'ad-right'
}

export function SideAdSlot({ id }: SideAdSlotProps) {
  if (!ADS_ENABLED) {
    return <aside id={id} data-ad-slot={id} aria-hidden="true" className="hidden" />
  }

  return (
    <aside
      id={id}
      aria-label="Advertisement"
      data-ad-slot={id}
      className="hidden xl:flex sticky top-[136px] w-[160px] h-[600px] shrink-0 flex-col items-center justify-center rounded-sm border border-eft-border bg-eft-bg-deep"
    />
  )
}

interface BottomAdBannerProps {
  collapsed: boolean
  onToggleCollapse: () => void
}

export function BottomAdBanner({ collapsed, onToggleCollapse }: BottomAdBannerProps) {
  if (!ADS_ENABLED) {
    return <div id="ad-bottom" data-ad-slot="ad-bottom" aria-hidden="true" className="hidden" />
  }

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
          className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-t-sm border border-b-0 border-eft-border bg-eft-bg-deep text-[9px] font-mono uppercase tracking-[0.18em] text-eft-text-muted hover:text-eft-text transition-colors cursor-pointer"
        >
          <span>{collapsed ? 'Show' : 'Hide'}</span>
        </button>
      </div>

      {!collapsed && (
        <div
          id="ad-bottom-frame"
          className="pointer-events-auto w-full border-t border-eft-border bg-eft-bg-deep py-1.5 px-2 flex items-center justify-center"
        >
          <div className="w-[320px] h-[50px] md:w-[728px] md:h-[90px]" />
        </div>
      )}
    </div>
  )
}
