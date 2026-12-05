export type EffectId = 'none' | 'soft' | 'warm' | 'mono' | 'film'

export const EFFECTS: { id: EffectId; label: string; en: string }[] = [
  { id: 'none', label: '원본', en: 'Original' },
  { id: 'soft', label: '뽀샤시', en: 'Soft' },
  { id: 'warm', label: '따뜻하게', en: 'Warm' },
  { id: 'mono', label: '흑백', en: 'B&W' },
  { id: 'film', label: '필름', en: 'Film' },
]

/**
 * Applies a colour effect and a brightness adjustment in place.
 * brightness: -1 (darker) … 0 … 1 (brighter)
 */
export function applyEffect(img: ImageData, effect: EffectId, brightness: number) {
  if (effect === 'none' && brightness === 0) return
  const d = img.data
  const mul = 1 + brightness * 0.35
  const add = brightness * 22
  for (let i = 0; i < d.length; i += 4) {
    let r = d[i] * mul + add
    let g = d[i + 1] * mul + add
    let b = d[i + 2] * mul + add
    switch (effect) {
      case 'mono': {
        let y = 0.299 * r + 0.587 * g + 0.114 * b
        y = (y - 128) * 1.1 + 128
        r = g = b = y
        break
      }
      case 'warm':
        r = r * 1.06 + 8
        g = g * 1.01 + 3
        b = b * 0.88
        break
      case 'soft': {
        // lift shadows, soften contrast, a hint of pink, slightly less saturation
        r = r * 0.86 + 40
        g = g * 0.86 + 33
        b = b * 0.86 + 36
        const y = 0.299 * r + 0.587 * g + 0.114 * b
        r = y + (r - y) * 0.9
        g = y + (g - y) * 0.9
        b = y + (b - y) * 0.9
        break
      }
      case 'film': {
        const y = 0.299 * r + 0.587 * g + 0.114 * b
        r = (y + (r - y) * 0.75) * 0.88 + 30
        g = (y + (g - y) * 0.75) * 0.88 + 24
        b = (y + (b - y) * 0.75) * 0.82 + 18
        break
      }
    }
    d[i] = r
    d[i + 1] = g
    d[i + 2] = b
  }
}
