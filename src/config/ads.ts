export interface AdUnitConfig {
  key: string
  width: number
  height: number
}

export const ADS_ENABLED = true

export const ADSTERRA_CONFIG = {
  scriptHost: 'bauval.org',
  scriptPathPrefix: '/22',
  units: {
    left: {
      key: 'dfca89c590a14a0a08a85cba516be079',
      width: 160,
      height: 600,
    },
    right: {
      key: 'dfca89c590a14a0a08a85cba516be079',
      width: 160,
      height: 600,
    },
    bottomDesktop: {
      key: '4a63f45876f1f68156d3b29573ad972b',
      width: 728,
      height: 90,
    },
    bottomMobile: {
      key: 'PASTE_320x50_KEY_HERE',
      width: 320,
      height: 50,
    },
  },
} as const satisfies {
  scriptHost: string
  scriptPathPrefix: string
  units: Record<'left' | 'right' | 'bottomDesktop' | 'bottomMobile', AdUnitConfig>
}

export function isAdKeyConfigured(key: string): boolean {
  const trimmed = key.trim()
  return trimmed.length > 0 && !trimmed.startsWith('PASTE_')
}

export function isAdUnitActive(unit: AdUnitConfig): boolean {
  return ADS_ENABLED && isAdKeyConfigured(unit.key)
}
