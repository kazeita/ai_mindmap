// One swimmer, drawn in code: big head, round face, chubby limbs, patterned suit.
// Drawn around an origin inside the head; the front of the cap is NOSE to the right of it.

export const NOSE = 36
const HEAD_X = 12 // middle of the head
export const HEAD_R = 24

const CAPS = ['#F2553D', '#FFFFFF', '#FFC93C', '#7B4DD8', '#FF8FB1', '#12355B']
const SKINS = [
  ['#F3C6A0', '#DDA57C'],
  ['#9A6240', '#7A4A2C'],
  ['#D9A074', '#BE8457'],
  ['#7D4E33', '#5E3823'],
  ['#E8B48C', '#CE9468'],
  ['#B67B50', '#9A6340'],
]
const HAIR = ['#3B2417', '#E8B04A', '#1F1A1A', '#2B1B14', '#B5532A', '#5A3825']
const SUITS = ['#FFC93C', '#F2553D', '#7B4DD8', '#FF8FB1', '#22C7A0', '#F2553D']
const INK = '#1C1010'

const paths = new Map()
const path = (d) => {
  if (!paths.has(d)) paths.set(d, new Path2D(d))
  return paths.get(d)
}

// look: { stroke: arm and leg cycle in radians, blink, happy, still }
export function drawSwimmer(ctx, lane, px, py, scale, look) {
  const [skin, shade] = SKINS[(lane * 5 + 1) % 6]
  const cap = CAPS[lane % 6]
  const hair = HAIR[(lane * 7 + 2) % 6]
  const suit = SUITS[lane % 6]
  const style = lane % 4
  const beat = look.still ? 0 : Math.sin(look.stroke)
  const kick = look.still ? 0 : Math.sin(look.stroke * 2) * 3

  const fill = (d, color) => {
    ctx.fillStyle = color
    ctx.fill(path(d))
  }
  const line = (d, color, width) => {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke(path(d))
  }
  const oval = (x, y, rx, ry, color, alpha = 1, turn = 0) => {
    ctx.globalAlpha *= alpha
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.ellipse(x, y, rx, ry, turn, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha /= alpha
  }
  const at = (x, y, turn, draw) => {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(turn)
    draw()
    ctx.restore()
  }

  ctx.save()
  ctx.translate(px, py + beat * 0.8 * scale)
  ctx.scale(scale, scale)
  ctx.lineCap = 'round'

  oval(-22, 4, 42, 20, '#fff', 0.35)

  // legs, kicking in turn
  const up = lane % 2 ? 1 : -1
  at(-38, -7, 0, () => {
    ctx.strokeStyle = skin
    ctx.lineWidth = 13
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(-20, -2 + up * 3 + kick)
    ctx.moveTo(0, 15)
    ctx.lineTo(-18, 17 + up * 3 - kick)
    ctx.stroke()
  })

  // far arm
  at(-14, -12, beat * 0.3, () => line('M0 0 Q-8 -12 -18 -9', skin, 11))

  // round body in a striped or spotted suit
  oval(-24, 1, 25, 18, suit)
  if (lane % 2) {
    ctx.globalAlpha *= 0.6
    line('M-33 -15.5 Q-26 1 -33 17.5 M-22 -17 Q-15 1 -22 18.5', '#fff', 4)
    ctx.globalAlpha /= 0.6
  } else {
    for (const [x, y] of [[-34, -5], [-25, 5], [-36, 8], [-23, -9]]) oval(x, y, 2.6, 2.6, '#fff', 0.7)
  }

  // hair behind the head: two buns, or a ponytail that sways
  if (style === 0) {
    oval(-10, -15, 8, 8, hair)
    oval(-13, 13, 8, 8, hair)
  }
  if (style === 1) at(-8, 6, beat * 0.12, () => fill('M0 -2 Q-18 -4 -22 8 Q-8 14 2 8Z', hair))

  // head and ear
  oval(HEAD_X, 0, HEAD_R, HEAD_R, skin)
  oval(-8, 7, 5.5, 5.5, skin)
  oval(-8, 7, 2.6, 2.6, '#E86A5C', 0.45)
  if (style > 1) fill('M-11 3 Q0 11 6 -1 Q18 7 34 -4 L30 -10 L-8 -10Z', hair)

  // cap with the lane number
  fill('M-12 2 A24 24 0 0 1 35.5 -4 Q12 -9 -12 2Z', cap)
  ctx.globalAlpha *= 0.25
  line('M-12 2 Q12 -9 35.5 -4', '#12355B', 2.5)
  ctx.globalAlpha /= 0.25
  oval(0, -15, 5, 2.6, '#fff', 0.45, -0.61)
  ctx.fillStyle = ['#FFFFFF', '#FFC93C', '#FF8FB1'].includes(cap) ? '#12355B' : '#fff'
  ctx.font = '800 14.5px Inter, system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(lane + 1, 13, -8.5)

  // face
  const open = (x) => {
    oval(x, 4.5, 3.3, look.blink ? 0.8 : 4.2, INK)
    if (!look.blink) oval(x + 1.1, 2.9, 1.5, 1.5, '#fff')
  }
  const smiling = (x) => at(x, 6, 0, () => line('M-4 0 q4 -6 8 0', INK, 2.6))
  const wink = !look.happy && lane % 5 === 3
  ;(look.happy ? smiling : open)(11)
  ;(look.happy || wink ? smiling : open)(27)
  oval(5, 11, 4, 2.7, '#F2553D', 0.5)
  oval(31, 11, 3.4, 2.7, '#F2553D', 0.5)
  if (look.happy || lane % 3 === 0) {
    fill('M14 10.5 h10 a5 6 0 0 1 -10 0Z', '#8E2A2A')
    fill('M16.5 15 q2.5 -2 5 0 q-2.5 2.5 -5 0Z', '#FF8FB1')
  } else if (lane % 3 === 1) line('M14.5 10.5 q4.5 5 9 0', INK, 2.4)
  else oval(19, 12.5, 2.6, 3.2, '#8E2A2A')

  // near arm, paddling
  at(-14, 17, beat * 0.16, () => {
    line('M0 0 Q14 10 29 8', shade, 12.5)
    line('M0 1 Q14 11 29 9', skin, 10)
  })
  if (!look.happy && !look.still) {
    oval(35, 20 - beat * 2, 3, 3, '#fff')
    oval(40, 14 - beat * 3, 2, 2, '#fff')
  }
  ctx.restore()
}
