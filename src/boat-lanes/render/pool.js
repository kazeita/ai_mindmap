// Draws the water and the boats from game.view(). It only reads the game; everything it keeps
// between frames (bobbing, the smoothed band) is for looks.
import { EDGE, LANES } from './layout.js'
import { REWIND_TIME } from '../engine/game.js'
import { drawBoat, NOSE, STERN } from './boat.js'

const WATER = ['#4CA5B1', '#459CA9']
const SAND = '#F4EBDD'
const INK = '#23415F'
const GOLD = '#FFC93C'
const CREAM = '#FFF9EE'
const BUOY = '#F0A08E'
const FONT = 'Inter, system-ui, sans-serif'

// Win timing, in real seconds
const LINE_FROM = 0.15 // the gold line starts in lane 1...
const LINE_TO = 1.35 // ...and reaches lane 12
const BOW_EASE = 0.45
const FLAG_UP = 0.5
export const CARD_AT = 1.8 // the congrats card may come up

const clamp01 = (v) => Math.max(0, Math.min(1, v))
const ease = (t) => 1 - (1 - clamp01(t)) ** 3
const reachedAt = (lane) => LINE_FROM + ((LINE_TO - LINE_FROM) * (lane + 0.5)) / LANES

export function createPool(canvas, layout) {
  const ctx = canvas.getContext('2d')
  const still = document.createElement('canvas') // lanes and banks: redrawn on resize only
  let shore = null // { foam, sand }
  let dpr = 1
  let band = null // { mid, b, gap, show }, smoothed
  let clock = 0 // real seconds, for ripples and blinking
  let poolTime = null
  let from = null // positions when a rewind began
  let last = null // positions in the last swimming frame
  let starts = null
  const bobs = Array.from({ length: LANES }, (_, i) => i * 1.7)

  function resize(width, height) {
    layout.resize(width, height)
    dpr = Math.min(3, window.devicePixelRatio || 1)
    for (const c of [canvas, still]) {
      c.width = Math.round(layout.w * dpr)
      c.height = Math.round(layout.h * dpr)
    }
    canvas.style.height = `${layout.h}px`
    shore = { foam: shoreline(-0.2), sand: shoreline(0) }
    paintStill(still.getContext('2d'))
  }

  // A wandering sandy edge on the right, so that it never reads as a finish line.
  function shoreline(offset) {
    const wide = layout.w - layout.x(50)
    const bottom = layout.h - EDGE
    const edge = new Path2D()
    edge.moveTo(layout.w, EDGE)
    for (let y = EDGE; ; y = Math.min(bottom, y + 4)) {
      edge.lineTo(layout.x(50) + wide * (0.2 + offset + Math.sin(y / 47) * 0.16 + Math.sin(y / 19 + 1) * 0.06), y)
      if (y >= bottom) break
    }
    edge.lineTo(layout.w, bottom)
    edge.closePath()
    return edge
  }

  function paintStill(c) {
    const { w, h, lane } = layout
    c.setTransform(dpr, 0, 0, dpr, 0, 0)
    c.fillStyle = SAND
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < LANES; i++) {
      c.fillStyle = WATER[i % 2]
      c.fillRect(0, layout.y(i - 0.5), w, lane + (i < LANES - 1 ? 0.5 : 0))
    }
  }

  function drawShore() {
    ctx.fillStyle = 'rgba(255,255,255,.35)'
    ctx.fill(shore.foam)
    ctx.fillStyle = SAND
    ctx.fill(shore.sand)
  }

  function ripples(reduced) {
    const { w, lane } = layout
    const span = w + 80
    const n = w < 600 ? 2 : 4
    ctx.beginPath()
    for (let i = 0; i < LANES; i++) {
      const drift = reduced ? 0 : clock * (3 + (i % 3))
      for (let k = 0; k < n; k++) {
        const x = (((((k * span) / n + i * 173 - drift) % span) + span) % span) - 70
        const y = layout.y(i - 0.5) + lane * (0.25 + ((k * 29 + i * 17) % 32) / 62)
        ctx.moveTo(x, y)
        ctx.quadraticCurveTo(x + 16, y - 5, x + 32, y)
        ctx.quadraticCurveTo(x + 48, y + 5, x + 64, y)
      }
    }
    ctx.strokeStyle = 'rgba(255,255,255,.2)'
    ctx.lineWidth = 2.5
    ctx.lineCap = 'round'
    ctx.stroke()
  }

  // Small buoys on a thin rope between the lanes.
  function ropes() {
    const step = 92 * layout.scale
    const end = layout.x(49)
    const r = 3.4 * Math.max(layout.scale, 0.85)
    ctx.beginPath()
    for (let i = 1; i < LANES; i++) {
      ctx.moveTo(0, layout.y(i - 0.5))
      ctx.lineTo(end, layout.y(i - 0.5))
    }
    ctx.strokeStyle = 'rgba(255,255,255,.35)'
    ctx.lineWidth = 1.2
    ctx.stroke()
    for (const [color, first] of [[CREAM, false], [BUOY, true]]) {
      ctx.beginPath()
      for (let i = 1; i < LANES; i++) {
        for (let n = 0; 20 + n * step < end; n++) {
          if ((n % 3 === 0) !== first) continue
          ctx.moveTo(20 + n * step + r, layout.y(i - 0.5))
          ctx.arc(20 + n * step, layout.y(i - 0.5), r, 0, Math.PI * 2)
        }
      }
      ctx.fillStyle = color
      ctx.fill()
    }
  }

  // Follow the engine's strip with a short lag, so a jump to another tilt swings instead of snapping.
  function followBand(view, dt) {
    const near = view.phase === 'swimming' && view.strip.gap <= view.tolerance * 4
    const goal = { mid: view.strip.a + view.strip.b * 5.5, b: view.strip.b, gap: view.strip.gap }
    if (!band || (near && band.show < 0.02)) band = { ...goal, show: band?.show ?? 0 }
    if (view.phase === 'swimming') {
      const k = 1 - Math.exp(-dt / 0.12)
      for (const key of ['mid', 'b', 'gap']) band[key] += (goal[key] - band[key]) * k
    }
    band.show += ((near ? 1 : 0) - band.show) * (1 - Math.exp(-dt / 0.15))
  }

  function drawBand(tolerance) {
    if (band.show < 0.02) return
    const edge = (side, lane) => layout.x(band.mid + band.b * (lane - 5.5) + (side * band.gap) / 2)
    const top = layout.y(-0.5)
    const bottom = layout.y(LANES - 0.5)
    ctx.save()
    ctx.globalAlpha = band.show
    ctx.beginPath()
    ctx.moveTo(edge(-1, -0.5), top)
    ctx.lineTo(edge(1, -0.5), top)
    ctx.lineTo(edge(1, LANES - 0.5), bottom)
    ctx.lineTo(edge(-1, LANES - 0.5), bottom)
    ctx.closePath()
    ctx.fillStyle = 'rgba(255,255,255,.2)'
    ctx.fill()
    ctx.beginPath()
    for (const side of [-1, 1]) {
      ctx.moveTo(edge(side, -0.5), top)
      ctx.lineTo(edge(side, LANES - 0.5), bottom)
    }
    ctx.setLineDash(band.gap <= tolerance * 2 ? [] : [4, 10])
    ctx.strokeStyle = GOLD
    ctx.lineWidth = 3
    ctx.stroke()
    ctx.restore()
  }

  // Rings are centred on the spot where the tip of the bow belongs.
  function drawRings(rings) {
    ctx.save()
    ctx.lineWidth = 2.5
    ctx.strokeStyle = 'rgba(255,255,255,.9)'
    ctx.setLineDash([4, 5])
    rings.forEach((m, lane) => {
      ctx.beginPath()
      ctx.arc(layout.x(m), layout.y(lane), 11 * layout.scale + 2, 0, Math.PI * 2)
      ctx.stroke()
    })
    ctx.restore()
  }

  // Two soft lines that open behind the boat, longer with speed.
  function drawWake(x, y, pace) {
    const s = layout.scale
    const tail = x - (NOSE + STERN) * s
    const long = (26 + pace * 120) * s
    const fade = ctx.createLinearGradient(tail - long, 0, tail, 0)
    fade.addColorStop(0, 'rgba(255,255,255,0)')
    fade.addColorStop(1, 'rgba(255,255,255,.75)')
    ctx.save()
    ctx.strokeStyle = fade
    ctx.lineWidth = 3 * s
    ctx.lineCap = 'round'
    ctx.beginPath()
    for (const side of [-1, 1]) {
      ctx.moveTo(tail, y + side * 9 * s)
      ctx.quadraticCurveTo(tail - long * 0.5, y + side * 12 * s, tail - long, y + side * 19 * s)
    }
    ctx.stroke()
    ctx.globalAlpha *= 0.35
    ctx.fillStyle = fade
    ctx.beginPath()
    ctx.moveTo(tail, y - 6 * s)
    ctx.lineTo(tail - long * 0.8, y)
    ctx.lineTo(tail, y + 6 * s)
    ctx.fill()
    ctx.restore()
  }

  function drawArrow(boat, x, y, state) {
    const s = layout.scale
    const r = (layout.w < 600 ? 15 : 14) * s
    const tip = Math.min(x + 12 + boat.speed * 4 * layout.ppm, layout.w - r - 3)
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 4.5 * s
    ctx.lineCap = 'round'
    const big = state && !boat.locked
    const reach = big ? r + 5 * s : r
    if (tip - reach > x + 12) {
      ctx.setLineDash([0.1, 11 * s])
      ctx.beginPath()
      ctx.moveTo(x + 12, y)
      ctx.lineTo(tip - reach, y)
      ctx.stroke()
      ctx.setLineDash([])
    }
    ctx.fillStyle = boat.locked ? INK : '#fff'
    ctx.beginPath()
    ctx.arc(tip, y, reach, 0, Math.PI * 2)
    ctx.fill()
    if (state) {
      ctx.strokeStyle = 'rgba(255,255,255,.6)'
      ctx.lineWidth = 3 * s
      ctx.beginPath()
      ctx.arc(tip, y, reach + 8 * s, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.save()
    ctx.translate(tip, y)
    ctx.scale(s, s)
    if (boat.locked) {
      ctx.fillStyle = ctx.strokeStyle = '#fff'
      ctx.beginPath()
      ctx.roundRect(-6, -2, 12, 9, 2)
      ctx.fill()
      ctx.lineWidth = 2.4
      ctx.beginPath()
      ctx.moveTo(-3.5, -2)
      ctx.lineTo(-3.5, -5)
      ctx.arc(0, -5, 3.5, Math.PI, 0)
      ctx.lineTo(3.5, -2)
      ctx.stroke()
    } else {
      ctx.strokeStyle = '#2F7F8E'
      ctx.lineWidth = 3.5
      ctx.lineJoin = 'round'
      ctx.beginPath()
      ctx.moveTo(-3, -6)
      ctx.lineTo(4, 0)
      ctx.lineTo(-3, 6)
      ctx.stroke()
    }
    ctx.restore()
    if (big) speedTag(boat.speed, tip, y, reach + 13 * s)
  }

  // The speed of the lane being changed, beside its arrow; on the near side when there is no room ahead.
  function speedTag(speed, tip, y, gap) {
    const text = speed.toFixed(2)
    ctx.font = `800 14px ${FONT}`
    const wide = ctx.measureText(text).width + 14
    const x = tip + gap + wide < layout.w ? tip + gap : tip - gap - wide
    ctx.fillStyle = INK
    ctx.beginPath()
    ctx.roundRect(x, y - 11, wide, 22, 11)
    ctx.fill()
    ctx.fillStyle = '#fff'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, x + wide / 2, y + 1)
  }

  function drawGoldLine(win, t, reduced) {
    const reach = reduced ? 1 : clamp01((t - LINE_FROM) / (LINE_TO - LINE_FROM))
    if (reach <= 0) return
    const over = (EDGE * 0.7) / layout.lane
    const top = -0.5 - over
    const end = top + (LANES + over * 2) * reach
    const at = (lane) => [layout.x(win.a + win.b * lane), layout.y(lane)]
    ctx.save()
    if (reduced) ctx.globalAlpha = clamp01(t / 0.4)
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(...at(top))
    ctx.lineTo(...at(end))
    ctx.strokeStyle = 'rgba(255,255,255,.45)'
    ctx.lineWidth = Math.max(16, 30 * layout.scale)
    ctx.stroke()
    ctx.strokeStyle = GOLD
    ctx.lineWidth = Math.max(5, 8 * layout.scale)
    ctx.stroke()
    ctx.restore()
  }

  // Two small arcs spread from the bow when the gold line reaches it, and stay.
  function drawCheer(x, y, age) {
    if (age <= 0) return
    const out = ease(age / FLAG_UP)
    ctx.strokeStyle = 'rgba(255,255,255,.55)'
    ctx.lineWidth = 2 * layout.scale
    ctx.lineCap = 'round'
    for (const r of [16, 27]) {
      ctx.beginPath()
      ctx.arc(x, y, r * out * layout.scale, -0.75, 0.75)
      ctx.stroke()
    }
  }

  function draw(view, dt, reduced = false) {
    if (!shore) return // not measured yet
    clock += dt
    const won = view.phase === 'won'
    const xs = view.boats.map((s) => s.x)
    if (!starts) starts = xs
    let fade = 1

    if (view.phase === 'swimming') {
      last = xs
      from = null
    } else if (view.phase === 'rewinding' && reduced) {
      // Fade out where they were and in at the start, instead of gliding back.
      from ??= last ?? xs
      const half = REWIND_TIME / 2
      const back = view.phaseTime >= half
      fade = Math.abs(view.phaseTime - half) / half
      xs.splice(0, LANES, ...(back ? starts : from))
    }

    // Bobbing keeps pool time, so it slows down along with the water.
    const passed = poolTime === null ? 0 : Math.max(0, Math.min(0.2, view.time - poolTime))
    poolTime = view.time
    view.boats.forEach((s, i) => {
      bobs[i] += (won ? dt * 0.4 : passed) * (1.6 + s.speed)
    })
    followBand(view, dt)

    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.drawImage(still, 0, 0)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ripples(reduced)

    const lit = view.held ?? view.selected ?? null
    if (lit !== null && !won) {
      ctx.fillStyle = `rgba(35,65,95,${view.held === null ? 0.07 : 0.14})`
      const top = layout.y(lit - 0.5)
      const bottom = layout.y(lit + 0.5)
      ctx.fillRect(0, EDGE, layout.w, top - EDGE)
      ctx.fillRect(0, bottom, layout.w, layout.h - EDGE - bottom)
    }
    drawShore()
    drawBand(view.tolerance)
    ropes()
    if (won) drawGoldLine(view.win, view.phaseTime, reduced)
    if (view.rings && !won) drawRings(view.rings)

    ctx.globalAlpha = 1
    view.boats.forEach((s, lane) => {
      let m = xs[lane]
      const since = won ? view.phaseTime - reachedAt(lane) : 0
      if (won) {
        const goal = view.win.a + view.win.b * lane
        const t = reduced ? 1 : ease((since + BOW_EASE) / BOW_EASE)
        m = view.win.xs[lane] + (goal - view.win.xs[lane]) * t
      }
      const x = layout.x(m)
      const y = layout.y(lane)
      const pace = (s.speed - 0.5) / 2
      if (!won && view.phase === 'swimming') drawArrow(s, x, y, lit === lane)
      if (won) drawCheer(x, y, reduced ? FLAG_UP : since)
      ctx.globalAlpha = fade
      drawWake(x, y, pace)
      drawBoat(ctx, lane, x - NOSE * layout.scale, y, layout.scale, {
        pace,
        flag: won ? (reduced ? 1 : ease(since / FLAG_UP)) : 0,
        bob: bobs[lane],
        still: reduced,
      })
      ctx.globalAlpha = 1
    })
  }

  return { resize, draw }
}
