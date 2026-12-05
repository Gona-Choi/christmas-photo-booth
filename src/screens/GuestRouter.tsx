import { useEffect, useState } from 'react'
import { ensureFonts } from '../lib/util'
import { AlbumPage, DownloadPage } from './Guest'

type View = { d: string } | { album: true }

const read = (): View => {
  const p = new URLSearchParams(location.search)
  const d = p.get('d')
  return d ? { d } : { album: true }
}

/** Routes the guest pages (?d=<id> and ?album) with real history, so the back button works. */
export default function GuestRouter() {
  const [view, setView] = useState(read)
  const [fonts, setFonts] = useState(false)
  useEffect(() => {
    void ensureFonts().finally(() => setFonts(true))
    const on = () => setView(read())
    window.addEventListener('popstate', on)
    return () => window.removeEventListener('popstate', on)
  }, [])
  const go = (url: string) => {
    history.pushState(null, '', url)
    setView(read())
    window.scrollTo(0, 0)
  }
  if (!fonts) return <div className="loading">🎄</div>
  return 'd' in view ? (
    <DownloadPage key={view.d} id={view.d} onAlbum={() => go('/?album')} />
  ) : (
    <AlbumPage onOpen={(id) => go(`/?d=${id}`)} />
  )
}
