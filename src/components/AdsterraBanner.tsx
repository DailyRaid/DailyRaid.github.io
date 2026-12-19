import { memo, useMemo } from 'react'
import { isAdKeyConfigured } from '../config/ads'

export interface AdsterraBannerProps {
  adKey: string
  width: number
  height: number
  scriptHost: string
  scriptPathPrefix?: string
  refreshKey?: number
  className?: string
}

function normalizeScriptHost(host: string): string {
  return host.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '')
}

function normalizePathPrefix(prefix: string): string {
  const clean = prefix.trim().replace(/^\/+|\/+$/g, '')
  return clean ? `/${clean}` : ''
}

/**
 * Renders a single Adsterra banner inside an isolated iframe srcDoc container
 * so multiple simultaneous units do not collide on window.atOptions.
 */
export const AdsterraBanner = memo(function AdsterraBanner({
  adKey,
  width,
  height,
  scriptHost,
  scriptPathPrefix = '/22',
  refreshKey = 0,
  className = '',
}: AdsterraBannerProps) {
  const configured = isAdKeyConfigured(adKey)

  const srcDoc = useMemo(() => {
    if (!configured) return ''
    const cleanKey = adKey.trim()
    const cleanHost = normalizeScriptHost(scriptHost)
    const cleanPrefix = normalizePathPrefix(scriptPathPrefix)
    const atOptions = {
      key: cleanKey,
      format: 'iframe',
      height,
      width,
      params: {},
    }
    const scriptUrl = `https://${cleanHost}${cleanPrefix}/${encodeURIComponent(cleanKey)}`
    const closeScript = '</' + 'script>'
    return [
      '<!doctype html>',
      `<!-- r:${refreshKey} -->`,
      '<html><head><meta charset="utf-8">',
      '<style>html,body{margin:0;padding:0;overflow:hidden;background:transparent;}</style>',
      '</head><body>',
      `<script>atOptions=${JSON.stringify(atOptions)};${closeScript}`,
      `<script data-cfasync="false" src=${JSON.stringify(scriptUrl)}>${closeScript}`,
      '</body></html>',
    ].join('')
  }, [configured, adKey, width, height, scriptHost, scriptPathPrefix, refreshKey])

  if (!configured) return null

  return (
    <iframe
      title={`Advertisement ${width}x${height}`}
      width={width}
      height={height}
      frameBorder="0"
      scrolling="no"
      srcDoc={srcDoc}
      className={className}
      style={{ border: 0, display: 'block', width, height }}
    />
  )
})
