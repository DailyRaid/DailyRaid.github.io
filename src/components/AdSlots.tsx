import { ADSTERRA_CONFIG, isAdUnitActive } from '../config/ads'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { AdsterraBanner } from './AdsterraBanner'

interface SideAdSlotProps {
  id: 'ad-left' | 'ad-right'
  refreshKey?: number
}

export function SideAdSlot({ id, refreshKey = 0 }: SideAdSlotProps) {
  const isDesktop = useMediaQuery('(min-width: 1280px)')
  const unit = id === 'ad-left' ? ADSTERRA_CONFIG.units.left : ADSTERRA_CONFIG.units.right

  if (!isDesktop || !isAdUnitActive(unit)) {
    return <aside id={id} data-ad-slot={id} aria-hidden="true" className="hidden" />
  }

  return (
    <aside
      id={id}
      aria-label="Advertisement"
      data-ad-slot={id}
      className="sticky top-[136px] w-[160px] h-[600px] shrink-0 overflow-hidden"
    >
      <AdsterraBanner
        key={`${id}-${refreshKey}`}
        adKey={unit.key}
        width={unit.width}
        height={unit.height}
        scriptHost={ADSTERRA_CONFIG.scriptHost}
        scriptPathPrefix={ADSTERRA_CONFIG.scriptPathPrefix}
        refreshKey={refreshKey}
      />
    </aside>
  )
}

interface BottomAdBannerProps {
  collapsed: boolean
  refreshKey?: number
  onToggleCollapse: () => void
}

export function BottomAdBanner({
  collapsed,
  refreshKey = 0,
  onToggleCollapse,
}: BottomAdBannerProps) {
  const isDesktopBanner = useMediaQuery('(min-width: 768px)')
  const unit = isDesktopBanner
    ? ADSTERRA_CONFIG.units.bottomDesktop
    : ADSTERRA_CONFIG.units.bottomMobile
  const slotVariant = isDesktopBanner ? 'desktop' : 'mobile'

  if (!isAdUnitActive(unit)) {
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
          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-t-sm border border-b-0 border-eft-border bg-eft-bg-deep text-[9px] font-mono uppercase tracking-[0.16em] text-eft-text-muted hover:text-eft-text transition-colors cursor-pointer"
        >
          <span>{collapsed ? 'Show' : 'Hide'}</span>
        </button>
      </div>

      {!collapsed && (
        <div
          id="ad-bottom-frame"
          style={{ minHeight: unit.height + 8 }}
          className="pointer-events-auto w-full border-t border-eft-border bg-eft-bg-deep py-1 px-2 flex items-center justify-center"
        >
          <AdsterraBanner
            key={`ad-bottom-${slotVariant}-${refreshKey}`}
            adKey={unit.key}
            width={unit.width}
            height={unit.height}
            scriptHost={ADSTERRA_CONFIG.scriptHost}
            scriptPathPrefix={ADSTERRA_CONFIG.scriptPathPrefix}
            refreshKey={refreshKey}
          />
        </div>
      )}
    </div>
  )
}
