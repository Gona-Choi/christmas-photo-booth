import { C, bow, dots, fitText, glowStar, holly, jingleBell, merryChristmas, ornament, snowflake, sparkle, star, tree } from './deco'
import { tr } from './i18n'

export type Rect = { x: number; y: number; w: number; h: number }
export type FrameKind = 'strip4' | 'strip3' | 'grid9'
export type Theme = 'house' | 'xmas' | 'plain' | 'candy'

export interface FrameDef {
  id: string
  kind: FrameKind
  theme: Theme
  label: string
  width: number
  height: number
  slots: Rect[]
  /** Can be shot directly with the camera (9-grid only from the archive). */
  shootable: boolean
  /** Pixel multiplier for the saved image. */
  exportScale: number
  radius: number
  /** Designed frame image (photo slots transparent), drawn over the photos. */
  art?: string
}

const ART: Partial<Record<string, string>> = {
  'strip3-xmas': '/frames/strip3-xmas.png?v=2',
  'strip4-xmas': '/frames/strip4-xmas.png',
  'strip3-house': '/frames/strip3-house.png',
  'strip4-house': '/frames/strip4-house.png',
  'strip3-plain': '/frames/strip3-plain.png',
  'strip4-plain': '/frames/strip4-plain.png',
  'strip3-candy': '/frames/strip3-candy.png',
  'strip4-candy': '/frames/strip4-candy.png',
  'grid9-house': '/frames/grid9-house.png',
  'grid9-green': '/frames/grid9-green.png',
  'grid9-verse-cream': '/frames/grid9-verse-cream.png',
  'grid9-verse-green': '/frames/grid9-verse-green.png',
}
const artImages = new Map<string, HTMLImageElement>()

/** Loads every designed frame image; call before rendering. */
export function loadFrameArt() {
  return Promise.all(
    Object.entries(ART).map(
      ([id, url]) =>
        new Promise<void>((res) => {
          const img = new Image()
          img.onload = () => {
            artImages.set(id, img)
            res()
          }
          img.onerror = () => res()
          img.src = url!
        }),
    ),
  )
}
const artFor = (f: FrameDef) => (f.art ? artImages.get(f.id) : undefined)

const KIND_LABEL: Record<FrameKind, [string, string]> = {
  strip4: ['4컷', '4 Photos'],
  strip3: ['3컷', '3 Photos'],
  grid9: ['9분할', '3×3 Grid'],
}
export const kindLabel = (k: FrameKind) => tr(...KIND_LABEL[k])

const THEME_LABEL: Record<Theme, string> = {
  house: 'House Church',
  xmas: 'Merry Christmas',
  plain: 'Happy Birthday Jesus',
  candy: 'Candy Stripe',
}

function stripSlots(n: number): Rect[] {
  const x = 40
  const w = 520
  if (n === 4) {
    const h = 372
    const top = 44
    const gap = 14
    return Array.from({ length: 4 }, (_, i) => ({ x, y: top + i * (h + gap), w, h }))
  }
  const h = 470
  const top = 48
  const gap = 16
  return Array.from({ length: 3 }, (_, i) => ({ x, y: top + i * (h + gap), w, h }))
}

/** Slots measured from a Canva strip (pixel rows at 1200x3600), in frame units (600x1800). */
function measuredSlots(rows: [number, number][]): Rect[] {
  return rows.map(([y0, y1]) => ({ x: 40.5, y: y0 / 2, w: 520.5, h: (y1 - y0 + 1) / 2 }))
}

function gridSlots(): Rect[] {
  const size = 444
  const gap = 24
  const left = 60
  const top = 330
  const out: Rect[] = []
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 3; c++) out.push({ x: left + c * (size + gap), y: top + r * (size + gap), w: size, h: size })
  return out
}

function strip(kind: 'strip4' | 'strip3', theme: Theme, slots?: Rect[]): FrameDef {
  return {
    id: `${kind}-${theme}`,
    kind,
    theme,
    label: THEME_LABEL[theme],
    width: 600,
    height: 1800,
    slots: slots ?? stripSlots(kind === 'strip4' ? 4 : 3),
    shootable: true,
    exportScale: 2,
    radius: 14,
    art: ART[`${kind}-${theme}`],
  }
}

export const FRAMES: FrameDef[] = [
  strip('strip4', 'xmas'),
  strip('strip4', 'house'),
  strip('strip4', 'plain'),
  strip('strip4', 'candy', measuredSlots([[90, 830], [863, 1603], [1636, 2301], [2334, 3074]])),
  strip('strip3', 'xmas'),
  strip('strip3', 'house'),
  strip('strip3', 'plain'),
  strip('strip3', 'candy', measuredSlots([[96, 1003], [1069, 2008], [2074, 3013]])),
  {
    id: 'grid9-house',
    kind: 'grid9',
    theme: 'house',
    label: 'House Church Cream',
    width: 1500,
    height: 1875,
    slots: gridSlots(),
    shootable: false,
    exportScale: 1.6,
    radius: 18,
    art: ART['grid9-house'],
  },
  {
    id: 'grid9-green',
    kind: 'grid9',
    theme: 'plain',
    label: 'House Church Green',
    width: 1500,
    height: 1875,
    slots: gridSlots(),
    shootable: false,
    exportScale: 1.6,
    radius: 18,
    art: ART['grid9-green'],
  },
  {
    id: 'grid9-verse-cream',
    kind: 'grid9',
    theme: 'house',
    label: 'John 3:16 Cream',
    width: 1500,
    height: 1875,
    slots: gridSlots(),
    shootable: false,
    exportScale: 1.6,
    radius: 18,
    art: ART['grid9-verse-cream'],
  },
  {
    id: 'grid9-verse-green',
    kind: 'grid9',
    theme: 'plain',
    label: 'John 3:16 Green',
    width: 1500,
    height: 1875,
    slots: gridSlots(),
    shootable: false,
    exportScale: 1.6,
    radius: 18,
    art: ART['grid9-verse-green'],
  },
]

export function getFrame(id: string): FrameDef {
  const f = FRAMES.find((f) => f.id === id)
  if (!f) throw new Error(`unknown frame ${id}`)
  return f
}

const fredoka = (w: number) => (px: number) => `${w} ${px}px Fredoka, "Jua", sans-serif`
const caveat = (px: number) => `700 ${px}px Caveat, cursive`

function bgColor(f: FrameDef) {
  return f.theme === 'xmas' ? C.red : f.theme === 'plain' ? C.green : C.cream
}

/** Everything that sits behind the photos. */
export function drawBackground(ctx: CanvasRenderingContext2D, f: FrameDef) {
  const W = f.width
  const H = f.height
  ctx.fillStyle = bgColor(f)
  ctx.fillRect(0, 0, W, H)
  if (artFor(f)) return

  if (f.kind === 'grid9') {
    drawGridBackground(ctx, f)
    return
  }

  const last = f.slots[f.slots.length - 1]
  const footTop = last.y + last.h
  const footH = H - footTop
  const mid = footTop + footH / 2

  if (f.theme === 'house') {
    dots(ctx, 0, 0, W, H, 70, [C.red, C.green, C.gold], 0.16, 7, 2, 5)
    fitText(ctx, 'House Church', W / 2, mid - 18, W - 250, 72, fredoka(600), C.green)
    fitText(ctx, 'Christmas 2026', W / 2, mid + 44, W - 220, 42, caveat, C.red)
    holly(ctx, 58, mid - 4, 50, 0.2)
    holly(ctx, W - 58, mid - 4, 50, -0.2)
    star(ctx, 170, mid + 46, 9, C.gold)
    star(ctx, W - 170, mid + 46, 9, C.gold)
  } else if (f.theme === 'xmas') {
    merryChristmas(ctx, W / 2, mid + 4, Math.min(1, (footH - 20) / 270))
  } else {
    dots(ctx, 0, 0, W, H, 110, [C.cream], 0.2, 23, 2, 6)
    const th = Math.min(footH * 0.72, 170)
    const base = mid + th / 2
    const light: [string, string] = [C.cream, C.sage]
    tree(ctx, W / 2, base, th, light)
    tree(ctx, W / 2 - 125, base, th * 0.66, light)
    tree(ctx, W / 2 + 125, base, th * 0.66, light)
    snowflake(ctx, 62, mid - 20, 22, C.cream)
    snowflake(ctx, W - 62, mid - 20, 22, C.cream)
    sparkle(ctx, 205, mid - th * 0.45, 10, C.gold)
    sparkle(ctx, W - 205, mid - th * 0.4, 10, C.gold)
  }
}

function drawGridBackground(ctx: CanvasRenderingContext2D, f: FrameDef) {
  const W = f.width
  dots(ctx, 0, 0, W, f.height, 160, [C.red, C.green, C.gold], 0.14, 5, 3, 8)
  // garland of ornaments across the top
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(-20, 20)
  ctx.quadraticCurveTo(W / 2, 110, W + 20, 20)
  ctx.strokeStyle = C.green
  ctx.lineWidth = 5
  ctx.stroke()
  ctx.restore()
  const cols = [C.red, C.gold, C.green, C.red, C.gold, C.green, C.red]
  cols.forEach((col, i) => {
    const t = (i + 1) / (cols.length + 1)
    const x = t * W
    const y = (1 - t) * (1 - t) * 20 + 2 * (1 - t) * t * 110 + t * t * 20
    ornament(ctx, x, y + 34, 18, col, 14)
  })
  fitText(ctx, 'Merry Christmas', W / 2, 150, W - 500, 70, caveat, C.red)
  fitText(ctx, 'House Church', W / 2, 245, W - 420, 108, fredoka(600), C.green)
  tree(ctx, 150, 300, 200)
  tree(ctx, W - 150, 300, 200)
  holly(ctx, 330, 150, 52, 0.15)
  holly(ctx, W - 330, 150, 52, -0.15)

  const last = f.slots[f.slots.length - 1]
  const footMid = (last.y + last.h + f.height) / 2
  fitText(ctx, 'Happy Birthday Jesus · Christmas 2026', W / 2, footMid, W - 300, 40, fredoka(500), C.green)
  star(ctx, 170, footMid, 12, C.gold)
  star(ctx, W - 170, footMid, 12, C.gold)
}

/** Tiny "ㄱㄴ" maker's mark in the bottom right corner. Drawn as lines, so it needs no Korean font. */
function drawSignature(ctx: CanvasRenderingContext2D, f: FrameDef) {
  const u = f.kind === 'grid9' ? 10 : 12 // size of one letter
  const margin = f.kind === 'grid9' ? 28 : 20
  const gap = u * 0.5
  const x = f.width - margin - u * 2 - gap
  const y = f.height - margin - u
  const x2 = x + u + gap
  const light = f.theme === 'house' || f.theme === 'candy'
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(x + u, y)
  ctx.lineTo(x + u, y + u)
  ctx.moveTo(x2, y)
  ctx.lineTo(x2, y + u)
  ctx.lineTo(x2 + u, y + u)
  // even, square-ended strokes, like a Korean gothic (sans-serif) typeface
  ctx.lineCap = 'square'
  ctx.lineJoin = 'miter'
  if (f.theme === 'candy') {
    // cream outline so it stays readable on the stripes
    ctx.strokeStyle = C.cream
    ctx.lineWidth = u * 0.62
    ctx.stroke()
  }
  ctx.strokeStyle = f.kind === 'grid9' && f.theme === 'house' ? C.red : light ? C.green : C.cream
  ctx.lineWidth = u * 0.2
  ctx.stroke()
  ctx.restore()
}

/** Everything that sits on top of the photos (borders, corner decorations, name tags). */
export function drawOverlay(ctx: CanvasRenderingContext2D, f: FrameDef, names?: (string | null)[]) {
  const art = artFor(f)
  if (art) ctx.drawImage(art, 0, 0, f.width, f.height)
  drawSignature(ctx, f)
  const border = f.theme === 'house' ? C.creamDeep : 'rgba(251,244,232,0.9)'
  ctx.save()
  for (const s of art || (f.theme === 'xmas' && f.kind !== 'grid9') ? [] : f.slots) {
    ctx.beginPath()
    ctx.roundRect(s.x, s.y, s.w, s.h, f.radius)
    ctx.strokeStyle = border
    ctx.lineWidth = f.kind === 'grid9' ? 6 : 4
    ctx.stroke()
  }
  ctx.restore()

  if (names) {
    names.forEach((name, i) => {
      if (!name) return
      const s = f.slots[i]
      const px = f.kind === 'grid9' ? 30 : 26
      ctx.font = fredoka(600)(px)
      const tw = Math.min(ctx.measureText(name).width, s.w - 60)
      const pw = tw + px * 1.3
      const ph = px * 1.55
      const cx = s.x + s.w / 2
      const cy = s.y + s.h - ph / 2 - 14
      ctx.beginPath()
      ctx.roundRect(cx - pw / 2, cy - ph / 2, pw, ph, ph / 2)
      ctx.fillStyle = 'rgba(251,244,232,0.92)'
      ctx.fill()
      fitText(ctx, name, cx, cy + 1, s.w - 60, px, fredoka(600), C.green)
    })
  }

  // small corner decorations overlapping the photos
  if (art) return
  const first = f.slots[0]
  const last = f.slots[f.slots.length - 1]
  if (f.kind === 'grid9') {
    holly(ctx, first.x + 8, first.y + 8, 40, -0.6)
    bow(ctx, last.x + last.w - 10, last.y + last.h - 6, 52, C.red)
    star(ctx, f.slots[2].x + f.slots[2].w - 8, f.slots[2].y + 6, 18, C.gold, 0.3)
    return
  }
  if (f.theme === 'house') {
    holly(ctx, first.x + 6, first.y + 6, 36, -0.6)
    star(ctx, last.x + last.w - 10, last.y + 10, 14, C.gold, 0.3)
  } else if (f.theme === 'xmas') {
    const gapY = (i: number) => (f.slots[i].y + f.slots[i].h + f.slots[i + 1].y) / 2
    glowStar(ctx, first.x + 16, first.y + 14, 44, -0.18)
    tree(ctx, f.width - 52, gapY(0) + 48, 132, ['#2C6A3E', '#3F8452'])
    jingleBell(ctx, first.x + 22, gapY(f.slots.length - 2) + 6, 30)
  } else {
    star(ctx, first.x + first.w - 12, first.y + 12, 16, C.gold, 0.2)
    holly(ctx, last.x + 6, last.y + last.h - 6, 34, 0.9)
  }
}
