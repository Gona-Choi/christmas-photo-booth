import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { addCreation, getShots, listPeople, listShots, uid, updateCreation, type Creation, type Person, type Shot } from '../lib/db'
import ImportButton from './ImportButton'
import { EFFECTS, hasEffect, mixOf, OLD_WARM, type EffectMix } from '../lib/effects'
import { kindLabel, type FrameDef } from '../lib/frames'
import { tr, useT } from '../lib/i18n'
import { exportFrame, photoRect, renderFrame, type PhotoSource, type Placement } from '../lib/render'
import { useObjectUrl } from '../lib/util'

interface Props {
  frame: FrameDef
  person: Person | null
  /** Shots from the session that was just taken; absent = pick from the whole archive. */
  sessionShotIds?: string[]
  /** A finished creation opened again from the gallery. */
  editing?: Creation
  onDone: (creationId: string) => void
  onBack: () => void
}

type Drag = {
  idx: number
  sx: number
  sy: number
  lx: number
  ly: number
  mode: 'pending' | 'pan' | 'swap'
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

export default function Editor({ frame, person, sessionShotIds, editing, onDone, onBack }: Props) {
  const t = useT()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [people, setPeople] = useState<Person[]>([])
  const [shots, setShots] = useState<Shot[]>([])
  const [view, setView] = useState<'session' | 'all'>(sessionShotIds ? 'session' : 'all')
  const [bitmaps, setBitmaps] = useState<Record<string, PhotoSource>>({})
  const [placements, setPlacements] = useState<(Placement | null)[]>(() =>
    frame.slots.map((_, i) => editing?.placements[i] ?? null),
  )
  const [selected, setSelected] = useState<number | null>(null)
  const [dropTarget, setDropTarget] = useState<number | null>(null)
  const [startMix] = useState<EffectMix>(() => (editing ? mixOf(editing) : {}))
  const [effects, setEffects] = useState(startMix)
  const [brightness, setBrightness] = useState(editing?.brightness ?? 0)
  /** True while the compare button is held down: shows the photos without effects. */
  const [comparing, setComparing] = useState(false)
  const [showNames, setShowNames] = useState(editing?.showNames ?? frame.kind === 'grid9')
  const [toast, setToast] = useState('')
  const [saving, setSaving] = useState(false)
  const drag = useRef<Drag | null>(null)
  const displayScale = frame.kind === 'grid9' ? 0.8 : 1

  useEffect(() => {
    void listPeople().then(setPeople)
  }, [])
  useEffect(() => {
    const load = view === 'session' && sessionShotIds ? getShots(sessionShotIds) : listShots()
    void load.then((list) => {
      setShots(list)
      if (!editing) return
      // Photos deleted since then leave an empty slot to fill again.
      const have = new Set(list.map((s) => s.id))
      setPlacements((ps) => ps.map((p) => (p && have.has(p.shotId) ? p : null)))
    })
  }, [view, sessionShotIds, editing])

  const nameOf = useMemo(() => {
    const m: Record<string, string> = {}
    for (const p of people) m[p.id] = p.name
    return m
  }, [people])

  // decode placed photos (full resolution) on demand
  const shotMeta = useRef<Record<string, Shot>>({})
  for (const s of shots) shotMeta.current[s.id] = s
  useEffect(() => {
    for (const p of placements) {
      if (!p || bitmaps[p.shotId]) continue
      const s = shotMeta.current[p.shotId]
      if (!s) continue
      void createImageBitmap(s.photo).then((bmp) =>
        setBitmaps((b) => (b[p.shotId] ? b : { ...b, [p.shotId]: { src: bmp, w: bmp.width, h: bmp.height } })),
      )
    }
  }, [placements, bitmaps, shots])
  const bitmapsRef = useRef(bitmaps)
  bitmapsRef.current = bitmaps
  useEffect(
    () => () => Object.values(bitmapsRef.current).forEach((b) => (b.src as ImageBitmap).close?.()),
    [],
  )

  const photos = useMemo(() => placements.map((p) => (p ? (bitmaps[p.shotId] ?? null) : null)), [placements, bitmaps])
  const names = useMemo(
    () =>
      showNames
        ? placements.map((p) => {
            const s = p && shotMeta.current[p.shotId]
            return s ? (nameOf[s.personId] ?? null) : null
          })
        : undefined,
    [showNames, placements, nameOf, shots],
  )

  // draw
  useEffect(() => {
    const c = canvasRef.current
    if (!c) return
    const id = requestAnimationFrame(() => {
      renderFrame(c.getContext('2d')!, frame, photos, placements, {
        scale: displayScale,
        effects: comparing ? {} : effects,
        brightness: comparing ? 0 : brightness,
        names,
        selected,
        dropTarget,
        emptyHints: true,
      })
    })
    return () => cancelAnimationFrame(id)
  }, [frame, photos, placements, effects, brightness, comparing, names, selected, dropTarget, displayScale])

  const flash = (msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(''), 1800)
  }

  const toFrame = (e: React.PointerEvent) => {
    const r = canvasRef.current!.getBoundingClientRect()
    return { x: ((e.clientX - r.left) / r.width) * frame.width, y: ((e.clientY - r.top) / r.height) * frame.height }
  }
  const hit = (pt: { x: number; y: number }) =>
    frame.slots.findIndex((s) => pt.x >= s.x && pt.x <= s.x + s.w && pt.y >= s.y && pt.y <= s.y + s.h)

  const onPointerDown = (e: React.PointerEvent) => {
    const pt = toFrame(e)
    const idx = hit(pt)
    if (idx < 0) {
      setSelected(null)
      return
    }
    ;(e.target as Element).setPointerCapture(e.pointerId)
    drag.current = { idx, sx: pt.x, sy: pt.y, lx: pt.x, ly: pt.y, mode: 'pending' }
  }

  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d) return
    const pt = toFrame(e)
    if (d.mode === 'pending' && Math.hypot(pt.x - d.sx, pt.y - d.sy) > 12) {
      if (!placements[d.idx]) return
      d.mode = selected === d.idx ? 'pan' : 'swap'
    }
    if (d.mode === 'pan') {
      const p = placements[d.idx]
      const ph = photos[d.idx]
      if (p && ph) {
        const slot = frame.slots[d.idx]
        const r = photoRect(slot, ph.w, ph.h, p)
        const ox = r.dw > slot.w ? clamp(p.ox + (pt.x - d.lx) / ((r.dw - slot.w) / 2), -1, 1) : 0
        const oy = r.dh > slot.h ? clamp(p.oy + (pt.y - d.ly) / ((r.dh - slot.h) / 2), -1, 1) : 0
        setPlacements((ps) => ps.map((q, i) => (i === d.idx && q ? { ...q, ox, oy } : q)))
      }
    } else if (d.mode === 'swap') {
      const t = hit(pt)
      setDropTarget(t >= 0 && t !== d.idx ? t : null)
    }
    d.lx = pt.x
    d.ly = pt.y
  }

  const onPointerUp = () => {
    const d = drag.current
    drag.current = null
    if (!d) return
    if (d.mode === 'pending') setSelected((s) => (s === d.idx ? null : d.idx))
    if (d.mode === 'swap' && dropTarget != null) {
      const t = dropTarget
      setPlacements((ps) => {
        const n = [...ps]
        ;[n[d.idx], n[t]] = [n[t], n[d.idx]]
        return n
      })
      setSelected(t)
    }
    setDropTarget(null)
  }

  const placeShot = (shotId: string) => {
    const target = selected ?? placements.findIndex((p) => !p)
    if (target == null || target < 0) {
      flash(tr('바꿀 칸을 먼저 눌러주세요', 'Tap a slot first'))
      return
    }
    const next = placements.map((p, i) => (i === target ? { shotId, zoom: 1, ox: 0, oy: 0 } : p))
    setPlacements(next)
    const nextEmpty = next.findIndex((p) => !p)
    setSelected(selected != null && placements[selected] ? target : nextEmpty >= 0 ? null : target)
  }

  const autoFill = () => {
    const used = new Set(placements.filter(Boolean).map((p) => p!.shotId))
    const pool = shots.filter((s) => !used.has(s.id))
    let k = 0
    setPlacements((ps) => ps.map((p) => p ?? (pool[k] ? { shotId: pool[k++].id, zoom: 1, ox: 0, oy: 0 } : null)))
  }

  const updateSelected = (fn: (p: Placement) => Placement) =>
    setPlacements((ps) => ps.map((p, i) => (i === selected && p ? fn(p) : p)))

  const filled = placements.filter(Boolean).length
  const total = frame.slots.length
  const ready = filled === total && photos.every(Boolean)

  const finish = useCallback(async (overwrite = false) => {
    if (!ready || saving) return
    if (
      overwrite &&
      !confirm(tr('원래 완성본을 지금 모습으로 바꿀까요? 되돌릴 수 없어요.', 'Replace the original with this version? This cannot be undone.'))
    )
      return
    setSaving(true)
    try {
      const image = await exportFrame(frame, photos, placements, { effects, brightness, names })
      if (overwrite && editing) {
        // The old video and QR link show the old photo, so both are made again.
        await updateCreation(editing.id, {
          image,
          placements: placements as Placement[],
          effects,
          brightness,
          showNames,
          video: undefined,
          videoType: undefined,
          upload: undefined,
          editedAt: Date.now(),
        })
        onDone(editing.id)
        return
      }
      const id = uid()
      await addCreation({
        id,
        personId: person?.id ?? null,
        frameId: frame.id,
        createdAt: Date.now(),
        image,
        placements: placements as Placement[],
        effects,
        brightness,
        showNames,
      })
      onDone(id)
    } catch (e) {
      setSaving(false)
      flash(`${tr('저장 실패', 'Save failed')}: ${(e as Error).message}`)
    }
  }, [ready, saving, frame, photos, placements, effects, brightness, names, person, showNames, editing, onDone])

  const usedAt = (shotId: string) =>
    placements.flatMap((p, i) => (p?.shotId === shotId ? [i + 1] : []))

  const groups = useMemo(() => {
    if (view === 'session') return [{ name: person?.name ?? '', shots }]
    const g = new Map<string, Shot[]>()
    for (const s of shots) g.set(s.personId, [...(g.get(s.personId) ?? []), s])
    return [...g.entries()].map(([pid, list]) => ({ name: nameOf[pid] ?? '?', shots: list }))
  }, [view, shots, person, nameOf])

  const sel = selected != null ? placements[selected] : null

  return (
    <div className="editor">
      <div className="editor-canvas-wrap">
        <canvas
          ref={canvasRef}
          width={Math.round(frame.width * displayScale)}
          height={Math.round(frame.height * displayScale)}
          className="editor-canvas"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        />
      </div>

      <aside className="editor-panel">
        <header className="panel-head">
          <button className="btn ghost small" onClick={onBack}>
            ← {t('뒤로', 'Back')}
          </button>
          <div>
            <div className="panel-title">
              {kindLabel(frame.kind)} · {frame.label}
            </div>
            <div className="panel-sub">
              {t('사진을 누르면 칸에 들어가요', 'Tap a photo to place it')} ({filled}/{total})
            </div>
          </div>
        </header>

        {sessionShotIds && (
          <div className="seg">
            <button className={view === 'session' ? 'on' : ''} onClick={() => setView('session')}>
              {t('방금 찍은 사진', 'Just taken')}
            </button>
            <button className={view === 'all' ? 'on' : ''} onClick={() => setView('all')}>
              {t('보관함 전체', 'Whole gallery')}
            </button>
          </div>
        )}

        {person && (
          <div className="tray-import">
            <ImportButton
              personId={person.id}
              onImported={(added) => setShots((s) => [...added, ...s])}
            />
            <span className="muted">{t('이 기기의 사진첩에서 골라 넣어요', 'Pick from this device’s photos')}</span>
          </div>
        )}

        <div className="tray">
          {groups.length === 0 || shots.length === 0 ? (
            <p className="muted">
              {person
                ? t('사진이 아직 없어요. 찍거나 📥 사진 가져오기로 넣어주세요!', 'No photos yet. Take some or use 📥 Add photos!')
                : t('보관함에 사진이 아직 없어요. 먼저 찍고 와주세요!', 'No photos in the gallery yet. Take some first!')}
            </p>
          ) : (
            groups.map((g) => (
              <section key={g.name}>
                {view === 'all' && <h4>{g.name}</h4>}
                <div className="tray-grid">
                  {g.shots.map((s) => (
                    <TrayItem key={s.id} shot={s} used={usedAt(s.id)} onTap={() => placeShot(s.id)} />
                  ))}
                </div>
              </section>
            ))
          )}
        </div>

        <div className="tools">
          {sel ? (
            <div className="tool-block highlight">
              <div className="tool-label">
                {t(`${selected! + 1}번 칸 · 사진을 손가락으로 밀어서 위치 조정`, `Slot ${selected! + 1} · drag the photo to move it`)}
              </div>
              <label className="slider">
                <span>{t('확대', 'Zoom')}</span>
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.01}
                  value={sel.zoom}
                  onChange={(e) => updateSelected((p) => ({ ...p, zoom: Number(e.target.value) }))}
                />
              </label>
              <div className="row">
                <button className="btn small" onClick={() => updateSelected((p) => ({ ...p, zoom: 1, ox: 0, oy: 0 }))}>
                  {t('원래대로', 'Reset')}
                </button>
                <button
                  className="btn small ghost"
                  onClick={() => {
                    setPlacements((ps) => ps.map((p, i) => (i === selected ? null : p)))
                  }}
                >
                  {t('칸 비우기', 'Clear slot')}
                </button>
              </div>
            </div>
          ) : (
            <div className="tool-hint">
              {t('칸을 누르면 선택 · 칸을 끌어서 다른 칸에 놓으면 자리 바꾸기', 'Tap a slot to select it · drag it onto another slot to swap')}
            </div>
          )}

          <div className="tool-block">
            <div className="tool-label effect-head">
              {t('밝기 · 효과', 'Brightness · Effects')}
              <div className="row">
                <button
                  className={`btn tiny compare ${comparing ? 'on' : ''}`}
                  disabled={!hasEffect(effects) && brightness === 0}
                  onPointerDown={(e) => {
                    // Keep getting events if the finger slides off, so letting go always ends it.
                    e.currentTarget.setPointerCapture(e.pointerId)
                    setComparing(true)
                  }}
                  onPointerUp={() => setComparing(false)}
                  onPointerCancel={() => setComparing(false)}
                  onLostPointerCapture={() => setComparing(false)}
                  onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && setComparing(true)}
                  onKeyUp={() => setComparing(false)}
                  onBlur={() => setComparing(false)}
                  onContextMenu={(e) => e.preventDefault()}
                >
                  👀 {t('비교하기', 'Compare')}
                </button>
                <button
                  className="btn tiny"
                  disabled={!hasEffect(effects) && brightness === 0}
                  onClick={() => {
                    setEffects({})
                    setBrightness(0)
                  }}
                >
                  {t('원본으로', 'Reset')}
                </button>
              </div>
            </div>
            <div className="effect-sliders">
              <div className="slider">
                <button className={`chip ${brightness !== 0 ? 'on' : ''}`} onClick={() => setBrightness(brightness !== 0 ? 0 : 0.3)}>
                  {t('밝기', 'Brightness')}
                </button>
                <input
                  type="range"
                  aria-label={t('밝기', 'Brightness')}
                  min={-0.6}
                  max={0.6}
                  step={0.02}
                  value={brightness}
                  onChange={(e) => setBrightness(Number(e.target.value))}
                />
              </div>
              {(startMix.warm ? [...EFFECTS, OLD_WARM] : EFFECTS).map((ef) => {
                const v = effects[ef.id] ?? 0
                const set = (n: number) => setEffects((m) => ({ ...m, [ef.id]: n }))
                return (
                  <div key={ef.id} className="slider">
                    <button className={`chip ${v > 0 ? 'on' : ''}`} onClick={() => set(v > 0 ? 0 : 0.5)}>
                      {t(ef.label, ef.en)}
                    </button>
                    <input
                      type="range"
                      aria-label={t(ef.label, ef.en)}
                      min={0}
                      max={1}
                      step={0.02}
                      value={v}
                      onChange={(e) => set(Number(e.target.value))}
                    />
                  </div>
                )
              })}
            </div>
            {frame.kind === 'grid9' && (
              <label className="toggle">
                <input type="checkbox" checked={showNames} onChange={(e) => setShowNames(e.target.checked)} />
                <span>{t('사진에 이름 넣기', 'Show names on photos')}</span>
              </label>
            )}
          </div>
        </div>

        <footer className="panel-foot">
          <button className="btn ghost" onClick={autoFill} disabled={filled === total}>
            {t('자동 채우기', 'Auto-fill')}
          </button>
          {editing && (
            <button className="btn" onClick={() => void finish(true)} disabled={!ready || saving}>
              {t('덮어쓰기', 'Overwrite')}
            </button>
          )}
          <button className="btn primary" onClick={() => void finish()} disabled={!ready || saving}>
            {saving ? t('만드는 중…', 'Making…') : editing ? t('새로 저장', 'Save as new') : t('완성하기 ✨', 'Finish ✨')}
          </button>
        </footer>
      </aside>

      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}

function TrayItem({ shot, used, onTap }: { shot: Shot; used: number[]; onTap: () => void }) {
  const url = useObjectUrl(shot.photo)
  return (
    <button className={`tray-item ${used.length ? 'used' : ''}`} onClick={onTap}>
      {url && <img src={url} alt="" draggable={false} />}
      {used.length > 0 && <span className="badge">{used.join(',')}</span>}
    </button>
  )
}
