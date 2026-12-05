import { canvasToBlob } from './render'

export async function openCamera(): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({
    audio: false, // never record sound
    video: {
      facingMode: 'user',
      width: { ideal: 1920 },
      height: { ideal: 1080 },
    },
  })
}

/** A fake moving camera for testing on a computer without a webcam. */
export function demoCamera(): { stream: MediaStream; stop: () => void } {
  const c = document.createElement('canvas')
  c.width = 1280
  c.height = 720
  const ctx = c.getContext('2d')!
  let raf = 0
  const draw = (t: number) => {
    const g = ctx.createLinearGradient(0, 0, 1280, 720)
    const h = (t / 40) % 360
    g.addColorStop(0, `hsl(${h},55%,55%)`)
    g.addColorStop(1, `hsl(${(h + 80) % 360},55%,40%)`)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 1280, 720)
    for (let i = 0; i < 3; i++) {
      const x = 640 + (i - 1) * 300 + Math.sin(t / 600 + i) * 40
      ctx.fillStyle = '#FBF4E8'
      ctx.beginPath()
      ctx.arc(x, 330, 90, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#2F5D50'
      ctx.beginPath()
      ctx.arc(x - 30, 310, 10, 0, Math.PI * 2)
      ctx.arc(x + 30, 310, 10, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(x, 345, 35, 0.1 * Math.PI, 0.9 * Math.PI)
      ctx.strokeStyle = '#B23A48'
      ctx.lineWidth = 8
      ctx.stroke()
    }
    ctx.fillStyle = 'white'
    ctx.font = '600 40px sans-serif'
    ctx.textAlign = 'left'
    ctx.fillText('DEMO CAMERA ' + new Date().toLocaleTimeString(), 30, 60)
    ctx.fillText('L ←', 30, 690)
    raf = requestAnimationFrame(draw)
  }
  raf = requestAnimationFrame(draw)
  const stream = c.captureStream(30)
  return {
    stream,
    stop: () => {
      cancelAnimationFrame(raf)
      stream.getTracks().forEach((t) => t.stop())
    },
  }
}

export async function capturePhoto(video: HTMLVideoElement, mirror: boolean) {
  const w = video.videoWidth
  const h = video.videoHeight
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  if (mirror) {
    ctx.translate(w, 0)
    ctx.scale(-1, 1)
  }
  ctx.drawImage(video, 0, 0, w, h)
  const blob = await canvasToBlob(c, 'image/jpeg', 0.92)
  c.width = c.height = 0
  return { blob, w, h }
}

function pickMime() {
  if (typeof MediaRecorder === 'undefined') return null
  for (const m of ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']) {
    if (MediaRecorder.isTypeSupported(m)) return m
  }
  return ''
}

/** Records the stream until stop() is called. Video only. Resolves null if unsupported. */
export function startClip(stream: MediaStream) {
  const mime = pickMime()
  if (mime === null) return { stop: async () => null as null | { blob: Blob; type: string } }
  let rec: MediaRecorder
  try {
    rec = new MediaRecorder(new MediaStream(stream.getVideoTracks()), {
      ...(mime ? { mimeType: mime } : {}),
      videoBitsPerSecond: 2_500_000,
    })
  } catch {
    return { stop: async () => null }
  }
  const chunks: Blob[] = []
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)
  rec.start()
  return {
    stop: () =>
      new Promise<{ blob: Blob; type: string } | null>((resolve) => {
        if (rec.state === 'inactive') return resolve(null)
        rec.onstop = () => {
          const type = rec.mimeType || mime || 'video/webm'
          resolve(chunks.length ? { blob: new Blob(chunks, { type }), type } : null)
        }
        rec.stop()
      }),
  }
}
