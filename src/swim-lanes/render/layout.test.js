import test from 'node:test'
import assert from 'node:assert/strict'
import { createLayout, EDGE, LANES } from './layout.js'

for (const [w, h] of [[1280, 620], [390, 640], [844, 200], [2560, 1300]]) {
  test(`layout fits ${w}x${h}`, () => {
    const l = createLayout()
    l.resize(w, h)
    for (let i = 0; i < LANES; i++) assert.equal(l.laneAt(l.y(i)), i)
    assert.equal(l.laneAt(EDGE - 1), null)
    assert.equal(l.laneAt(l.h - EDGE + 1), null)
    assert.ok(l.x(0) > 0 && l.x(50) < w)
    assert.ok(Math.abs(l.y(11.5) - (l.h - EDGE)) < 1)
  })
}
