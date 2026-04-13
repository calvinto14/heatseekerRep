import { aggregationConfig } from './aggregationConfig'
import type { ChainEntry, DisplayRow, ThetaContract } from './thetaTypes'

export function mergeChain(
  symbol: string,
  oi: Map<string, number>,
  greeks: Map<
    string,
    { gamma: number; vanna: number; underlyingPrice: number | null; timestamp: string | null }
  >,
): DisplayRow[] {
  const keys = new Set<string>([...oi.keys(), ...greeks.keys()])
  const { contractMultiplier, dealerSign } = aggregationConfig
  const rows: DisplayRow[] = []

  for (const key of keys) {
    const g = greeks.get(key)
    if (!g) continue
    const openInterest = oi.get(key) ?? 0
    const [expiration, strikeStr, right] = key.split('|')
    const strike = Number(strikeStr)
    const contract: ThetaContract = {
      symbol,
      expiration,
      strike,
      right,
    }
    const base: ChainEntry = {
      contract,
      openInterest,
      gamma: g.gamma,
      vanna: g.vanna,
      underlyingPrice: g.underlyingPrice,
      timestamp: g.timestamp,
    }
    const scale = dealerSign * contractMultiplier * openInterest
    rows.push({
      ...base,
      exposureGex: scale * g.gamma,
      exposureVex: scale * g.vanna,
    })
  }

  rows.sort((a, b) => {
    if (a.contract.strike !== b.contract.strike) return a.contract.strike - b.contract.strike
    return a.contract.right.localeCompare(b.contract.right)
  })
  return rows
}

export function pickDefaultExpiration(dates: string[]): string {
  if (dates.length === 0) throw new Error('No expirations returned')
  const today = new Date().toISOString().slice(0, 10)
  const future = dates.filter((d) => d >= today)
  const pool = future.length > 0 ? future : dates
  return pool.sort()[0]!
}
