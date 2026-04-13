/** Strike column: match Skylit-style ladder (e.g. 7055.0). */
export function fmtStrike(n: number): string {
  return n.toFixed(1)
}

/** Heat cells: Skylit-style signed dollars with K / M / B. */
export function fmtExposure(n: number): string {
  const sign = n < 0 ? '-' : ''
  const v = Math.abs(n)
  if (v >= 1e9) return `${sign}$${(v / 1e9).toFixed(2)}B`
  if (v >= 1e6) return `${sign}$${(v / 1e6).toFixed(1)}M`
  if (v >= 1e3) return `${sign}$${(v / 1e3).toFixed(1)}K`
  return `${sign}$${v.toFixed(0)}`
}

export function fmt(n: number): string {
  return n.toLocaleString(undefined, { maximumFractionDigits: 2 })
}
