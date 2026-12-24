import { getShots, listPeople, type Creation } from './db'
import { mixOf } from './effects'
import { getFrame } from './frames'
import { renderFrame, type PhotoSource } from './render'
import { sleep } from './util'

const FREEZE_MS = 1300
const MAX_CLIP_MS = 7000

function pickMime() {
  if (typeof MediaRecorder === 'undefined') return null
  for (const m of ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']) {
    if (MediaRecorder.isTypeSupported(m)) return m
  }
  return null
}

export function canMakeVideo() {
  return pickMime() !== null && typeof HTMLCanvasElement.prototype.captureStream === 'function'
}

function loadClip(blob: Blob): Promise<HTMLVideoElement | null> {
  return new Promise((resolve) => {
    const v = document.createElement('video')
    v.muted = true
    v.playsInline = true
    v.preload = 'auto'
    v.src = URL.createObjectURL(blob)
    const t = setTimeout(() => resolve(null), 6000)
    v.onloadeddata = () => {
      clearTimeout(t)
      resolve(v)
    }
    v.onerror = () => {
      clearTimeout(t)
      resolve(null)
    }
    v.load()
  })
}

/**
 * Builds a silent video of the creation: every slot plays its 5-second countdown clip
 * at the same time, then holds on the final photos for a moment.
 */
export async function makeCreationVideo(
  c: Creation,
  onProgress: (p: number) => void,
  signal: { cancelled: boolean },
): Promise<{ blob: Blob; type: string } | null> {
  const mime = pickMime()
  if (!mime) return null
  const frame = getFrame(c.frameId)
  const shots = await getShots(c.placements.map((p) => p.shotId))
  const byId = new Map(shots.map((s) => [s.id, s]))
  const placed = c.placements.map((p) => byId.get(p.shotId))
  if (!placed.some((s) => s?.clip)) return null

  let names: (string | null)[] | undefined
  if (c.showNames) {
    const people = new Map((await listPeople()).map((p) => [p.id, p.name]))
    names = placed.map((s) => (s ? (people.get(s.personId) ?? null) : null))
  }

  const stills = await Promise.all(
    placed.map(async (s) => {
      if (!s) return null
      const bmp = await createImageBitmap(s.photo)
      return { src: bmp, w: bmp.width, h: bmp.height } as PhotoSource
    }),
  )
  const videos = await Promise.all(placed.map((s) => (s?.clip ? loadClip(s.clip) : Promise.resolve(null))))

  const cleanup = () => {
    videos.forEach((v) => {
      if (!v) return
      v.pause()
      URL.revokeObjectURL(v.src)
      v.removeAttribute('src')
      v.load()
    })
    stills.forEach((s) => (s?.src as ImageBitmap | undefined)?.close?.())
  }

  // even dimensions keep H.264 encoders happy
  const scale = frame.kind === 'grid9' ? 0.64 : 1
  const W = Math.round((frame.width * scale) / 2) * 2
  const H = Math.round((frame.height * scale) / 2) * 2
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  canvas.style.cssText = 'position:fixed;left:-99999px;top:0;pointer-events:none'
  document.body.appendChild(canvas)
  const ctx = canvas.getContext('2d')!

  const sources = (live: boolean) =>
    placed.map((s, i) => {
      const v = videos[i]
      if (live && v && v.videoWidth && !v.ended)
        return { src: v, w: v.videoWidth, h: v.videoHeight, mirror: s?.mirrored ?? true } as PhotoSource
      return stills[i]
    })
  const draw = (live: boolean) =>
    renderFrame(ctx, frame, sources(live), c.placements, {
      scale: W / frame.width,
      effects: mixOf(c),
      brightness: c.brightness,
      names,
    })

  draw(true)
  const stream = canvas.captureStream(30)
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6_000_000 })
  const chunks: Blob[] = []
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)
  const stopped = new Promise<void>((r) => (rec.onstop = () => r()))

  try {
    rec.start(250)
    await Promise.all(videos.map((v) => v?.play().catch(() => undefined)))
    const clipMs = Math.min(
      MAX_CLIP_MS,
      Math.max(1000, ...videos.map((v) => (v && Number.isFinite(v.duration) ? v.duration * 1000 : 5000))),
    )
    const total = clipMs + FREEZE_MS
    const t0 = performance.now()
    await new Promise<void>((resolve) => {
      const tick = () => {
        if (signal.cancelled) return resolve()
        const el = performance.now() - t0
        const playing = el < clipMs && videos.some((v) => v && !v.ended)
        draw(playing)
        onProgress(Math.min(1, el / total))
        if (el >= total) return resolve()
        requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
    await sleep(120)
    rec.stop()
    await stopped
  } finally {
    stream.getTracks().forEach((t) => t.stop())
    canvas.remove()
    cleanup()
  }
  if (signal.cancelled || !chunks.length) return null
  const type = rec.mimeType || mime
  return { blob: new Blob(chunks, { type }), type }
}

export const videoExt = (type?: string) => (type?.includes('mp4') ? 'mp4' : 'webm')
