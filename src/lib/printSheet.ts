import type { Creation } from './db'
import { drawSignature, getFrame, type FrameDef } from './frames'
import { shareFiles, stamp } from './util'

/** Only 2x6 strips fit two to a 4x6 print; the 3x3 grid has a different shape. */
export const canPrintSheet = (c: Creation) => getFrame(c.frameId).kind !== 'grid9'

/** Makes the 4x6 print file and opens the share sheet. */
export async function sharePrintSheet(c: Creation) {
  const sheet = await makePrintSheet(c.image, getFrame(c.frameId))
  await shareFiles([new File([sheet], `christmas-print-4x6-${stamp(c.createdAt)}.jpg`, { type: 'image/jpeg' })])
}

// Print shops trim every edge. Measured on real prints: up to 4 mm at the bottom, 1.6 mm at the sides.
// The words under the photos are moved up by this many mm of the 6 inch strip and shrunk to match,
// which also brings them in from the sides. The photos keep their full size.
// The candy words already sit higher, so they need less.
const wordsUp = (frame: FrameDef) => (frame.theme === 'candy' ? 3 : frame.kind === 'strip4' ? 5 : 4) / 152.4

// A 4x6 inch print file: two copies of a 2x6 strip side by side, like a real photo booth.
// Print it as 4x6 (10x15cm) and cut down the middle to get two strips.
async function makePrintSheet(strip: Blob, frame: FrameDef): Promise<Blob> {
  const candy = frame.theme === 'candy'
  const words = candy ? await loadImage('/frames/candy-words.png').catch(() => null) : null
  const img = await createImageBitmap(strip)
  const w = img.width
  const h = img.height
  const canvas = document.createElement('canvas')
  canvas.width = w * 2
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(img, 0, 0)

  if (words || !candy) drawFooter(ctx, img, frame, words) // offline: print the strip as it is
  img.close()

  // Second copy.
  ctx.drawImage(canvas, 0, 0, w, h, w, 0, w, h)

  // Small cut marks at the top and bottom of the middle line, long enough to survive the trim.
  const tick = Math.round(h * 0.024)
  ctx.fillStyle = 'rgba(120, 120, 120, 0.7)'
  ctx.fillRect(w - 1, 0, 2, tick)
  ctx.fillRect(w - 1, h - tick, 2, tick)

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/jpeg', 0.95),
  )
}

/** Redraws the part under the last photo with smaller words. */
function drawFooter(ctx: CanvasRenderingContext2D, img: ImageBitmap, frame: FrameDef, words: HTMLImageElement | null) {
  const w = img.width
  const h = img.height
  const unit = w / frame.width
  const last = frame.slots[frame.slots.length - 1]
  const top = Math.ceil((last.y + last.h) * unit) + 2
  const footer = h - top
  const scale = (footer - h * wordsUp(frame)) / footer
  ctx.fillStyle = words ? stripePattern(ctx, img) : edgeColor(img)
  ctx.fillRect(0, top, w, footer)
  ctx.save()
  ctx.translate((w * (1 - scale)) / 2, top)
  ctx.scale(scale, scale)
  ctx.translate(0, -top)
  if (words) {
    // The words are a separate layer, so the stripes behind them stay unbroken.
    const k = w / words.width
    ctx.drawImage(words, 0, WORDS_Y * k, w, words.height * k)
    ctx.scale(unit, unit)
    drawSignature(ctx, frame)
  } else {
    ctx.drawImage(img, 0, top, w, footer, 0, top, w, footer)
  }
  ctx.restore()
}

/** Where candy-words.png sits on the 1200x3600 candy frames. */
const WORDS_Y = 3140

function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`cannot load ${url}`))
    img.src = url
  })
}

/** The plain frame colour, read near the bottom left corner. */
function edgeColor(img: ImageBitmap) {
  const c = document.createElement('canvas')
  c.width = c.height = 1
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(img, 4, img.height - 12, 8, 8, 0, 0, 1, 1)
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data
  return `rgb(${r}, ${g}, ${b})`
}

/** Repeats the 45 degree candy stripes, built from one row of the frame's top border. */
function stripePattern(ctx: CanvasRenderingContext2D, img: ImageBitmap) {
  const row = Math.round(img.width / 60)
  const period = img.width * 0.13522 // the stripes repeat every 162.27px of 1200
  const size = Math.round(period)
  const c = document.createElement('canvas')
  c.width = c.height = size
  const g = c.getContext('2d')!
  for (let y = 0; y < size; y++) {
    const shift = (y - row + size) % size
    g.drawImage(img, shift, row, size, 1, 0, y, size, 1)
  }
  const pattern = ctx.createPattern(c, 'repeat')!
  pattern.setTransform(new DOMMatrix().scale(period / size))
  return pattern
}
