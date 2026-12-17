// A 6x4 inch print file: two copies of a 2x6 strip side by side, like a real photo booth.
// Print it as 6x4 (10x15cm) and cut down the middle to get two strips.
export async function makePrintSheet(strip: Blob): Promise<Blob> {
  const img = await createImageBitmap(strip)
  const w = img.width
  const h = img.height
  const canvas = document.createElement('canvas')
  canvas.width = w * 2
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, 0, 0, w, h)
  ctx.drawImage(img, w, 0, w, h)
  img.close()

  // Small cut marks at the top and bottom of the middle line.
  const tick = Math.round(h * 0.012)
  ctx.fillStyle = 'rgba(120, 120, 120, 0.7)'
  ctx.fillRect(w - 1, 0, 2, tick)
  ctx.fillRect(w - 1, h - tick, 2, tick)

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/jpeg', 0.95),
  )
}
