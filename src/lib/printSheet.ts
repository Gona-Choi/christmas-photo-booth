import type { Creation } from './db'
import { getFrame } from './frames'
import { shareFiles, stamp } from './util'

/** Only 2x6 strips fit two to a 4x6 print; the 3x3 grid has a different shape. */
export const canPrintSheet = (c: Creation) => getFrame(c.frameId).kind !== 'grid9'

/** Makes the 4x6 print file and opens the share sheet. */
export async function sharePrintSheet(c: Creation) {
  const sheet = await makePrintSheet(c.image, getFrame(c.frameId).theme === 'candy')
  await shareFiles([new File([sheet], `christmas-print-4x6-${stamp(c.createdAt)}.jpg`, { type: 'image/jpeg' })])
}

// Print shops trim a little off every edge, so each strip is shrunk slightly to keep the words safe.
// Part of the strip size left on each side: about 1.3 mm left and right, 3.8 mm top and bottom.
const SAFE = 0.025

// A 4x6 inch print file: two copies of a 2x6 strip side by side, like a real photo booth.
// Print it as 4x6 (10x15cm) and cut down the middle to get two strips.
async function makePrintSheet(strip: Blob, striped: boolean): Promise<Blob> {
  const img = await createImageBitmap(strip)
  const w = img.width
  const h = img.height
  const canvas = document.createElement('canvas')
  canvas.width = w * 2
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  const scale = 1 - SAFE * 2
  const mx = w * SAFE
  const my = h * SAFE
  const fill = striped ? stripePattern(ctx, img) : edgeColor(img)

  for (const x of [0, w]) {
    ctx.save()
    ctx.beginPath()
    ctx.rect(x, 0, w, h)
    ctx.clip()
    // The frame colour or stripes run on past the strip to the edge of the paper.
    ctx.translate(x + mx, my)
    ctx.scale(scale, scale)
    ctx.fillStyle = fill
    ctx.fillRect(-w, -h, w * 3, h * 3)
    ctx.drawImage(img, 0, 0)
    // Stretch a row near the top upwards, so ornament strings still hang from the edge.
    const top = Math.round(w / 150)
    if (!striped) ctx.drawImage(img, 0, top, w, 1, 0, -h * SAFE * 2, w, h * SAFE * 2 + top)
    ctx.restore()
  }
  img.close()

  // Small cut marks at the top and bottom of the middle line, long enough to survive the trim.
  const tick = Math.round(h * 0.03)
  ctx.fillStyle = 'rgba(120, 120, 120, 0.7)'
  ctx.fillRect(w - 1, 0, 2, tick)
  ctx.fillRect(w - 1, h - tick, 2, tick)

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/jpeg', 0.95),
  )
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
