// Draws the pool from game.view(). It only reads the game; everything it keeps
// between frames (stroke cycles, the smoothed band) is for looks.
import { EDGE, LANES } from './layout.js'
import { drawSwimmer, HEAD_R, NOSE } from './swimmer.js'

const WATER = ['#22B3D1', '#1BA8C8']
const INK = '#12355B'
const GOLD = '#FFC93C'
const CORAL = '#F2553D'
const FONT = 'Inter, system-ui, sans-serif'

// Win timing, in real seconds
const LINE_FROM = 0.15 // the gold line starts in lane 1...
const LINE_TO = 1.35 // ...and reaches lane 12
const HEAD_EASE = 0.45
const SPLASH = 0.9
export const PHOTO_AT = 2.1
const FLASH = 0.35
const REWIND = 0.8

const clamp01 = (v) => Math.max(0, Math.min(1, v))
const ease = (t) => 1 - (1 - clamp01(t)) ** 3
const reachedAt = (lane) => LINE_FROM + ((LINE_TO - LINE_FROM) * (lane + 0.5)) / LANES

export function createPool(canvas, layout) {
  const ctx = canvas.getContext('2d')
  const still = document.createElement('canvas') // lanes, wall and pool edge: redrawn on resize only
  let dpr = 1
  let band = null // { mid, b, gap, show }, smoothed
  let clock = 0 // real seconds, for ripples and blinking
  let poolTime = null
  let from = null // positions when a rewind began
  let last = null // positions in the last swimming frame
  let starts = null
  const strokes = Array.from({ length: LANES }, (_, i) => i * 1.7)

  function resize(width, height) {
    layout.resize(width, height)
    dpr = Math.min(3, window.devicePixelRatio || 1)
    for (const c of [canvas, still]) {
      c.width = Math.round(layout.w * dpr)
      c.height = Math.round(layout.h * dpr)
    }
    canvas.style.height = `${layout.h}px`
    paintStill(still.getContext('2d'))
  }

  function paintStill(c) {
    const { w, h, lane } = layout
    c.setTransform(dpr, 0, 0, dpr, 0, 0)
    c.fillStyle = '#fff'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < LANES; i++) {
      c.fillStyle = WATER[i % 2]
      c.fillRect(0, layout.y(i - 0.5), w, lane + 0.5)
    }
    c.fillStyle = 'rgba(255,255,255,.55)'
    c.fillRect(layout.x(50), EDGE, w, lane * LANES)
  }

  function ripples(reduced) {
    const { w, lane } = layout
    const span = w + 60
    const n = Math.max(3, Math.round(w / 230))
    ctx.beginPath()
    for (let i = 0; i < LANES; i++) {
      const drift = reduced ? 0 : clock * (5 + (i % 3) * 2)
      for (let k = 0; k < n; k++) {
        const x = ((((k * 247 + i * 131 - drift) % span) + span) % span) - 56
        const y = layout.y(i - 0.5) + lane * (0.22 + ((k * 29 + i * 17) % 36) / 62)
        ctx.moveTo(x, y)
        ctx.quadraticCurveTo(x + 13, y - 5, x + 26, y)
        ctx.quadraticCurveTo(x + 39, y + 5, x + 52, y)
      }
    }
    ctx.strokeStyle = 'rgba(255,255,255,.28)'
    ctx.lineWidth = 2.5
    ctx.lineCap = 'round'
    ctx.stroke()
  }

  function ropes() {
    const step = 22 * Math.max(0.7, layout.scale)
    const thick = 6 * Math.max(0.6, layout.scale)
    for (const [color, on] of [[CORAL, (n) => n % 6 < 3], ['#fff', (n) => n % 6 >= 3]]) {
      ctx.beginPath()
      for (let i = 1; i < LANES; i++)
        for (let n = 0; n * step < layout.w; n++)
          if (on(n)) ctx.roundRect(6 + n * step, layout.y(i - 0.5) - thick / 2, step * 0.73, thick, thick / 2)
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

  function drawRings(rings) {
    const r = HEAD_R * layout.scale
    ctx.save()
    ctx.lineWidth = 2.5
    ctx.strokeStyle = 'rgba(255,255,255,.85)'
    ctx.setLineDash([5, 5])
    rings.forEach((m, lane) => {
      const x = layout.x(m) - r // the front of the ring is where the front of the cap belongs
      ctx.beginPath()
      ctx.arc(x, layout.y(lane), r, 0, Math.PI * 2)
      ctx.stroke()
    })
    ctx.restore()
  }

  function drawWake(x, y, speed, still) {
    const s = layout.scale
    const pace = (speed - 0.5) / 2
    const tail = x - (NOSE + 66) * s
    const long = (40 + pace * 100) * s
    const fade = ctx.createLinearGradient(tail - long, 0, tail, 0)
    fade.addColorStop(0, 'rgba(255,255,255,0)')
    fade.addColorStop(1, 'rgba(255,255,255,.6)')
    ctx.fillStyle = fade
    ctx.beginPath()
    ctx.moveTo(tail, y - 8 * s)
    ctx.lineTo(tail - long, y - 17 * s)
    ctx.lineTo(tail - long, y + 17 * s)
    ctx.lineTo(tail, y + 8 * s)
    ctx.fill()
    const roll = still ? 0 : (clock * (0.6 + pace)) % 1
    for (let k = 0; k < 3 + pace * 4; k++) {
      ctx.globalAlpha = Math.max(0, 0.9 - (k + roll) * 0.12)
      ctx.fillStyle = '#fff'
      ctx.beginPath()
      ctx.arc(tail - (10 + (k + roll) * 13) * s, y + (((k * 37) % 19) - 9) * s * 0.7, Math.max(1, 6 - (k + roll) * 0.6) * s, 0, 7)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }

  function drawArrow(swimmer, x, y, state) {
    const s = layout.scale
    const r = (layout.w < 600 ? 15 : 14) * s
    const tip = Math.min(x + 12 + swimmer.speed * 4 * layout.ppm, layout.w - r - 3)
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 5 * s
    ctx.lineCap = 'round'
    if (tip > x + 14) {
      ctx.setLineDash([0.1, 11 * s])
      ctx.beginPath()
      ctx.moveTo(x + 12, y)
      ctx.lineTo(tip, y)
      ctx.stroke()
      ctx.setLineDash([])
    }
    const big = state && !swimmer.locked
    ctx.fillStyle = swimmer.locked ? INK : '#fff'
    ctx.beginPath()
    ctx.arc(tip, y, big ? r + 5 * s : r, 0, Math.PI * 2)
    ctx.fill()
    if (state) {
      ctx.strokeStyle = 'rgba(255,255,255,.6)'
      ctx.lineWidth = 3 * s
      ctx.beginPath()
      ctx.arc(tip, y, (big ? r + 13 * s : r + 7 * s), 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.save()
    ctx.translate(tip, y)
    ctx.scale(s, s)
    if (swimmer.locked) {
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
      ctx.strokeStyle = '#0B7FA6'
      ctx.lineWidth = 3.5
      ctx.lineJoin = 'round'
      ctx.beginPath()
      ctx.moveTo(-3, -6)
      ctx.lineTo(4, 0)
      ctx.lineTo(-3, 6)
      ctx.stroke()
    }
    ctx.restore()
    if (big) speedTag(swimmer.speed, tip, y, r + 16 * s)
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

  function drawSplash(lane, x, y, age) {
    if (age <= 0) return
    // Drops fly out and stay up, so that they are in the photo.
    const out = ease(age / SPLASH)
    for (let k = 0; k < 7; k++) {
      const angle = -1.1 + k * 0.37
      const r = (8 + (18 + ((k * 13 + lane * 7) % 16)) * out) * layout.scale
      ctx.fillStyle = k % 3 ? '#fff' : GOLD
      ctx.beginPath()
      ctx.arc(x + Math.cos(angle) * r, y + Math.sin(angle) * r * 0.8, (2.5 + ((k + lane) % 3)) * layout.scale, 0, 7)
      ctx.fill()
    }
  }

  function draw(view, dt, reduced = false) {
    clock += dt
    const won = view.phase === 'won'
    const xs = view.swimmers.map((s) => s.x)
    if (!starts) starts = xs
    let fade = 1

    if (view.phase === 'swimming') {
      last = xs
      from = null
    } else if (view.phase === 'rewinding' && reduced) {
      // Fade out where they were and in at the start, instead of gliding back.
      from ??= last ?? xs
      const half = REWIND / 2
      const back = view.phaseTime >= half
      fade = Math.abs(view.phaseTime - half) / half
      xs.splice(0, LANES, ...(back ? starts : from))
    }

    // Arms and legs keep pool time, so they slow down along with the water.
    const passed = poolTime === null ? 0 : Math.max(0, Math.min(0.2, view.time - poolTime))
    poolTime = view.time
    view.swimmers.forEach((s, i) => {
      strokes[i] += (won ? dt * 0.2 : passed) * (2.5 + s.speed * 3.2)
    })
    followBand(view, dt)

    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.drawImage(still, 0, 0)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ripples(reduced)

    const lit = view.held ?? view.selected ?? null
    if (lit !== null && !won) {
      ctx.fillStyle = `rgba(18,53,91,${view.held === null ? 0.07 : 0.14})`
      const top = layout.y(lit - 0.5)
      const bottom = layout.y(lit + 0.5)
      ctx.fillRect(0, EDGE, layout.w, top - EDGE)
      ctx.fillRect(0, bottom, layout.w, layout.h - EDGE - bottom)
    }
    drawBand(view.tolerance)
    ropes()
    if (won) drawGoldLine(view.win, view.phaseTime, reduced)
    if (view.rings && !won) drawRings(view.rings)

    ctx.globalAlpha = 1
    view.swimmers.forEach((s, lane) => {
      let m = xs[lane]
      const since = won ? view.phaseTime - reachedAt(lane) : 0
      if (won) {
        const goal = view.win.a + view.win.b * lane
        const t = reduced ? 1 : ease((since + HEAD_EASE) / HEAD_EASE)
        m = view.win.xs[lane] + (goal - view.win.xs[lane]) * t
      }
      const x = layout.x(m)
      const y = layout.y(lane)
      ctx.save()
      drawWake(x, y, s.speed, reduced)
      ctx.restore()
      if (!won && view.phase === 'swimming') drawArrow(s, x, y, lit === lane)
      ctx.globalAlpha = fade
      drawSwimmer(ctx, lane, x - NOSE * layout.scale, y, layout.scale, {
        stroke: strokes[lane],
        blink: !reduced && (clock + lane * 1.37) % 4.3 < 0.12,
        happy: won && (reduced || since > -0.1),
        still: reduced,
      })
      ctx.globalAlpha = 1
      if (won && !reduced) drawSplash(lane, x, y, since)
    })

    const flash = view.phaseTime - PHOTO_AT
    if (won && !reduced && flash > 0 && flash < FLASH) {
      ctx.fillStyle = `rgba(255,255,255,${0.75 * (1 - flash / FLASH)})`
      ctx.fillRect(0, 0, layout.w, layout.h)
    }
  }

  return { resize, draw }
}
