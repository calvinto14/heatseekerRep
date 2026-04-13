/** SPX ±500 ≈ 9.1% of ~5500 spot; widened vs ±400 so more strikes appear in the pivot. */
export const REFERENCE_SPX_FOR_BAND = 5500
export const SPX_BAND_POINTS = 500

export function strikeBandDollars(spot: number): number {
  if (!Number.isFinite(spot) || spot <= 0) return SPX_BAND_POINTS
  return spot * (SPX_BAND_POINTS / REFERENCE_SPX_FOR_BAND)
}

export function strikeStepForTicker(ticker: string): number {
  const t = ticker.toUpperCase()
  if (t === 'SPX' || t === 'SPXW') return 5
  return 1
}

/**
 * Theta `strike_range`: strikes above & below spot (+ ATM). Sized from dollar band / strike step.
 */
export function thetaStrikeRangeParam(ticker: string, spot: number): number {
  const band = strikeBandDollars(spot)
  const step = strikeStepForTicker(ticker)
  return Math.min(200, Math.max(28, Math.ceil(band / step)))
}
