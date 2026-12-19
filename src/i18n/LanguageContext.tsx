import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { TRANSLATIONS, type Lang, type Translations } from './translations'

export const LANG_STORAGE_KEY = 'dailyraid_lang'
const IP_TIMEOUT_MS = 2500

interface LanguageContextValue {
  lang: Lang
  setLang: (next: Lang) => void
  toggleLang: () => void
  t: Translations
}

const LanguageContext = createContext<LanguageContextValue | null>(null)

function readSavedLang(): Lang | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(LANG_STORAGE_KEY)
    return raw === 'en' || raw === 'ru' ? raw : null
  } catch {
    return null
  }
}

function saveLang(lang: Lang): void {
  try {
    window.localStorage.setItem(LANG_STORAGE_KEY, lang)
  } catch {
    // Ignore storage errors (private browsing / quota).
  }
}

async function fetchCountryCode(url: string, timeoutMs: number): Promise<string | null> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(url, { signal: controller.signal })
    if (!res.ok) return null
    const data = (await res.json()) as Record<string, unknown>
    const raw = data.country ?? data.country_code ?? data.countryCode
    return typeof raw === 'string' ? raw.trim().toUpperCase() : null
  } catch {
    return null
  } finally {
    window.clearTimeout(timer)
  }
}

async function detectIsRussia(): Promise<boolean> {
  const primary = await fetchCountryCode('https://api.country.is/', IP_TIMEOUT_MS)
  if (primary !== null) return primary === 'RU'
  const fallback = await fetchCountryCode('https://ipdata.free/', IP_TIMEOUT_MS)
  return fallback === 'RU'
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => readSavedLang() ?? 'en')

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  // Run non-blocking IP country lookup only once when no explicit preference is saved.
  useEffect(() => {
    if (readSavedLang() !== null) return
    let cancelled = false

    detectIsRussia().then((isRu) => {
      if (cancelled) return
      // Re-check in case user clicked the manual toggle while request was in flight.
      if (readSavedLang() !== null) return
      const detected: Lang = isRu ? 'ru' : 'en'
      saveLang(detected)
      if (detected !== 'en') {
        setLangState(detected)
      }
    })

    return () => {
      cancelled = true
    }
  }, [])

  const setLang = useCallback((next: Lang) => {
    saveLang(next)
    setLangState(next)
  }, [])

  const toggleLang = useCallback(() => {
    setLangState((prev) => {
      const next: Lang = prev === 'en' ? 'ru' : 'en'
      saveLang(next)
      return next
    })
  }, [])

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      setLang,
      toggleLang,
      t: TRANSLATIONS[lang],
    }),
    [lang, setLang, toggleLang]
  )

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function useLang(): LanguageContextValue {
  const ctx = useContext(LanguageContext)
  if (!ctx) {
    throw new Error('useLang must be used inside LanguageProvider')
  }
  return ctx
}

export function localizedName(
  item: { name: string; nameRu?: string },
  lang: Lang
): string {
  return lang === 'ru' && item.nameRu ? item.nameRu : item.name
}

export function localizedShortName(
  item: { shortName: string; shortNameRu?: string },
  lang: Lang
): string {
  return lang === 'ru' && item.shortNameRu ? item.shortNameRu : item.shortName
}

export function localizedCategory(
  item: { category: string; categoryRu?: string },
  lang: Lang
): string {
  return lang === 'ru' && item.categoryRu ? item.categoryRu : item.category
}
