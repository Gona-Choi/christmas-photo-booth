import { useEffect, useRef, useState } from 'react'
import { getCreation, updateCreation, type Creation } from '../lib/db'
import { tr, useT } from '../lib/i18n'
import { getFrame } from '../lib/frames'
import { makePrintSheet } from '../lib/printSheet'
import { printerWhir } from '../lib/sound'
import { shareFiles, stamp, useObjectUrl } from '../lib/util'
import { canMakeVideo, makeCreationVideo, videoExt } from '../lib/video'
import { CreationQr } from './QrSheet'

interface Props {
  creationId: string
  onHome: () => void
  onArchive: () => void
}

type VideoState = { s: 'idle' } | { s: 'making'; p: number } | { s: 'ready' } | { s: 'none'; why: string }

export default function Done({ creationId, onHome, onArchive }: Props) {
  const t = useT()
  const [c, setC] = useState<Creation>()
  const [vs, setVs] = useState<VideoState>({ s: 'idle' })
  const [tab, setTab] = useState<'photo' | 'video'>('photo')
  const [qr, setQr] = useState(false)
  const [signal] = useState(() => ({ cancelled: false }))

  useEffect(() => {
    void getCreation(creationId).then(setC)
  }, [creationId])

  // Make the video automatically in the background while people look at the photo.
  const started = useRef(false)
  useEffect(() => {
    if (!c || started.current) return
    started.current = true
    if (c.video) return setVs({ s: 'ready' })
    if (!canMakeVideo()) return setVs({ s: 'none', why: tr('이 기기에서는 영상을 만들 수 없어요', 'This device cannot make videos') })
    setVs({ s: 'making', p: 0 })
    makeCreationVideo(c, (p) => !signal.cancelled && setVs({ s: 'making', p }), signal)
      .then(async (res) => {
        if (signal.cancelled) return
        if (!res) return setVs({ s: 'none', why: tr('영상으로 쓸 촬영 클립이 없어요', 'There are no camera clips to make a video from') })
        await updateCreation(c.id, { video: res.blob, videoType: res.type })
        setC({ ...c, video: res.blob, videoType: res.type })
        setVs({ s: 'ready' })
      })
      .catch((e: Error) => !signal.cancelled && setVs({ s: 'none', why: `${tr('영상 만들기 실패', 'Video failed')}: ${e.message}` }))
  }, [c, signal])
  useEffect(() => {
    signal.cancelled = false // (re)mounted
    return () => {
      signal.cancelled = true
    }
  }, [signal])

  const imgUrl = useObjectUrl(c?.image)
  const vidUrl = useObjectUrl(c?.video)

  // The print comes out of the booth slot first, like a real photo booth.
  const [printing, setPrinting] = useState(true)
  useEffect(() => {
    if (!imgUrl) return
    printerWhir(3.4)
    const timer = setTimeout(() => setPrinting(false), 5200)
    return () => clearTimeout(timer)
  }, [imgUrl])

  const sharePhoto = () =>
    c && void shareFiles([new File([c.image], `christmas-${stamp(c.createdAt)}.jpg`, { type: 'image/jpeg' })])
  const isStrip = !!c && getFrame(c.frameId)?.kind !== 'grid9'
  const [sheetBusy, setSheetBusy] = useState(false)
  const savePrintSheet = async () => {
    if (!c || sheetBusy) return
    setSheetBusy(true)
    try {
      const sheet = await makePrintSheet(c.image)
      await shareFiles([new File([sheet], `christmas-print-6x4-${stamp(c.createdAt)}.jpg`, { type: 'image/jpeg' })])
    } finally {
      setSheetBusy(false)
    }
  }
  const shareVideo = () =>
    c?.video &&
    void shareFiles([
      new File([c.video], `christmas-${stamp(c.createdAt)}.${videoExt(c.videoType)}`, { type: c.videoType }),
    ])

  return (
    <div className="done">
      <div className="done-image">
        {tab === 'video' && vidUrl ? (
          <video src={vidUrl} autoPlay loop muted playsInline />
        ) : (
          imgUrl && <img src={imgUrl} alt={t('완성된 사진', 'Finished photo')} />
        )}
      </div>
      <div className="done-side">
        <h2>{t('완성!', 'All done!')} 🎉</h2>
        <p className="muted">
          {t('이 기기의 보관함에 저장됐어요.', 'Saved to the gallery on this device.')}
        </p>
        <p className="keep-note">
          {t(
            '다른 기기에서는 보이지 않아요. 폰으로 받으려면 QR을 쓰세요. QR 링크는 24시간 뒤 사라져요.',
            'Other devices cannot see it. Use the QR code to get it on your phone. QR links disappear after 24 hours.',
          )}
        </p>

        {(vs.s === 'ready' || vs.s === 'making') && (
          <div className="seg">
            <button className={tab === 'photo' ? 'on' : ''} onClick={() => setTab('photo')}>
              📷 {t('사진', 'Photo')}
            </button>
            <button className={tab === 'video' ? 'on' : ''} disabled={vs.s !== 'ready'} onClick={() => setTab('video')}>
              🎬 {t('영상', 'Video')}
            </button>
          </div>
        )}

        <button className="btn primary big" onClick={sharePhoto}>
          📥 {t('사진 저장 / 공유', 'Save / share photo')}
        </button>

        {isStrip && (
          <div className="print-sheet">
            <button className="btn big" onClick={() => void savePrintSheet()} disabled={sheetBusy}>
              🖨 {sheetBusy ? t('만드는 중…', 'Making…') : t('인화용 저장 (6×4)', 'Save for printing (6×4)')}
            </button>
            <p className="hint">
              {t(
                '사진관·마트에서 6×4(10×15cm)로 뽑고 가운데를 자르면 인생네컷 크기 두 장이 나와요.',
                'Print it as 6×4 (10×15 cm) and cut down the middle for two booth-size strips.',
              )}
            </p>
          </div>
        )}

        {vs.s === 'making' && (
          <div className="progress">
            <div className="progress-label">🎬 {t('영상 만드는 중…', 'Making video…')} {Math.round(vs.p * 100)}%</div>
            <div className="progress-bar">
              <div style={{ width: `${vs.p * 100}%` }} />
            </div>
          </div>
        )}
        {vs.s === 'ready' && (
          <button className="btn big" onClick={shareVideo}>
            🎬 {t('영상 저장 / 공유', 'Save / share video')}
          </button>
        )}
        {vs.s === 'none' && <p className="hint">{vs.why}</p>}

        <button className="btn big qr-btn" onClick={() => setQr(true)} disabled={!c || vs.s === 'making' || vs.s === 'idle'}>
          📱 {t('QR로 폰에 받기', 'Get it on your phone (QR)')}
        </button>

        <p className="hint">
          {t(
            '공유 창에서 “이미지 저장” / “비디오 저장”을 누르면 사진첩에 들어가요. AirDrop도 돼요.',
            'In the share sheet, tap “Save Image” / “Save Video” to put it in Photos. AirDrop works too.',
          )}
        </p>
        <button className="btn big" onClick={onHome} disabled={vs.s === 'making'}>
          🎄 {t('다음 사람 찍기', 'Next person')}
        </button>
        <button className="btn ghost" onClick={onArchive} disabled={vs.s === 'making'}>
          🗂 {t('보관함 보기', 'Open gallery')}
        </button>
      </div>
      {printing && (
        <div className="print-stage booth" onClick={() => setPrinting(false)}>
          <div className="print-slot" />
          <div className="print-feed">
            {imgUrl && <img src={imgUrl} alt="" />}
          </div>
          <div className="print-label">{t('사진이 나오고 있어요', 'Printing your photo')}</div>
        </div>
      )}
      {qr && c && <CreationQr creation={c} onUpdated={setC} onClose={() => setQr(false)} />}
    </div>
  )
}
