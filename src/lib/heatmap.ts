/**
 * Skylit HeatSeeker-style signed heat (Barney ↔ Pika gradient):
 * - Negative ramp: navy → purple; positive: green → yellow.
 * - **Air / faded cells** sit on a **regime-tinted base**: when the visible book skews negative
 *   (Barney), air shifts purple-grey; when it skews positive (Pika), air shifts green-teal-grey;
 *   balanced books use the neutral sampled from Skylit terminal-preview (`#3e6889`).
 * - Intensity: separate `maxPos` / `maxNeg` per table; low-|value| blends from regime-air into ramps.
 *
 * **Why similar $ values can look different vs Skylit screenshots:** we rescale each view using
 * this grid’s own max positive / max negative; Skylit may use different buckets, per-column max,
 * DEX context (Trinity), or a slightly different exposure definition. Compare shapes and sign, not
 * only hex against a still image.
 */

export type HeatScale = { maxPos: number; maxNeg: number; regime: number }

/** Skylit terminal-preview sampled neutral (heatmap body). */
const NEUTRAL_AIR = [62, 104, 137] as const

/** Regime: Barney-leaning air (muted purple slate). */
const BARNEY_AIR = [72, 54, 102] as const

/** Regime: Pika-leaning air (muted green-teal slate). */
const PIKA_AIR = [44, 86, 78] as const

function lerp(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t)
}

function lerpRgb(
  from: readonly [number, number, number],
  to: readonly [number, number, number],
  t: number,
): [number, number, number] {
  return [
    lerp(from[0], to[0], t),
    lerp(from[1], to[1], t),
    lerp(from[2], to[2], t),
  ]
}

/**
 * `regime` in [-1, 1]: -1 = all magnitude in negatives, +1 = all in positives, 0 = balanced.
 * Air RGB walks Barney → neutral → Pika.
 */
export function regimeAirRgb(regime: number): [number, number, number] {
  const t = Math.max(-1, Math.min(1, regime))
  const u = (t + 1) / 2
  if (u <= 0.5) {
    return lerpRgb(BARNEY_AIR, NEUTRAL_AIR, u / 0.5)
  }
  return lerpRgb(NEUTRAL_AIR, PIKA_AIR, (u - 0.5) / 0.5)
}

export function regimeAirHex(regime: number): string {
  const [r, g, b] = regimeAirRgb(regime)
  const toHex = (n: number) => n.toString(16).padStart(2, '0')
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`
}

export function airPocketStyleFromRegime(regime: number): {
  backgroundColor: string
  color: string
} {
  const [r, g, b] = regimeAirRgb(regime)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  const color = luminance > 0.55 ? '#0a0a0a' : '#dfe8f0'
  return { backgroundColor: `rgb(${r},${g},${b})`, color }
}

/** Slightly lifts mid-range contrast; tails still saturate at t=1. */
function intensityCurve(t: number): number {
  return Math.min(1, Math.pow(Math.max(0, t), 0.88))
}

const AIR_BLEND_FRACTION = 0.22

function rgbToStyle(r: number, g: number, b: number): { backgroundColor: string; color: string } {
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  const color = luminance > 0.55 ? '#0a0a0a' : '#f4f4f5'
  return { backgroundColor: `rgb(${r},${g},${b})`, color }
}

export function signedExposureToBackground(
  value: number,
  scale: HeatScale,
): { backgroundColor: string; color: string } {
  const air = regimeAirRgb(scale.regime)

  if (value === 0 || !Number.isFinite(value)) {
    return airPocketStyleFromRegime(scale.regime)
  }

  const denom =
    value > 0 ? Math.max(scale.maxPos, 1e-12) : Math.max(scale.maxNeg, 1e-12)
  const t = intensityCurve(Math.min(1, Math.abs(value) / denom))

  const posLo = [22, 101, 52] as const
  const posHi = [234, 179, 8] as const
  const negLo = [30, 27, 75] as const
  const negHi = [123, 44, 191] as const

  let rgb: [number, number, number]
  const w = AIR_BLEND_FRACTION

  if (value > 0) {
    if (t < w) {
      rgb = lerpRgb(air, posLo, t / w)
    } else {
      const u = (t - w) / (1 - w)
      rgb = lerpRgb(posLo, posHi, u)
    }
  } else {
    if (t < w) {
      rgb = lerpRgb(air, negLo, t / w)
    } else {
      const u = (t - w) / (1 - w)
      rgb = lerpRgb(negLo, negHi, u)
    }
  }

  return rgbToStyle(rgb[0], rgb[1], rgb[2])
}

export function maxAbs(values: number[]): number {
  let m = 0
  for (const v of values) m = Math.max(m, Math.abs(v))
  return m || 1
}
