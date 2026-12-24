import { useCallback, useEffect, useState } from 'react'
import {
  deleteCreation,
  deletePerson,
  deleteShot,
  listCreations,
  listPeople,
  listShots,
  type Creation,
  type Person,
  type Shot,
} from '../lib/db'
import { getFrame, kindLabel } from '../lib/frames'
import { tr, useT } from '../lib/i18n'
import { canPrintSheet, sharePrintSheet } from '../lib/printSheet'
import { shareFiles, stamp, useObjectUrl } from '../lib/util'
import { videoExt } from '../lib/video'
import ImportButton from './ImportButton'
import { AlbumQr, CreationQr } from './QrSheet'

interface Props {
  onBack: () => void
  onGroup: () => void
  onEdit: (c: Creation, person: Person | null) => void
}

type Viewing = { kind: 'shot'; item: Shot } | { kind: 'creation'; item: Creation }

export default function Archive({ onBack, onGroup, onEdit }: Props) {
  const t = useT()
  const [people, setPeople] = useState<Person[]>([])
  const [shots, setShots] = useState<Shot[]>([])
  const [creations, setCreations] = useState<Creation[]>([])
  const [viewing, setViewing] = useState<Viewing | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [qr, setQr] = useState<Creation | 'album' | null>(null)

  const reload = useCallback(async () => {
    const [p, s, c] = await Promise.all([listPeople(), listShots(), listCreations()])
    setPeople(p)
    setShots(s)
    setCreations(c)
    setLoaded(true)
  }, [])
  useEffect(() => {
    void reload()
  }, [reload])

  const creationFile = (c: Creation) =>
    new File([c.image], `christmas-${stamp(c.createdAt)}.jpg`, { type: 'image/jpeg' })
  const shotFile = (s: Shot) => new File([s.photo], `photo-${stamp(s.createdAt)}.jpg`, { type: 'image/jpeg' })

  const groupCreations = creations.filter((c) => !c.personId)

  return (
    <div className="archive">
      <header className="top">
        <button className="btn ghost" onClick={onBack}>
          ← {t('처음으로', 'Home')}
        </button>
        <h2>{t('보관함', 'Gallery')}</h2>
        <div className="row">
          <button className="btn small" onClick={() => setQr('album')}>
            🎄 {t('앨범 QR', 'Album QR')}
          </button>
          <button className="btn small" onClick={onGroup}>
            🎅 {t('단체 9분할', 'Group 3×3')}
          </button>
          <button
            className="btn small"
            disabled={!creations.length}
            onClick={() => void shareFiles(creations.map(creationFile))}
          >
            {t('완성본 모두 저장', 'Save all finished')}
          </button>
        </div>
      </header>

      <div className="archive-body">
        {loaded && people.length === 0 && <p className="muted center">{t('아직 아무도 안 찍었어요', 'Nobody has taken photos yet')} 🎄</p>}

        {groupCreations.length > 0 && (
          <section className="person">
            <h3>🎅 {t('단체 사진', 'Group photos')}</h3>
            <div className="thumbs">
              {groupCreations.map((c) => (
                <Thumb key={c.id} blob={c.image} tall onClick={() => setViewing({ kind: 'creation', item: c })} />
              ))}
            </div>
          </section>
        )}

        {people.map((p) => {
          const ps = shots.filter((s) => s.personId === p.id)
          const pc = creations.filter((c) => c.personId === p.id)
          return (
            <section key={p.id} className="person">
              <h3>
                {p.name}
                <small>
                  {t(`사진 ${ps.length}장 · 완성본 ${pc.length}개`, `${ps.length} photos · ${pc.length} finished`)}
                </small>
                <ImportButton personId={p.id} className="btn tiny" onImported={() => void reload()} />
                <button
                  className="btn ghost tiny"
                  onClick={async () => {
                    if (
                      !confirm(
                        t(
                          `${p.name}님의 사진과 완성본을 모두 지울까요? 되돌릴 수 없어요.`,
                          `Delete all of ${p.name}'s photos and finished prints? This cannot be undone.`,
                        ),
                      )
                    )
                      return
                    await deletePerson(p.id)
                    void reload()
                  }}
                >
                  {t('삭제', 'Delete')}
                </button>
              </h3>
              {pc.length > 0 && (
                <div className="thumbs">
                  {pc.map((c) => (
                    <Thumb key={c.id} blob={c.image} tall onClick={() => setViewing({ kind: 'creation', item: c })} />
                  ))}
                </div>
              )}
              <div className="thumbs">
                {ps.map((s) => (
                  <Thumb key={s.id} blob={s.photo} onClick={() => setViewing({ kind: 'shot', item: s })} />
                ))}
              </div>
            </section>
          )
        })}
      </div>

      {viewing && (
        <Viewer
          blob={viewing.kind === 'shot' ? viewing.item.photo : viewing.item.image}
          caption={
            viewing.kind === 'creation'
              ? (() => {
                  const f = getFrame(viewing.item.frameId)
                  return `${kindLabel(f.kind)} · ${f.label}`
                })()
              : t('사진', 'Photo')
          }
          onClose={() => setViewing(null)}
          onShare={() =>
            void shareFiles([viewing.kind === 'shot' ? shotFile(viewing.item) : creationFile(viewing.item)])
          }
          onShareVideo={
            viewing.kind === 'creation' && viewing.item.video
              ? () => {
                  const c = viewing.item as Creation
                  void shareFiles([
                    new File([c.video!], `christmas-${stamp(c.createdAt)}.${videoExt(c.videoType)}`, {
                      type: c.videoType,
                    }),
                  ])
                }
              : undefined
          }
          onEdit={
            viewing.kind === 'creation'
              ? () => {
                  const c = viewing.item as Creation
                  onEdit(c, people.find((p) => p.id === c.personId) ?? null)
                }
              : undefined
          }
          onPrint={
            viewing.kind === 'creation' && canPrintSheet(viewing.item)
              ? () => sharePrintSheet(viewing.item as Creation)
              : undefined
          }
          onQr={viewing.kind === 'creation' ? () => setQr(viewing.item as Creation) : undefined}
          onDelete={async () => {
            if (!confirm(tr('이 항목을 지울까요? 되돌릴 수 없어요.', 'Delete this? This cannot be undone.'))) return
            if (viewing.kind === 'shot') await deleteShot(viewing.item.id)
            else await deleteCreation(viewing.item.id)
            setViewing(null)
            void reload()
          }}
        />
      )}
      {qr === 'album' && <AlbumQr onClose={() => setQr(null)} />}
      {qr && qr !== 'album' && (
        <CreationQr
          creation={qr}
          onUpdated={(c) => {
            setViewing((v) => (v?.kind === 'creation' && v.item.id === c.id ? { kind: 'creation', item: c } : v))
            void reload()
          }}
          onClose={() => setQr(null)}
        />
      )}
    </div>
  )
}

function Thumb({ blob, tall, onClick }: { blob: Blob; tall?: boolean; onClick: () => void }) {
  const url = useObjectUrl(blob)
  return (
    <button className={`thumb ${tall ? 'tall' : ''}`} onClick={onClick}>
      {url && <img src={url} alt="" />}
    </button>
  )
}

function Viewer(props: {
  blob: Blob
  caption: string
  onClose: () => void
  onShare: () => void
  onShareVideo?: () => void
  onEdit?: () => void
  onPrint?: () => Promise<void>
  onQr?: () => void
  onDelete: () => void
}) {
  const t = useT()
  const url = useObjectUrl(props.blob)
  const [printBusy, setPrintBusy] = useState(false)
  const print = async () => {
    if (!props.onPrint || printBusy) return
    setPrintBusy(true)
    try {
      await props.onPrint()
    } finally {
      setPrintBusy(false)
    }
  }
  return (
    <div className="modal" onClick={props.onClose}>
      <div className="viewer" onClick={(e) => e.stopPropagation()}>
        {url && <img src={url} alt="" />}
        <div className="viewer-bar">
          <span>{props.caption}</span>
          <button className="btn primary small" onClick={props.onShare}>
            📥 {t('저장 / 공유', 'Save / share')}
          </button>
          {props.onShareVideo && (
            <button className="btn small" onClick={props.onShareVideo}>
              🎬 {t('영상', 'Video')}
            </button>
          )}
          {props.onEdit && (
            <button className="btn small" onClick={props.onEdit}>
              ✏️ {t('수정', 'Edit')}
            </button>
          )}
          {props.onPrint && (
            <button className="btn small" onClick={() => void print()} disabled={printBusy}>
              🖨 {printBusy ? t('만드는 중…', 'Making…') : t('인화용 저장 (4×6)', 'Save for printing (4×6)')}
            </button>
          )}
          {props.onQr && (
            <button className="btn small" onClick={props.onQr}>
              📱 QR
            </button>
          )}
          <button className="btn ghost small" onClick={props.onDelete}>
            {t('삭제', 'Delete')}
          </button>
          <button className="btn small" onClick={props.onClose}>
            {t('닫기', 'Close')}
          </button>
        </div>
      </div>
    </div>
  )
}
