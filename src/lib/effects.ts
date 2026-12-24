/** 'warm' is no longer offered, but older creations saved with it still open. */
export type EffectId = 'soft' | 'cool' | 'film' | 'mono' | 'warm'

/** How strong each effect is, 0 to 1. Missing means off; several can be mixed. */
export type EffectMix = Partial<Record<EffectId, number>>

export const EFFECTS: { id: EffectId; label: string; en: string }[] = [
  { id: 'soft', label: '뽀샤시', en: 'Soft' },
  { id: 'cool', label: '차갑게', en: 'Cool' },
  { id: 'film', label: '필름', en: 'Film' },
  { id: 'mono', label: '흑백', en: 'B&W' },
]
export const OLD_WARM = { id: 'warm', label: '따뜻하게', en: 'Warm' } as const

/** Black and white goes last, so it stays grey whatever it is mixed with. */
const ORDER: EffectId[] = ['warm', 'cool', 'film', 'soft', 'mono']

export const hasEffect = (mix: EffectMix) => ORDER.some((id) => (mix[id] ?? 0) > 0)

/** The effects of a saved creation; older ones have a single effect at full strength. */
export function mixOf(c: { effects?: EffectMix; effect?: EffectId | 'none' }): EffectMix {
  if (c.effects) return c.effects
  return c.effect && c.effect !== 'none' ? { [c.effect]: 1 } : {}
}

/** Gentle S-curve around mid grey: more contrast without clipping black or white. */
const contrast = (v: number, amount: number) => {
  const x = Math.max(0, Math.min(1, v / 255))
  return v + amount * 255 * (x - 0.5) * x * (1 - x) * 4
}

/** Brightness as a curve, so faces get brighter but white areas keep their detail. */
function brightnessTable(brightness: number) {
  const t = new Uint8ClampedArray(256)
  const power = 1 + Math.abs(brightness) * 1.2
  for (let i = 0; i < 256; i++) {
    const x = i / 255
    t[i] = 255 * (brightness >= 0 ? 1 - (1 - x) ** power : x ** power)
  }
  return t
}

/**
 * Applies the colour effects, then a brightness adjustment on top, in place.
 * brightness: -1 (darker) … 0 … 1 (brighter)
 */
export function applyEffect(img: ImageData, mix: EffectMix, brightness: number) {
  const d = img.data
  for (const id of ORDER) {
    const strength = mix[id] ?? 0
    if (strength > 0) applyColour(d, id, strength)
  }
  if (brightness !== 0) {
    const t = brightnessTable(brightness)
    for (let i = 0; i < d.length; i += 4) {
      d[i] = t[d[i]]
      d[i + 1] = t[d[i + 1]]
      d[i + 2] = t[d[i + 2]]
    }
  }
}

function applyColour(d: Uint8ClampedArray, effect: EffectId, strength: number) {
  for (let i = 0; i < d.length; i += 4) {
    let r = d[i]
    let g = d[i + 1]
    let b = d[i + 2]
    const y = 0.299 * r + 0.587 * g + 0.114 * b
    switch (effect) {
      case 'mono':
        r = g = b = (y - 128) * 1.1 + 128
        break
      case 'cool': {
        // clean, clear blue-white light: strongest in the mid tones, so skin does not turn grey
        const mid = 1 - Math.abs(y - 128) / 128
        r = contrast(y + (r - y) * 0.96, 0.1) - 3 - 5 * mid
        g = contrast(y + (g - y) * 0.96, 0.1) + 2 + 2 * mid
        b = contrast(y + (b - y) * 0.96, 0.1) + 9 + 8 * mid
        break
      }
      case 'warm': {
        // soft golden light: strongest in the mid tones, so whites do not turn yellow
        const mid = 1 - Math.abs(y - 128) / 128
        r = y + (r - y) * 1.05 + 8 + 8 * mid
        g = y + (g - y) * 1.05 + 2 + 2 * mid
        b = y + (b - y) * 1.05 - 2 - 6 * mid
        break
      }
      case 'soft': {
        // lift shadows, soften contrast, a hint of pink, slightly less saturation
        r = r * 0.86 + 40
        g = g * 0.86 + 33
        b = b * 0.86 + 36
        const l = 0.299 * r + 0.587 * g + 0.114 * b
        r = l + (r - l) * 0.9
        g = l + (g - l) * 0.9
        b = l + (b - l) * 0.9
        break
      }
      case 'film': {
        // colour negative look: clear contrast, slightly faded blacks,
        // cool green-blue shadows and clean, neutral highlights
        const hi = y / 255
        const lo = 1 - hi
        r = contrast(y + (r - y) * 0.92, 0.22) * 0.95 + 8 * lo + 9 * hi
        g = contrast(y + (g - y) * 0.92, 0.22) * 0.95 + 13 * lo + 10 * hi
        b = contrast(y + (b - y) * 0.92, 0.22) * 0.95 + 17 * lo + 12 * hi
        break
      }
    }
    d[i] += (r - d[i]) * strength
    d[i + 1] += (g - d[i + 1]) * strength
    d[i + 2] += (b - d[i + 2]) * strength
  }
}
