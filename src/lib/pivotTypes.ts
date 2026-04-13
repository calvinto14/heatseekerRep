export type PivotRow = {
  strike: number
  /** True for the listed strike closest to spot (ATM row). */
  isSpotRow: boolean
  [key: string]: number | boolean | undefined
}

export function expiryColKey(expiration: string): string {
  return `exp_${expiration.replace(/-/g, '_')}`
}
