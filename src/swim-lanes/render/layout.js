// Where things are on the canvas, in CSS pixels. Lanes run 0 to 11 from the top,
// distances run in metres from the left. One layout object lives as long as the
// canvas and is updated in place, so read it when you need it.

export const LANES = 12
export const POOL_M = 50
export const EDGE = 10 // white pool edge above lane 1 and below lane 12
export const MIN_LANE = 22
export const MAX_LANE = 68

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))

export function createLayout() {
  return {
    w: 0,
    h: 0,
    lane: 0, // lane height
    scale: 1, // swimmer size: 1 is the size in the style frames
    left: 0, // where 0 m is; leaves room for a head at the start
    ppm: 1, // pixels per metre

    // Fit the space on offer. The height it settles on is in `h`.
    resize(width, height) {
      this.w = width
      this.lane = clamp((height - EDGE * 2) / LANES, MIN_LANE, MAX_LANE)
      this.h = Math.round(this.lane * LANES + EDGE * 2)
      this.scale = Math.min(this.lane / 62, clamp(width / 490, 0.6, 1.1))
      const right = clamp(width * 0.025, 14, 40)
      this.left = Math.round(52 * this.scale + 4)
      this.ppm = (width - this.left - right) / POOL_M
    },

    x(metres) {
      return this.left + metres * this.ppm
    },
    // Middle of a lane. Takes fractions: -0.5 is the top of the water, 11.5 the bottom.
    y(lane) {
      return EDGE + (lane + 0.5) * this.lane
    },
    laneAt(y) {
      const lane = Math.floor((y - EDGE) / this.lane)
      return lane >= 0 && lane < LANES ? lane : null
    },
  }
}
