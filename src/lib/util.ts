import { useEffect, useState } from 'react'
import { loadFrameArt } from './frames'
import '@fontsource/fredoka/500.css'
import '@fontsource/fredoka/600.css'
import '@fontsource/caveat/700.css'
import '@fontsource/jua/400.css'
import '@fontsource/lobster/400.css'
import '@fontsource/josefin-sans/600.css'
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css'
import '@fontsource/dm-serif-display/400.css'
import '@fontsource/gowun-batang/korean-400.css'
import '@fontsource/gowun-batang/korean-700.css'
import '@fontsource/gowun-batang/400.css'
import '@fontsource/gowun-batang/700.css'

let fontsReady: Promise<void> | null = null
/** Canvas can only use web fonts once they are loaded. */
export function ensureFonts() {
  fontsReady ??= Promise.all([
    document.fonts.load('500 40px Fredoka'),
    document.fonts.load('600 40px Fredoka'),
    document.fonts.load('700 40px Caveat'),
    document.fonts.load('40px Lobster'),
    loadFrameArt(),
    document.fonts.load('40px Jua', '가'),
  ]).then(() => undefined)
  return fontsReady
}

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

export function useObjectUrl(blob: Blob | undefined | null) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!blob) return setUrl(undefined)
    const u = URL.createObjectURL(blob)
    setUrl(u)
    return () => URL.revokeObjectURL(u)
  }, [blob])
  return url
}

export function getSetting<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(`booth:${key}`)
    return v == null ? fallback : (JSON.parse(v) as T)
  } catch {
    return fallback
  }
}
export function setSetting<T>(key: string, v: T) {
  localStorage.setItem(`booth:${key}`, JSON.stringify(v))
}

/** Opens the iOS share sheet (Save Image / AirDrop / Print) or downloads as a fallback. */
export async function shareFiles(files: File[]) {
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean }
  if (nav.share && nav.canShare?.({ files })) {
    try {
      await nav.share({ files })
      return
    } catch (e) {
      if ((e as Error).name === 'AbortError') return
    }
  }
  for (const f of files) {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(f)
    a.download = f.name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 4000)
  }
}

export function stamp(ts = Date.now()) {
  const d = new Date(ts)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
}
