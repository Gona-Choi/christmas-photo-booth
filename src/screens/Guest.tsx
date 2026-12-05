import { useEffect, useState } from 'react'
import { cloudReady, getUpload, listAlbum, type Upload } from '../lib/cloud'
import { LangToggle, tr, useT } from '../lib/i18n'
import { shareFiles } from '../lib/util'
import { timeLeft } from './QrSheet'

/** Pages that guests open on their own phones from a QR code. */

async function saveFile(url: string, name: string, type: string) {
  try {
    const blob = await (await fetch(url)).blob()
    await shareFiles([new File([blob], name, { type })])
  } catch {
    location.href = url
  }
}

function Page({ children }: { children: React.ReactNode }) {
  return (
    <div className="guest">
      <LangToggle className="guest-lang" />
      <header className="guest-head">
        <span>🎄</span> Merry Christmas <span>🎁</span>
      </header>
      {children}
    </div>
  )
}

type Load<T> = { s: 'loading' } | { s: 'ok'; v: T } | { s: 'err'; msg: string }

function useLoad<T>(fn: () => Promise<T>) {
  const [st, setSt] = useState<Load<T>>({ s: 'loading' })
  useEffect(() => {
    if (!cloudReady) return setSt({ s: 'err', msg: tr('저장소가 연결되지 않았어요', 'Storage is not connected') })
    fn()
      .then((v) => setSt({ s: 'ok', v }))
      .catch((e: Error) => setSt({ s: 'err', msg: e.message }))
  }, [])
  return st
}

export function DownloadPage({ id, onAlbum }: { id: string; onAlbum: () => void }) {
  const t = useT()
  const st = useLoad(() => getUpload(id))
  const [tab, setTab] = useState<'photo' | 'video'>('photo')

  if (st.s === 'loading') return <Page>{<div className="spinner" />}</Page>
  if (st.s === 'err') return (
      <Page>
        <p className="guest-msg">
          {t('불러오지 못했어요', 'Could not load')} 😢<br />
          <small>{st.msg}</small>
        </p>
      </Page>
    )
  const u = st.v
  if (!u)
    return (
      <Page>
        <p className="guest-msg">
          {t('다운로드 기간(24시간)이 지나서', 'The 24-hour download window has passed,')}
          <br />
          {t('사진이 사라졌어요', 'so this photo is gone')} 🎄
        </p>
      </Page>
    )

  return (
    <Page>
      {u.video && (
        <div className="seg">
          <button className={tab === 'photo' ? 'on' : ''} onClick={() => setTab('photo')}>
            📷 {t('사진', 'Photo')}
          </button>
          <button className={tab === 'video' ? 'on' : ''} onClick={() => setTab('video')}>
            🎬 {t('영상', 'Video')}
          </button>
        </div>
      )}
      <div className="guest-media">
        {tab === 'video' && u.video ? (
          <video src={u.video.view} autoPlay loop muted playsInline />
        ) : (
          <img src={u.photo!.view} alt={t('크리스마스 사진', 'Christmas photo')} />
        )}
      </div>
      <div className="guest-actions">
        <button className="btn primary big" onClick={() => void saveFile(u.photo!.download, `christmas-${u.id}.jpg`, 'image/jpeg')}>
          📥 {t('사진 저장', 'Save photo')}
        </button>
        {u.video && (
          <button
            className="btn big"
            onClick={() =>
              void saveFile(u.video!.download, `christmas-${u.id}.${u.video!.ext}`, u.video!.ext === 'mp4' ? 'video/mp4' : 'video/webm')
            }
          >
            🎬 {t('영상 저장', 'Save video')}
          </button>
        )}
        <p className="hint">
          {t('공유 창이 뜨면 “이미지 저장” / “비디오 저장”을 누르세요.', 'When the share sheet opens, tap “Save Image” / “Save Video”.')}
          <br />
          <b className="warn">{t('24시간 동안만 다운로드할 수 있어요', 'Download available for 24 hours only')}</b> · {timeLeft(u.createdAt)}
        </p>
        <button className="btn ghost" onClick={onAlbum}>
          🎄 {t('모두의 사진 보기', "See everyone's photos")}
        </button>
      </div>
    </Page>
  )
}

export function AlbumPage({ onOpen }: { onOpen: (id: string) => void }) {
  const t = useT()
  const st = useLoad<Upload[]>(listAlbum)
  return (
    <Page>
      <h2 className="guest-title">{t('우리의 크리스마스 앨범', 'Our Christmas album')}</h2>
      {st.s === 'loading' && <div className="spinner" />}
      {st.s === 'err' && (
        <p className="guest-msg">
          {t('불러오지 못했어요', 'Could not load')} 😢<br />
          <small>{st.msg}</small>
        </p>
      )}
      {st.s === 'ok' && st.v.length === 0 && <p className="guest-msg">{t('아직 올라온 사진이 없어요', 'No photos yet')} 🎄</p>}
      {st.s === 'ok' && st.v.length > 0 && (
        <>
          <p className="hint center">
            {t('사진을 누르면 저장할 수 있어요 · 올린 지 24시간이 지나면 사라져요', 'Tap a photo to save it · photos disappear 24 hours after upload')}
          </p>
          <div className="album">
            {st.v.map((u) => (
              <button key={u.id} onClick={() => onOpen(u.id)}>
                <img
                  src={u.photo!.view}
                  alt=""
                  loading="lazy"
                  onError={(e) => ((e.currentTarget.parentElement as HTMLElement).style.display = 'none')}
                />
              </button>
            ))}
          </div>
        </>
      )}
    </Page>
  )
}
