import { ADSTERRA_CONFIG, isAdUnitActive } from '../config/ads'
import { useMediaQuery } from './useMediaQuery'

export function useHasActiveBottomAd(): boolean {
  const isDesktopBanner = useMediaQuery('(min-width: 768px)')
  const unit = isDesktopBanner
    ? ADSTERRA_CONFIG.units.bottomDesktop
    : ADSTERRA_CONFIG.units.bottomMobile
  return isAdUnitActive(unit)
}
