import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { addShot, deleteShot, uid, type Person } from '../lib/db'
import { capturePhoto, demoCamera, openCamera, startClip } from '../lib/camera'
import type { FrameDef } from '../lib/frames'
import { kindLabel } from '../lib/frames'
import { tr, useT } from '../lib/i18n'
import { POSES, poseSub, poseTitle } from '../lib/poses'
import { useTrigger, useWakeLock } from '../lib/input'
import { beep, shutter, unlockAudio } from '../lib/sound'
import { getSetting, sleep } from '../lib/util'

export const SHOT_COUNT = 6
const COUNTDOWN = 5

type Phase = 'loading' | 'error' | 'ready' | 'running' | 'saving'

interface Props {
  frame: FrameDef
  person: Person
  onDone: (shotIds: string[]) => void
  onCancel: () => void
  /** Back pressed mid-shoot: shots are thrown away and we go to the home screen. */
  onAbort: () => void
}

export default function Camera({ frame, person, onDone, onCancel, onAbort }: Props) {
  const t = useT()
  const videoRef = useRef<HTMLVideoElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const stopDemoRef = useRef<(() => void) | null>(null)
  const cancelled = useRef(false)
  const takenIds = useRef<string[]>([])
  // Set while a countdown second is ticking; calling it ends the countdown early (remote pressed).
  const skipCountdown = useRef<(() => void) | null>(null)
  const tick = (ms: number) =>
    new Promise<boolean>((res) => {
      const timer = setTimeout(() => {
        skipCountdown.current = null
        res(false)
      }, ms)
      skipCountdown.current = () => {
        clearTimeout(timer)
        skipCountdown.current = null
        res(true)
      }
    })
  const [phase, setPhase] = useState<Phase>('loading')
  const [error, setError] = useState('')
  const [count, setCount] = useState<number | null>(null)
  const [flash, setFlash] = useState(0)
  const [index, setIndex] = useState(0)
  const [thumbs, setThumbs] = useState<string[]>([])
  const [review, setReview] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [guide, setGuide] = useState<{ left: number; top: number; width: number; height: number } | null>(null)
  const mirror = getSetting('mirror', true)
  useWakeLock(true)

  const attach = useCallback((stream: MediaStream) => {
    streamRef.current = stream
    const v = videoRef.current!
    v.srcObject = stream
    void v.play().catch(() => {})
    setPhase('ready')
  }, [])

  const startDemo = useCallback(() => {
    const d = demoCamera()
    stopDemoRef.current = d.stop
    attach(d.stream)
  }, [attach])

  useEffect(() => {
    cancelled.current = false
    let alive = true
    const wantDemo = new URLSearchParams(location.search).has('demo')
    if (wantDemo) startDemo()
    else
      openCamera()
        .then((s) => {
          if (!alive) s.getTracks().forEach((t) => t.stop())
          else attach(s)
        })
        .catch((e: Error) => {
          if (!alive) return
          setError(
            e.name === 'NotAllowedError'
              ? tr(
                  '카메라 권한이 거부됐어요. 설정 > Safari > 카메라에서 허용해 주세요.',
                  'Camera access was denied. Allow it in Settings > Safari > Camera.',
                )
              : `${tr('카메라를 열 수 없어요', 'Cannot open the camera')} (${e.name || e.message})`,
          )
          setPhase('error')
        })
    return () => {
      alive = false
      cancelled.current = true
      streamRef.current?.getTracks().forEach((t) => t.stop())
      streamRef.current = null
      stopDemoRef.current?.()
      stopDemoRef.current = null
    }
  }, [attach, startDemo])

  // Guide box = the part of the camera image that will land in the frame slot.
  const layoutGuide = useCallback(() => {
    const v = videoRef.current
    const wrap = wrapRef.current
    if (!v || !wrap || !v.videoWidth) return
    const cw = wrap.clientWidth
    const ch = wrap.clientHeight
    const s = Math.min(cw / v.videoWidth, ch / v.videoHeight)
    const dw = v.videoWidth * s
    const dh = v.videoHeight * s
    const slot = frame.slots[0]
    const aspect = slot.w / slot.h
    let gw = dw
    let gh = dw / aspect
    if (gh > dh) {
      gh = dh
      gw = dh * aspect
    }
    setGuide({ left: (cw - gw) / 2, top: (ch - gh) / 2, width: gw, height: gh })
  }, [frame])

  useLayoutEffect(() => {
    const v = videoRef.current
    if (!v) return
    v.addEventListener('loadedmetadata', layoutGuide)
    v.addEventListener('resize', layoutGuide)
    window.addEventListener('resize', layoutGuide)
    return () => {
      v.removeEventListener('loadedmetadata', layoutGuide)
      v.removeEventListener('resize', layoutGuide)
      window.removeEventListener('resize', layoutGuide)
    }
  }, [layoutGuide])

  const run = useCallback(async (instant = false) => {
    if (phase !== 'ready') return
    unlockAudio()
    setPhase('running')
    const ids: string[] = []
    takenIds.current = ids
    for (let i = 0; i < SHOT_COUNT; i++) {
      if (cancelled.current) return
      setIndex(i)
      const stream = streamRef.current!
      const clip = startClip(stream)
      for (let c = COUNTDOWN; c >= 1; c--) {
        if (instant && i === 0) break // remote press: first photo right away
        setCount(c)
        beep(c === 1 ? 1175 : 880)
        const skipped = await tick(1000)
        if (cancelled.current) return
        if (skipped) break
      }
      setCount(null)
      shutter()
      setFlash((f) => f + 1)
      const photo = await capturePhoto(videoRef.current!, mirror)
      const clipRes = await clip.stop()
      const id = uid()
      await addShot({
        id,
        personId: person.id,
        createdAt: Date.now(),
        photo: photo.blob,
        w: photo.w,
        h: photo.h,
        clip: clipRes?.blob,
        clipType: clipRes?.type,
        mirrored: mirror,
      })
      ids.push(id)
      if (cancelled.current) {
        void deleteShot(id)
        return
      }
      const url = URL.createObjectURL(photo.blob)
      setThumbs((t) => [...t, url])
      setReview(url)
      await sleep(1300)
      setReview(null)
      if (i < SHOT_COUNT - 1) {
        setIndex(i + 1)
        setMessage(`${tr('다음 컷 준비!', 'Get ready for the next one!')} (${i + 2}/${SHOT_COUNT})`)
        await sleep(900)
        setMessage('')
      }
    }
    setPhase('saving')
    setMessage(tr('다 찍었어요! 🎉', 'All done! 🎉'))
    await sleep(900)
    if (!cancelled.current) onDone(ids)
  }, [phase, mirror, person.id, onDone])

  // Remote/keyboard: starts the shoot, and during a countdown takes the photo right away.
  useTrigger(
    () => {
      if (phase === 'ready') void run(true)
      else skipCountdown.current?.()
    },
    phase === 'ready' || phase === 'running',
  )

  const thumbsRef = useRef<string[]>([])
  thumbsRef.current = thumbs
  useEffect(() => () => thumbsRef.current.forEach((u) => URL.revokeObjectURL(u)), [])

  const pad = (n: number) => String(n).padStart(2, '0')
  const shooting = phase === 'running' || phase === 'saving'

  return (
    <div className="camera booth">
      <header className="booth-sign">
        <span>PHOTO BOOTH</span>
      </header>
      <div className="booth-body">
        <aside className="booth-poster">
          {shooting ? (
            <div key={index} className="poster-pose">
              <div className="poster-kicker">
                POSE <b>{pad(index + 1)}</b> / {pad(SHOT_COUNT)}
              </div>
              <div className="poster-title">{poseTitle(index)}</div>
              <div className="poster-sub">{poseSub(index)}</div>
            </div>
          ) : (
            <div className="poster-intro">
              <div className="poster-kicker">PHOTO · BOOTH</div>
              <div className="poster-big">
                {SHOT_COUNT}
                <small>
                  {t('가지 포즈', 'poses')} <em>{t('(참고!)', '(just ideas!)')}</em>
                </small>
              </div>
              <ol className="poster-list">
                {POSES.map((_, i) => (
                  <li key={i}>
                    <span>{pad(i + 1)}</span>
                    {poseTitle(i)}
                  </li>
                ))}
              </ol>
              <div className="poster-note">{t('찍을 때마다 포즈를 알려드려요', 'A new pose for every shot')}</div>
            </div>
          )}
        </aside>
        <div className="camera-stage booth-window" ref={wrapRef}>
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className="camera-video"
          style={{ transform: mirror ? 'scaleX(-1)' : undefined }}
        />
        {guide && (
          <div className="camera-guide" style={guide}>
            <span className="camera-guide-label">{t('이 안에 들어오면 OK!', 'Stay inside this box!')}</span>
          </div>
        )}
        {count != null && (
          <div key={`c${count}`} className="countdown">
            {count}
          </div>
        )}
        {flash > 0 && <div key={`f${flash}`} className="flash" />}
        {review && (
          <div className="review">
            <img src={review} alt="" />
            <div className="review-label">{t('찰칵!', 'Snap!')}</div>
          </div>
        )}
        {message && <div className="camera-message">{message}</div>}

        {phase === 'error' && (
          <div className="camera-error">
            <p>{error}</p>
            <button className="btn" onClick={startDemo}>
              {t('데모 카메라로 해보기', 'Try the demo camera')}
            </button>
          </div>
        )}
        {phase === 'ready' && (
          <button className="shutter-btn" onClick={() => void run()}>
            <span className="shutter-title">START</span>
            <span className="shutter-sub">
              {t(
                `${SHOT_COUNT}장을 5초 간격으로 찍어요 · 리모컨 버튼도 OK`,
                `Takes ${SHOT_COUNT} photos, one every 5 seconds · the remote works too`,
              )}
            </span>
          </button>
        )}
        </div>
        <aside className="booth-side">
          <div className="booth-slot" aria-hidden />
        <div className="camera-dots">
          {Array.from({ length: SHOT_COUNT }, (_, i) =>
            thumbs[i] ? (
              <img key={i} src={thumbs[i]} alt="" />
            ) : (
              <span key={i} className={phase === 'running' && i === index ? 'now' : ''}>
                {i + 1}
              </span>
            ),
          )}
        </div>
        </aside>
      </div>

      <div className="camera-bar">
        <button
          className="btn ghost"
          onClick={() => {
            if (phase === 'running' || phase === 'saving') {
              // Stop mid-shoot: keep nothing, go home.
              cancelled.current = true
              takenIds.current.forEach((id) => void deleteShot(id))
              onAbort()
            } else onCancel()
          }}
        >
          ← {t('뒤로', 'Back')}
        </button>
        <div className="camera-info">
          <b>{person.name}</b> · {kindLabel(frame.kind)} {frame.label}
        </div>
      </div>
    </div>
  )
}
