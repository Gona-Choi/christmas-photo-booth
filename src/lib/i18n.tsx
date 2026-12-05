import { useSyncExternalStore } from 'react'

/** Two UI languages: Korean (default) and English. Text lives next to its Korean original as tr('한국어', 'English'). */
export type Lang = 'ko' | 'en'

const KEY = 'booth:lang'

function initial(): Lang {
  // A QR link from the booth carries ?lang=, so guests see the booth's language.
  const p = new URLSearchParams(location.search).get('lang')
  if (p === 'ko' || p === 'en') return p
  // /en and /ko are shareable addresses that open in that language.
  const seg = location.pathname.split('/')[1]?.toLowerCase()
  if (seg === 'en' || seg === 'ko') return seg
  try {
    const v = localStorage.getItem(KEY)
    if (v === '"en"' || v === '"ko"') return JSON.parse(v) as Lang
  } catch {
    /* private mode */
  }
  return 'ko'
}

let lang: Lang = initial()
document.documentElement.lang = lang
const subs = new Set<() => void>()

export const getLang = () => lang

export function setLang(l: Lang) {
  if (l === lang) return
  lang = l
  try {
    localStorage.setItem(KEY, JSON.stringify(l))
  } catch {
    /* private mode */
  }
  document.documentElement.lang = l
  subs.forEach((f) => f())
}

const subscribe = (cb: () => void) => {
  subs.add(cb)
  return () => {
    subs.delete(cb)
  }
}

/** Current language; re-renders the component when it changes. */
export const useLang = () => useSyncExternalStore(subscribe, getLang)

/** Picks the text for the current language (for code outside components, e.g. async messages). */
export const tr = (ko: string, en: string) => (lang === 'en' ? en : ko)

/** Same as tr, but also subscribes the component to language changes. */
export function useT() {
  const l = useLang()
  return (ko: string, en: string) => (l === 'en' ? en : ko)
}

export function LangToggle({ className = '' }: { className?: string }) {
  const l = useLang()
  return (
    <div className={`lang-toggle ${className}`} role="group" aria-label="Language">
      <button className={l === 'ko' ? 'on' : ''} onClick={() => setLang('ko')}>
        KO
      </button>
      <button className={l === 'en' ? 'on' : ''} onClick={() => setLang('en')}>
        EN
      </button>
    </div>
  )
}
