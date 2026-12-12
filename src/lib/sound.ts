// Countdown beeps and shutter sound made with WebAudio (no audio files).
let ac: AudioContext | null = null

/** Call from a tap/click so iOS lets us play sound later. */
export function unlockAudio() {
  try {
    ac ??= new AudioContext()
    if (ac.state === 'suspended') void ac.resume()
    loadShutterFile(ac)
  } catch {
    /* no audio */
  }
}

export function beep(freq = 880, dur = 0.12, vol = 0.25) {
  if (!ac) return
  const t = ac.currentTime
  const o = ac.createOscillator()
  const g = ac.createGain()
  o.type = 'sine'
  o.frequency.value = freq
  g.gain.setValueAtTime(0, t)
  g.gain.linearRampToValueAtTime(vol, t + 0.01)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(ac.destination)
  o.start(t)
  o.stop(t + dur + 0.02)
}

// The real recorded shutter (public/sounds/shutter.mp3), decoded once.
let fileBuf: AudioBuffer | null = null
let fileLoading = false
function loadShutterFile(ctx: AudioContext) {
  if (fileBuf || fileLoading) return
  fileLoading = true
  fetch('/sounds/shutter.mp3')
    .then((r) => r.arrayBuffer())
    .then((b) => ctx.decodeAudioData(b))
    .then((buf) => (fileBuf = buf))
    .catch(() => (fileLoading = false))
}

// Fallback if the file has not loaded: a DSLR-style shutter, built sample by sample: mirror up "chk" then curtain/mirror down "chak".
let shutterBuf: AudioBuffer | null = null

function makeShutter(ctx: AudioContext) {
  const sr = ctx.sampleRate
  const len = Math.floor(sr * 0.32)
  const buf = ctx.createBuffer(1, len, sr)
  const d = buf.getChannelData(0)
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1
  // one mechanical hit: sharp tick + metallic ring + body thump + short gritty noise
  const hit = (at: number, vol: number, body: number) => {
    const s0 = Math.floor(at * sr)
    let lp = 0
    for (let i = 0; i < sr * 0.12 && s0 + i < len; i++) {
      const t = i / sr
      const tick = (i < sr * 0.0015 ? 1 - i / (sr * 0.0015) : 0) * (i % 2 ? -1 : 1)
      const ring =
        Math.sin(2 * Math.PI * 3150 * t) * Math.exp(-t * 90) * 0.35 +
        Math.sin(2 * Math.PI * 4720 * t) * Math.exp(-t * 120) * 0.25 +
        Math.sin(2 * Math.PI * 6900 * t) * Math.exp(-t * 160) * 0.15
      const thump = Math.sin(2 * Math.PI * body * t) * Math.exp(-t * 45) * 0.7
      const n = rnd()
      lp += (n - lp) * 0.35
      const grit = (n - lp) * Math.exp(-t * 70) * 0.6 + lp * Math.exp(-t * 30) * 0.5
      d[s0 + i] += vol * (tick * 0.8 + ring + thump + grit)
    }
  }
  hit(0, 0.55, 180) // mirror up
  hit(0.012, 0.25, 260) // first curtain
  hit(0.105, 0.75, 140) // second curtain + mirror down (the main "chak")
  hit(0.118, 0.3, 220)
  // soft clip so it stays punchy without distorting
  for (let i = 0; i < len; i++) d[i] = Math.tanh(d[i] * 1.4) * 0.9
  return buf
}

export function shutter() {
  if (!ac) return
  if (fileBuf) {
    const src = ac.createBufferSource()
    src.buffer = fileBuf
    const g = ac.createGain()
    g.gain.value = 1.6
    src.connect(g).connect(ac.destination)
    src.start()
    return
  }
  shutterBuf ??= makeShutter(ac)
  const src = ac.createBufferSource()
  src.buffer = shutterBuf
  const hp = ac.createBiquadFilter()
  hp.type = 'highpass'
  hp.frequency.value = 90
  src.connect(hp).connect(ac.destination)
  src.start()
}

/** Soft motor hum while the print slides out of the slot. */
export function printerWhir(seconds = 3) {
  if (!ac) return
  const sr = ac.sampleRate
  const buf = ac.createBuffer(1, Math.floor(sr * seconds), sr)
  const d = buf.getChannelData(0)
  let seed = 3
  for (let i = 0; i < d.length; i++) {
    seed = (seed * 16807) % 2147483647
    const t = i / sr
    const noise = (seed / 2147483647) * 2 - 1
    // motor buzz + paper rustle, with small stutters like a feed roller
    const buzz = Math.sin(2 * Math.PI * 118 * t) * 0.5 + Math.sin(2 * Math.PI * 236 * t) * 0.25
    const stutter = 0.75 + 0.25 * Math.sign(Math.sin(2 * Math.PI * 3.1 * t))
    const env = Math.min(1, t / 0.15) * Math.min(1, (seconds - t) / 0.3)
    d[i] = (buzz * 0.6 + noise * 0.4) * stutter * env
  }
  const src = ac.createBufferSource()
  src.buffer = buf
  const bp = ac.createBiquadFilter()
  bp.type = 'bandpass'
  bp.frequency.value = 420
  bp.Q.value = 0.8
  const g = ac.createGain()
  g.gain.value = 0.12
  src.connect(bp).connect(g).connect(ac.destination)
  src.start()
}
