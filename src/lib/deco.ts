// Hand-drawn style Christmas decorations, drawn with Canvas 2D paths.
// All sizes are in frame units (the caller sets the scale transform).

export const C = {
  red: '#B23A48',
  redDeep: '#8E2A38',
  redSoft: '#E7A3A8',
  green: '#2F5D50',
  greenDeep: '#22463C',
  sage: '#8FB3A0',
  cream: '#FBF4E8',
  creamDeep: '#F1E4CC',
  gold: '#C9A227',
  brown: '#7A5236',
}

type Ctx = CanvasRenderingContext2D

export function mulberry32(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function star(ctx: Ctx, cx: number, cy: number, r: number, fill: string, rot = 0) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(rot)
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 === 0 ? r : r * 0.48
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr)
  }
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.strokeStyle = fill
  ctx.lineJoin = 'round'
  ctx.lineWidth = r * 0.28
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

export function sparkle(ctx: Ctx, cx: number, cy: number, r: number, fill: string) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.beginPath()
  ctx.moveTo(0, -r)
  ctx.quadraticCurveTo(0, 0, r, 0)
  ctx.quadraticCurveTo(0, 0, 0, r)
  ctx.quadraticCurveTo(0, 0, -r, 0)
  ctx.quadraticCurveTo(0, 0, 0, -r)
  ctx.fillStyle = fill
  ctx.fill()
  ctx.restore()
}

function leaf(ctx: Ctx, len: number, wid: number, fill: string, vein: string) {
  ctx.beginPath()
  ctx.moveTo(0, 0)
  // scalloped holly edge
  const n = 3
  for (let i = 1; i <= n; i++) {
    const x = (len * i) / n
    const px = x - len / n / 2
    ctx.quadraticCurveTo(px, -wid * (i === n ? 0.3 : 1.15), x, i === n ? 0 : -wid * 0.55)
  }
  for (let i = n - 1; i >= 0; i--) {
    const x = (len * i) / n
    const px = x + len / n / 2
    ctx.quadraticCurveTo(px, wid * (i === n - 1 ? 1.15 : 1.15), x, i === 0 ? 0 : wid * 0.55)
  }
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(len * 0.05, 0)
  ctx.lineTo(len * 0.85, 0)
  ctx.strokeStyle = vein
  ctx.lineWidth = wid * 0.12
  ctx.lineCap = 'round'
  ctx.stroke()
}

export function holly(ctx: Ctx, cx: number, cy: number, s: number, rot = 0) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(rot)
  ctx.save()
  ctx.rotate(-Math.PI * 0.85)
  leaf(ctx, s, s * 0.3, C.green, C.greenDeep)
  ctx.restore()
  ctx.save()
  ctx.rotate(-Math.PI * 0.15)
  leaf(ctx, s, s * 0.3, '#3E7464', C.greenDeep)
  ctx.restore()
  const berries: [number, number][] = [
    [0, s * 0.02],
    [-s * 0.17, s * 0.14],
    [s * 0.16, s * 0.15],
  ]
  for (const [bx, by] of berries) {
    ctx.beginPath()
    ctx.arc(bx, by, s * 0.13, 0, Math.PI * 2)
    ctx.fillStyle = C.red
    ctx.fill()
    ctx.beginPath()
    ctx.arc(bx - s * 0.04, by - s * 0.04, s * 0.035, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255,255,255,0.7)'
    ctx.fill()
  }
  ctx.restore()
}

export function tree(ctx: Ctx, cx: number, base: number, h: number, colors: [string, string] = [C.green, '#3E7464']) {
  const w = h * 0.72
  ctx.save()
  ctx.translate(cx, base)
  // trunk
  ctx.fillStyle = C.brown
  ctx.beginPath()
  ctx.roundRect(-w * 0.08, -h * 0.13, w * 0.16, h * 0.13, h * 0.02)
  ctx.fill()
  const tiers = [
    { y: -h * 0.12, w: w, th: h * 0.38 },
    { y: -h * 0.36, w: w * 0.78, th: h * 0.34 },
    { y: -h * 0.58, w: w * 0.55, th: h * 0.32 },
  ]
  tiers.forEach((t, i) => {
    ctx.beginPath()
    ctx.moveTo(-t.w / 2, t.y)
    ctx.quadraticCurveTo(0, t.y + h * 0.05, t.w / 2, t.y)
    ctx.lineTo(0, t.y - t.th)
    ctx.closePath()
    ctx.fillStyle = i === 1 ? colors[1] : colors[0]
    ctx.strokeStyle = i === 1 ? colors[1] : colors[0]
    ctx.lineJoin = 'round'
    ctx.lineWidth = h * 0.05
    ctx.stroke()
    ctx.fill()
  })
  // ornaments
  const orn: [number, number, string][] = [
    [-w * 0.25, -h * 0.2, C.red],
    [w * 0.2, -h * 0.26, C.gold],
    [-w * 0.1, -h * 0.44, C.cream],
    [w * 0.14, -h * 0.5, C.red],
    [-w * 0.05, -h * 0.68, C.gold],
  ]
  for (const [ox, oy, col] of orn) {
    ctx.beginPath()
    ctx.arc(ox, oy, h * 0.04, 0, Math.PI * 2)
    ctx.fillStyle = col
    ctx.fill()
  }
  star(ctx, 0, -h * 0.93, h * 0.1, C.gold)
  ctx.restore()
}

export function ornament(ctx: Ctx, cx: number, cy: number, r: number, fill: string, string = 0) {
  ctx.save()
  if (string > 0) {
    ctx.beginPath()
    ctx.moveTo(cx, cy - r - string)
    ctx.lineTo(cx, cy - r)
    ctx.strokeStyle = C.gold
    ctx.lineWidth = r * 0.08
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fillStyle = fill
  ctx.fill()
  // band
  ctx.beginPath()
  ctx.ellipse(cx, cy, r, r * 0.28, 0, 0, Math.PI * 2)
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'
  ctx.lineWidth = r * 0.12
  ctx.stroke()
  ctx.fillStyle = C.gold
  ctx.beginPath()
  ctx.roundRect(cx - r * 0.3, cy - r * 1.18, r * 0.6, r * 0.3, r * 0.08)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(cx - r * 0.35, cy - r * 0.35, r * 0.18, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255,255,255,0.55)'
  ctx.fill()
  ctx.restore()
}

export function snowflake(ctx: Ctx, cx: number, cy: number, r: number, color: string) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.strokeStyle = color
  ctx.lineWidth = r * 0.14
  ctx.lineCap = 'round'
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(0, -r)
    ctx.moveTo(0, -r * 0.55)
    ctx.lineTo(-r * 0.25, -r * 0.8)
    ctx.moveTo(0, -r * 0.55)
    ctx.lineTo(r * 0.25, -r * 0.8)
    ctx.stroke()
  }
  ctx.restore()
}

export function bow(ctx: Ctx, cx: number, cy: number, s: number, fill: string) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.fillStyle = fill
  for (const dir of [-1, 1]) {
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.bezierCurveTo(dir * s * 0.6, -s * 0.55, dir * s * 0.75, s * 0.25, 0, 0)
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.quadraticCurveTo(dir * s * 0.2, s * 0.35, dir * s * 0.32, s * 0.62)
    ctx.lineTo(dir * s * 0.18, s * 0.6)
    ctx.quadraticCurveTo(dir * s * 0.1, s * 0.3, 0, 0)
    ctx.fill()
  }
  ctx.beginPath()
  ctx.arc(0, 0, s * 0.12, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

export function dots(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  n: number,
  colors: string[],
  alpha: number,
  seed: number,
  rMin = 2,
  rMax = 6,
) {
  const rnd = mulberry32(seed)
  ctx.save()
  ctx.globalAlpha = alpha
  for (let i = 0; i < n; i++) {
    ctx.beginPath()
    ctx.arc(x + rnd() * w, y + rnd() * h, rMin + rnd() * (rMax - rMin), 0, Math.PI * 2)
    ctx.fillStyle = colors[Math.floor(rnd() * colors.length)]
    ctx.fill()
  }
  ctx.restore()
}

/** Draws text centered at (cx, cy), shrinking the font so it fits maxW. */
export function fitText(
  ctx: Ctx,
  text: string,
  cx: number,
  cy: number,
  maxW: number,
  size: number,
  font: (px: number) => string,
  fill: string,
  letterSpacing = 0,
) {
  let px = size
  ctx.font = font(px)
  const spacing = () => letterSpacing * px * Math.max(0, text.length - 1)
  while (ctx.measureText(text).width + spacing() > maxW && px > 8) {
    px -= 1
    ctx.font = font(px)
  }
  ctx.fillStyle = fill
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  if (letterSpacing) {
    ;(ctx as unknown as { letterSpacing: string }).letterSpacing = `${letterSpacing * px}px`
    ctx.fillText(text, cx + (letterSpacing * px) / 2, cy)
    ;(ctx as unknown as { letterSpacing: string }).letterSpacing = '0px'
  } else {
    ctx.fillText(text, cx, cy)
  }
}

/** Shiny gold star with a soft glow. */
export function glowStar(ctx: Ctx, cx: number, cy: number, r: number, rot = 0) {
  ctx.save()
  const glow = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 1.5)
  glow.addColorStop(0, 'rgba(255,226,120,0.55)')
  glow.addColorStop(1, 'rgba(255,226,120,0)')
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(cx, cy, r * 1.5, 0, Math.PI * 2)
  ctx.fill()
  ctx.translate(cx, cy)
  ctx.rotate(rot)
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 === 0 ? r : r * 0.5
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr)
  }
  ctx.closePath()
  const g = ctx.createLinearGradient(-r * 0.6, -r, r * 0.6, r)
  g.addColorStop(0, '#FFF1A8')
  g.addColorStop(0.45, '#FFCB3D')
  g.addColorStop(1, '#E59A12')
  ctx.fillStyle = g
  ctx.strokeStyle = '#F4B526'
  ctx.lineJoin = 'round'
  ctx.lineWidth = r * 0.22
  ctx.stroke()
  ctx.fill()
  // highlight
  ctx.beginPath()
  ctx.ellipse(-r * 0.18, -r * 0.2, r * 0.16, r * 0.08, -0.6, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(255,255,255,0.7)'
  ctx.fill()
  ctx.restore()
}

/** Gold jingle bell with a red ribbon bow on top. */
export function jingleBell(ctx: Ctx, cx: number, cy: number, r: number) {
  ctx.save()
  ctx.translate(cx, cy)
  // loop
  ctx.beginPath()
  ctx.arc(0, -r * 1.02, r * 0.16, 0, Math.PI * 2)
  ctx.strokeStyle = '#B07A14'
  ctx.lineWidth = r * 0.08
  ctx.stroke()
  // ball
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.05)
  g.addColorStop(0, '#FFF0A6')
  g.addColorStop(0.45, '#E8B22E')
  g.addColorStop(1, '#A8730F')
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, Math.PI * 2)
  ctx.fillStyle = g
  ctx.fill()
  // slit with round ends
  ctx.strokeStyle = '#5E3F07'
  ctx.lineCap = 'round'
  ctx.lineWidth = r * 0.1
  ctx.beginPath()
  ctx.moveTo(0, r * 0.25)
  ctx.lineTo(0, r * 0.82)
  ctx.stroke()
  for (const s of [-1, 1]) {
    ctx.beginPath()
    ctx.arc(s * r * 0.0, r * 0.25, r * 0.13, 0, Math.PI * 2)
    ctx.fillStyle = '#5E3F07'
    ctx.fill()
  }
  // bow
  const red = '#D8263A'
  const dark = '#9E1626'
  ctx.translate(0, -r * 1.12)
  ctx.lineJoin = 'round'
  for (const dir of [-1, 1]) {
    // tails
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.quadraticCurveTo(dir * r * 0.35, r * 0.5, dir * r * 0.75, r * 0.9)
    ctx.lineTo(dir * r * 0.58, r * 1.0)
    ctx.quadraticCurveTo(dir * r * 0.25, r * 0.55, 0, r * 0.05)
    ctx.fillStyle = dark
    ctx.fill()
    // loops
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.bezierCurveTo(dir * r * 0.5, -r * 0.75, dir * r * 1.15, -r * 0.45, dir * r * 0.95, r * 0.05)
    ctx.bezierCurveTo(dir * r * 0.8, r * 0.35, dir * r * 0.35, r * 0.2, 0, 0)
    ctx.fillStyle = red
    ctx.fill()
    ctx.strokeStyle = dark
    ctx.lineWidth = r * 0.06
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.ellipse(0, 0, r * 0.2, r * 0.17, 0, 0, Math.PI * 2)
  ctx.fillStyle = red
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

/** Sticker-style "Merry Christmas" lettering (needs the Lobster font). u = size unit. */
export function merryChristmas(ctx: Ctx, cx: number, cy: number, u: number) {
  const font = (px: number) => `${px}px Lobster, cursive`
  const cream = '#FFF3D6'
  const parts = [
    { t: 'Merry', x: cx + u * 18, y: cy - u * 52, px: u * 92, fill: '#D41F2E' },
    { t: 'Christmas', x: cx - u * 4, y: cy + u * 38, px: u * 118, fill: '#1F5A33' },
  ]
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(-0.07)
  ctx.translate(-cx, -cy)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  const swash = () => {
    ctx.beginPath()
    ctx.moveTo(cx - u * 150, cy + u * 104)
    ctx.bezierCurveTo(cx - u * 40, cy + u * 88, cx + u * 90, cy + u * 118, cx + u * 200, cy + u * 92)
  }
  // 1. thick cream sticker outline behind everything
  ctx.strokeStyle = cream
  ctx.fillStyle = cream
  for (const p of parts) {
    ctx.font = font(p.px)
    ctx.lineWidth = u * 30
    ctx.strokeText(p.t, p.x, p.y)
  }
  swash()
  ctx.lineWidth = u * 30
  ctx.stroke()
  // 2. swash
  swash()
  ctx.strokeStyle = '#D41F2E'
  ctx.lineWidth = u * 9
  ctx.stroke()
  // 3. letters with a soft dark edge
  for (const p of parts) {
    ctx.font = font(p.px)
    ctx.lineWidth = u * 5
    ctx.strokeStyle = 'rgba(60,20,10,0.25)'
    ctx.strokeText(p.t, p.x + u * 2, p.y + u * 3)
    ctx.fillStyle = p.fill
    ctx.fillText(p.t, p.x, p.y)
  }
  ctx.restore()
  // gold sparkles
  sparkle(ctx, cx - u * 215, cy - u * 70, u * 24, '#F2A52B')
  sparkle(ctx, cx - u * 180, cy - u * 100, u * 12, '#F2A52B')
  sparkle(ctx, cx + u * 200, cy + u * 128, u * 22, '#F2A52B')
  sparkle(ctx, cx + u * 232, cy + u * 104, u * 11, '#F2A52B')
}
