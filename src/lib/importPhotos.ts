import { addShot, uid, type Shot } from './db'

const MAX_SIDE = 2400

/** Saves photos picked from the device (photo library / files) as shots of one person. */
export async function importPhotos(files: FileList | File[], personId: string): Promise<Shot[]> {
  const out: Shot[] = []
  for (const file of Array.from(files)) {
    if (!file.type.startsWith('image/')) continue
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
      const s = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height))
      const w = Math.round(bmp.width * s)
      const h = Math.round(bmp.height * s)
      const c = document.createElement('canvas')
      c.width = w
      c.height = h
      c.getContext('2d')!.drawImage(bmp, 0, 0, w, h)
      bmp.close()
      const photo = await new Promise<Blob>((res, rej) =>
        c.toBlob((b) => (b ? res(b) : rej(new Error('encode failed'))), 'image/jpeg', 0.9),
      )
      const shot: Shot = { id: uid(), personId, createdAt: Date.now(), photo, w, h, mirrored: false }
      await addShot(shot)
      out.push(shot)
    } catch {
      /* skip files the browser cannot read */
    }
  }
  return out
}
