// One boat seen from above, drawn in code: a sailing boat, a little tug or a day boat with an awning.
// The tip of the bow is NOSE to the right of the origin. That tip is the boat's true position.

export const NOSE = 36
export const STERN = 55 // how far the wake starts behind the origin

const HULLS = ['#E57F6F', '#FFF9EE', '#7DB58C', '#8F7FC4', '#F2A9B8', '#35557A']
const INK = '#23415F'
const GOLD = '#FFC93C'
const CREAM = '#FFF9EE'
const WOOD = '#E9C79A'
const GRAIN = '#CDA273'

const paths = new Map()
const path = (d) => {
  if (!paths.has(d)) paths.set(d, new Path2D(d))
  return paths.get(d)
}

// look: { pace: 0 to 1, flag: 0 to 1 (raised on a win), bob: radians, still }
export function drawBoat(ctx, lane, px, py, scale, look) {
  const kind = (lane + Math.floor(lane / 6)) % 3
  const hull = HULLS[lane % 6]
  const white = lane % 6 === 1 // a cream boat needs coloured trim to show up
  const trim = white ? '#E57F6F' : CREAM
  const soft = white ? '#7DB58C' : hull

  const fill = (shape, color) => {
    ctx.fillStyle = color
    ctx.fill(typeof shape === 'string' ? path(shape) : shape)
  }
  const line = (shape, color, width) => {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke(typeof shape === 'string' ? path(shape) : shape)
  }
  const oval = (x, y, r, color) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  const box = (x, y, w, h, r, color) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
    ctx.fill()
  }
  const faint = (alpha, draw) => {
    const before = ctx.globalAlpha
    ctx.globalAlpha = before * alpha
    draw()
    ctx.globalAlpha = before
  }

  ctx.save()
  ctx.translate(px, py + (look.still ? 0 : Math.sin(look.bob) * 0.8 * scale))
  ctx.scale(scale, scale)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  // shadow, then a hull with a clear point at the bow and a round stern
  faint(0.16, () => fill('M36 5 Q14 -16 -20 -17 Q-52 -17 -56 -9 L-56 17 Q-52 25 -20 25 Q14 24 36 5Z', INK))
  fill('M36 0 Q14 -20 -20 -20.5 Q-52 -20.5 -57 -11 Q-59 0 -57 11 Q-52 20.5 -20 20.5 Q14 20 36 0Z', hull)
  line('M29 0 Q11 -16 -20 -17 Q-49 -17 -53.5 -9.5 Q-55 0 -53.5 9.5 Q-49 17 -20 17 Q11 16 29 0Z', trim, 2.4)
  fill('M25 0 Q9 -13.5 -20 -14.5 Q-47 -14.5 -51 -8.5 Q-52.5 0 -51 8.5 Q-47 14.5 -20 14.5 Q9 13.5 25 0Z', WOOD)
  faint(0.6, () => line('M-50 -5 H15 M-50 5 H15', GRAIN, 1.4))

  if (kind === 0) {
    // a sail that fills with speed; its shape changes all the time, so these paths are not kept
    const b = 6 + look.pace * 15
    faint(0.15, () => fill(new Path2D(`M-10 -21 Q${b + 6} 4 -10 29 Q-4 4 -10 -21Z`), INK))
    fill(new Path2D(`M-9 -26 C${b + 4} -17 ${b + 4} 17 -9 26 Q-3 0 -9 -26Z`), CREAM)
    fill(new Path2D(`M-6.6 -10 Q${b * 0.4} -11 ${b * 0.72} -11 Q${b * 0.98 + 0.6} 0 ${b * 0.72} 11 Q${b * 0.4} 11 -6.6 10 Q-5.5 0 -6.6 -10Z`), soft)
    oval(-8, 0, 3, GRAIN)
  } else if (kind === 1) {
    box(-12, -11, 25, 22, 8, CREAM)
    box(5, -7, 5, 14, 2.5, '#9FD3DA')
    oval(-4, 0, 5.6, soft)
    oval(-4, 0, 3, INK)
  } else {
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(-13, -13, 26, 26, 6)
    ctx.clip()
    ctx.fillStyle = CREAM
    ctx.fillRect(-13, -13, 26, 26)
    ctx.fillStyle = soft
    for (let k = 0; k < 3; k++) ctx.fillRect(-13 + k * 10.4, -13, 5.2, 26)
    ctx.restore()
  }

  // lane number on a round hatch
  oval(-33, 0, 13, CREAM)
  ctx.fillStyle = INK
  ctx.font = '800 16px Inter, system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(lane + 1, -33, 1)

  if (look.flag > 0) {
    const h = 27 * look.flag
    line(new Path2D(`M-14 2 V${2 - h}`), INK, 2.4)
    faint(Math.min(1, look.flag * 2), () => fill(new Path2D(`M-14 ${1 - h} Q-3 ${1 - h} 9 ${7 - h} Q-3 ${11 - h} -14 ${14 - h}Z`), GOLD))
  }
  ctx.restore()
}
