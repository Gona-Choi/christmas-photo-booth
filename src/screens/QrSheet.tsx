import { useEffect, useMemo, useState } from 'react'
import { renderSVG } from 'uqr'
import { albumLink, cloudReady, downloadLink, isFresh, KEEP_MS, uploadCreation } from '../lib/cloud'
import { getCreation, updateCreation, type Creation } from '../lib/db'
import { tr, useT } from '../lib/i18n'

export function Qr({ text, size = 260 }: { text: string; size?: number }) {
  const svg = useMemo(
    () => renderSVG(text, { border: 2, pixelSize: 10, blackColor: '#22463c', whiteColor: '#ffffff' }),
    [text],
  )
  return <div className="qr" style={{ width: size, height: size }} dangerouslySetInnerHTML={{ __html: svg }} />
}

/** Time left until the 24-hour limit, e.g. "5시간 남음" / "5 hours left". */
export function timeLeft(at: number) {
  const h = Math.max(0, (at + KEEP_MS - Date.now()) / 3_600_000)
  if (h >= 1) {
    const n = Math.ceil(h)
    return tr(`${n}시간 남음`, `${n} hour${n === 1 ? '' : 's'} left`)
  }
  const m = Math.max(1, Math.round(h * 60))
  return tr(`${m}분 남음`, `${m} min left`)
}

function Shell({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  const t = useT()
  return (
    <div className="modal" onClick={onClose}>
      <div className="sheet qr-sheet" onClick={(e) => e.stopPropagation()}>
        <h2>{title}</h2>
        {children}
        <button className="btn primary" onClick={onClose}>
          {t('닫기', 'Close')}
        </button>
      </div>
    </div>
  )
}

// One upload per creation at a time, even if the sheet is opened twice.
const inflight = new Map<string, Promise<{ id: string; at: number }>>()
function uploadOnce(c: Creation) {
  const key = `${c.id}@${c.editedAt ?? 0}`
  let p = inflight.get(key)
  if (!p) {
    p = uploadCreation(c).then(async (u) => {
      // Skip if it was edited meanwhile: this link shows the old photo.
      if ((await getCreation(c.id))?.editedAt === c.editedAt) await updateCreation(c.id, { upload: u })
      return u
    })
    inflight.set(key, p)
    void p.catch(() => undefined).finally(() => inflight.delete(key))
  }
  return p
}

const notReady = () => tr('아직 온라인 저장소(Supabase)가 연결되지 않았어요.', 'Online storage (Supabase) is not connected yet.')

/** Uploads a creation (once per 24 hours) and shows its download QR. */
export function CreationQr({
  creation,
  onUpdated,
  onClose,
}: {
  creation: Creation
  onUpdated: (c: Creation) => void
  onClose: () => void
}) {
  const t = useT()
  const fresh = isFresh(creation.upload?.at) ? creation.upload! : null
  const [up, setUp] = useState(fresh)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(!fresh && cloudReady)
  const [tries, setTries] = useState(0)

  useEffect(() => {
    if (up || !cloudReady) return
    let dead = false
    setBusy(true)
    setErr('')
    uploadOnce(creation)
      .then((u) => {
        if (dead) return
        setUp(u)
        onUpdated({ ...creation, upload: u })
      })
      .catch((e: Error) => !dead && setErr(e.message))
      .finally(() => !dead && setBusy(false))
    return () => {
      dead = true
    }
  }, [tries])

  return (
    <Shell title={`📱 ${t('폰으로 받기', 'Get it on your phone')}`} onClose={onClose}>
      {!cloudReady ? (
        <p className="muted">{notReady()}</p>
      ) : up ? (
        <>
          <Qr text={downloadLink(up.id)} />
          <p>
            {creation.video
              ? t('폰 카메라로 QR을 찍으면 사진과 영상을 받을 수 있어요.', 'Scan the QR with your phone camera to get the photo and video.')
              : t('폰 카메라로 QR을 찍으면 사진을 받을 수 있어요.', 'Scan the QR with your phone camera to get the photo.')}
            <br />
            <b className="warn">{t('24시간 동안만 다운로드할 수 있어요', 'Download available for 24 hours only')}</b>{' '}
            <span className="muted">· {timeLeft(up.at)}</span>
          </p>
        </>
      ) : busy ? (
        <div className="qr-wait">
          <div className="spinner" />
          <p className="muted">
            {t('올리는 중…', 'Uploading…')} {creation.video ? t('(영상 포함)', '(with video)') : ''}
          </p>
        </div>
      ) : (
        <>
          <p className="warn">
            {t('올리지 못했어요', 'Upload failed')}: {err || t('알 수 없는 오류', 'unknown error')}
          </p>
          <p className="muted">{t('와이파이(인터넷) 연결을 확인하고 다시 해보세요.', 'Check the Wi-Fi (internet) connection and try again.')}</p>
          <button className="btn" onClick={() => setTries((t) => t + 1)}>
            {t('다시 시도', 'Try again')}
          </button>
        </>
      )}
    </Shell>
  )
}

export function AlbumQr({ onClose }: { onClose: () => void }) {
  const t = useT()
  return (
    <Shell title={`🎄 ${t('파티 앨범', 'Party album')}`} onClose={onClose}>
      {!cloudReady ? (
        <p className="muted">{notReady()}</p>
      ) : (
        <>
          <Qr text={albumLink()} />
          <p>
            {t('QR로 올린 모든 사람의 사진을 한 번에 볼 수 있어요.', "See everyone's QR-shared photos in one place.")}
            <br />
            <b className="warn">{t('올린 지 24시간이 지난 사진은 자동으로 사라져요', 'Photos disappear 24 hours after upload')}</b>
          </p>
        </>
      )}
    </Shell>
  )
}
