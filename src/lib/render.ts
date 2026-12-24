import { applyEffect, type EffectId } from './effects'
import { drawBackground, drawOverlay, type FrameDef, type Rect } from './frames'
import { C } from './deco'

/** How a photo sits inside its slot. zoom ≥ 1; ox/oy in -1…1 (0 = centered). */
export interface Placement {
  shotId: string
  zoom: number
  ox: number
  oy: number
}

export interface PhotoSource {
  src: CanvasImageSource
  w: number
  h: number
  /** Draw flipped left-right (camera clips are stored unmirrored). */
  mirror?: boolean
}

// The frame background (text, dots, trees…) only depends on frame + scale, so cache it.
const bgCache = new Map<string, HTMLCanvasElement>()
function paintBackground(ctx: CanvasRenderingContext2D, f: FrameDef, S: number) {
  const key = `${f.id}@${S}`
  let c = bgCache.get(key)
  if (!c) {
    if (bgCache.size > 12) bgCache.clear()
    c = document.createElement('canvas')
    c.width = Math.round(f.width * S)
    c.height = Math.round(f.height * S)
    const g = c.getContext('2d')!
    g.setTransform(S, 0, 0, S, 0, 0)
    drawBackground(g, f)
    bgCache.set(key, c)
  }
  ctx.drawImage(c, 0, 0, f.width, f.height)
}

export interface RenderOptions {
  scale: number
  effect: EffectId
  brightness: number
  /** How strong the effect is, 0 to 1 (default 1). */
  strength?: number
  names?: (string | null)[]
  /** Editor-only highlights. */
  selected?: number | null
  dropTarget?: number | null
  emptyHints?: boolean
}

export function photoRect(slot: Rect, w: number, h: number, p: Pick<Placement, 'zoom' | 'ox' | 'oy'>) {
  const s = Math.max(slot.w / w, slot.h / h) * p.zoom
  const dw = w * s
  const dh = h * s
  return {
    dx: slot.x + (slot.w - dw) / 2 + (p.ox * (dw - slot.w)) / 2,
    dy: slot.y + (slot.h - dh) / 2 + (p.oy * (dh - slot.h)) / 2,
    dw,
    dh,
  }
}

export function renderFrame(
  ctx: CanvasRenderingContext2D,
  f: FrameDef,
  photos: (PhotoSource | null)[],
  placements: (Placement | null)[],
  o: RenderOptions,
) {
  const S = o.scale
  ctx.setTransform(S, 0, 0, S, 0, 0)
  ctx.imageSmoothingQuality = 'high'
  paintBackground(ctx, f, S)

  f.slots.forEach((slot, i) => {
    const ph = photos[i]
    const pl = placements[i]
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(slot.x, slot.y, slot.w, slot.h, f.radius)
    ctx.clip()
    if (ph && pl) {
      const r = photoRect(slot, ph.w, ph.h, pl)
      if (ph.mirror) {
        ctx.translate(r.dx * 2 + r.dw, 0)
        ctx.scale(-1, 1)
      }
      ctx.drawImage(ph.src, r.dx, r.dy, r.dw, r.dh)
    } else {
      // empty slot: cream on red/green frames; a darker beige on the cream House Church frame so it shows
      ctx.fillStyle = f.theme === 'house' ? '#E3D6BE' : 'rgba(251,244,232,0.9)'
      ctx.fillRect(slot.x, slot.y, slot.w, slot.h)
      if (o.emptyHints) {
        ctx.fillStyle = 'rgba(47,93,80,0.35)'
        ctx.font = `600 ${Math.min(slot.w, slot.h) * 0.28}px Fredoka, sans-serif`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(String(i + 1), slot.x + slot.w / 2, slot.y + slot.h / 2)
      }
    }
    ctx.restore()
  })

  // pixel effect, slot by slot, before decorations go on top
  if (o.effect !== 'none' || o.brightness !== 0) {
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    f.slots.forEach((slot, i) => {
      if (!photos[i]) return
      const x = Math.floor(slot.x * S)
      const y = Math.floor(slot.y * S)
      const w = Math.ceil(slot.w * S)
      const h = Math.ceil(slot.h * S)
      const data = ctx.getImageData(x, y, w, h)
      applyEffect(data, o.effect, o.brightness, o.strength)
      // putImageData ignores clipping, so restore the rounded corners afterwards via overlay border
      ctx.putImageData(data, x, y)
    })
    ctx.setTransform(S, 0, 0, S, 0, 0)
    // repaint the background outside the rounded corners that putImageData overwrote
    f.slots.forEach((slot, i) => {
      if (!photos[i]) return
      ctx.save()
      ctx.beginPath()
      ctx.rect(slot.x - 1, slot.y - 1, slot.w + 2, slot.h + 2)
      ctx.roundRect(slot.x, slot.y, slot.w, slot.h, f.radius)
      ctx.clip('evenodd')
      paintBackground(ctx, f, S)
      ctx.restore()
    })
  }

  drawOverlay(ctx, f, o.names)

  const ring = (i: number, color: string, dash: number[]) => {
    const s = f.slots[i]
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(s.x - 5, s.y - 5, s.w + 10, s.h + 10, f.radius + 4)
    ctx.setLineDash(dash)
    ctx.strokeStyle = color
    ctx.lineWidth = 10
    ctx.stroke()
    ctx.restore()
  }
  if (o.dropTarget != null) ring(o.dropTarget, C.gold, [24, 14])
  if (o.selected != null) ring(o.selected, C.gold, [])
}

export function canvasToBlob(canvas: HTMLCanvasElement, type = 'image/jpeg', quality = 0.92) {
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), type, quality),
  )
}

export async function exportFrame(
  f: FrameDef,
  photos: (PhotoSource | null)[],
  placements: (Placement | null)[],
  o: Omit<RenderOptions, 'scale' | 'selected' | 'dropTarget' | 'emptyHints'>,
) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(f.width * f.exportScale)
  canvas.height = Math.round(f.height * f.exportScale)
  const ctx = canvas.getContext('2d')!
  renderFrame(ctx, f, photos, placements, { ...o, scale: f.exportScale })
  const blob = await canvasToBlob(canvas)
  canvas.width = canvas.height = 0
  return blob
}
