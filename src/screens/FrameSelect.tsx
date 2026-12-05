import { useEffect, useState } from 'react'

import type { Person } from '../lib/db'
import { FRAMES, kindLabel, type FrameDef, type FrameKind } from '../lib/frames'
import { useT } from '../lib/i18n'
import FramePreview from './FramePreview'

interface Props {
  person: Person
  onShoot: (f: FrameDef) => void
  onFromArchive: (f: FrameDef) => void
  onBack: () => void
}

function useViewport() {
  const [vp, setVp] = useState({ w: window.innerWidth, h: window.innerHeight })
  useEffect(() => {
    const on = () => setVp({ w: window.innerWidth, h: window.innerHeight })
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return vp
}
const KINDS: FrameKind[] = ['strip4', 'strip3', 'grid9']

export default function FrameSelect({ person, onShoot, onFromArchive, onBack }: Props) {
  const t = useT()
  const [kind, setKind] = useState<FrameKind>('strip4')
  const [frameId, setFrameId] = useState(FRAMES[0].id)
  const list = FRAMES.filter((f) => f.kind === kind)
  const frame = FRAMES.find((f) => f.id === frameId) ?? list[0]
  const vp = useViewport()
  // fit three strips side by side (or the one 9-grid) inside the screen
  const stripH = Math.min(420, vp.h * 0.5, ((vp.w - 120) / 3 - 28) * 3)
  const gridH = Math.min(420, vp.h * 0.5, (vp.w - 80) * 1.25)

  return (
    <div className="frames">
      <header className="top">
        <button className="btn ghost" onClick={onBack}>
          ← {t('처음으로', 'Home')}
        </button>
        <h2>
          {t('', 'Hi ')}
          <b>{person.name}</b>
          {t('님, 프레임을 골라주세요', ', pick a frame')}
        </h2>
        <span />
      </header>

      <div className="seg big">
        {KINDS.map((k) => (
          <button
            key={k}
            className={kind === k ? 'on' : ''}
            onClick={() => {
              setKind(k)
              setFrameId(FRAMES.find((f) => f.kind === k)!.id)
            }}
          >
            {kindLabel(k)}
            {k === 'strip4' && <small> {t('기본', 'default')}</small>}
          </button>
        ))}
      </div>

      <div className="frame-list">
        {list.map((f) => (
          <button key={f.id} className={`frame-card ${f.id === frame.id ? 'on' : ''}`} onClick={() => setFrameId(f.id)}>
            <FramePreview frame={f} height={Math.round(f.kind === 'grid9' ? gridH : stripH)} />
            <span>{f.label}</span>
          </button>
        ))}
      </div>

      <footer className="frames-foot">
        {frame.shootable ? (
          <button className="btn primary big" onClick={() => onShoot(frame)}>
            📸 {t('찍고 만들기', 'Take photos')}
          </button>
        ) : (
          <div className="muted">{t('9분할은 보관함에 있는 사진으로 만들어요', 'The 3×3 grid uses photos from the gallery')}</div>
        )}
        <button className="btn big" onClick={() => onFromArchive(frame)}>
          🗂 {t('보관함 사진으로 만들기', 'Use gallery photos')}
        </button>
      </footer>
    </div>
  )
}
