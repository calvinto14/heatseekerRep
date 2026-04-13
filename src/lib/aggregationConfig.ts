/**
 * Tune to match your dealer-sign / notional assumptions.
 * Skylit does not publish exact formulas; defaults are transparent.
 */
export const aggregationConfig = {
  contractMultiplier: 100,
  /** Applied before OI × multiplier. -1 ≈ common retail GEX flip. */
  dealerSign: -1 as -1 | 1,
}
