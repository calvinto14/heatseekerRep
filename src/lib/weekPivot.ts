import { listExpirations, snapshotOpenInterest, snapshotSecondOrderGreeks } from './thetaClient'
import { mergeChain } from './buildChain'
import type { DisplayRow } from './thetaTypes'
import {
  fallbackNextExpiries,
  filterExpiriesInCurrentWeek,
  todayISODateNY,
} from './weekExpirations'
import { REFERENCE_SPX_FOR_BAND, strikeBandDollars, thetaStrikeRangeParam } from './strikeBand'
import { expiryColKey, type PivotRow } from './pivotTypes'

function sumByStrike(rows: DisplayRow[], strike: number): { gex: number; vex: number } {
  let gex = 0
  let vex = 0
  for (const r of rows) {
    if (r.contract.strike !== strike) continue
    gex += r.exposureGex
    vex += r.exposureVex
  }
  return { gex, vex }
}

function collectSpot(rows: DisplayRow[]): number | null {
  for (const r of rows) {
    if (r.underlyingPrice != null && Number.isFinite(r.underlyingPrice)) {
      return r.underlyingPrice
    }
  }
  return null
}

async function pullOne(
  ticker: string,
  expiration: string,
  sr: number,
): Promise<{ expiration: string; merged: DisplayRow[] }> {
  try {
    const [oi, gr] = await Promise.all([
      snapshotOpenInterest(ticker, expiration, String(sr)),
      snapshotSecondOrderGreeks(ticker, expiration, String(sr)),
    ])
    return { expiration, merged: mergeChain(ticker, oi, gr) }
  } catch {
    return { expiration, merged: [] }
  }
}

export type WeekPivotResult = {
  weekExpiries: string[]
  spot: number | null
  gexRows: PivotRow[]
  vexRows: PivotRow[]
  strikeBand: number
  thetaStrikeRange: number
}

/**
 * Load expiries for the heatmap: current ISO week (NY) that are still **on or after today** (NY),
 * so expired dates (e.g. Mon–Fri of the same week on Sunday) are not requested. If none remain,
 * use the next several listed expirations (typically the upcoming week’s series).
 */
export async function loadWeekPivot(ticker: string): Promise<WeekPivotResult> {
  const all = await listExpirations(ticker)
  const sorted = [...all].sort()
  const today = todayISODateNY()
  let week = filterExpiriesInCurrentWeek(sorted).filter((d) => d >= today)
  if (week.length === 0) {
    week = fallbackNextExpiries(sorted, 5)
  }
  if (week.length === 0) {
    return {
      weekExpiries: [],
      spot: null,
      gexRows: [],
      vexRows: [],
      strikeBand: strikeBandDollars(REFERENCE_SPX_FOR_BAND),
      thetaStrikeRange: 80,
    }
  }

  const provisionalSr = 80
  const firstPull = await Promise.all(week.map((expiration) => pullOne(ticker, expiration, provisionalSr)))

  let spot: number | null = null
  for (const p of firstPull) {
    spot = collectSpot(p.merged)
    if (spot != null) break
  }

  const sr = thetaStrikeRangeParam(ticker, spot ?? REFERENCE_SPX_FOR_BAND)
  const band = strikeBandDollars(spot ?? REFERENCE_SPX_FOR_BAND)

  const pulls =
    provisionalSr === sr
      ? firstPull
      : await Promise.all(week.map((expiration) => pullOne(ticker, expiration, sr)))

  for (const p of pulls) {
    const s = collectSpot(p.merged)
    if (s != null) {
      spot = s
      break
    }
  }

  const strikeSet = new Set<number>()
  const byExp = new Map<string, DisplayRow[]>()
  for (const p of pulls) {
    byExp.set(p.expiration, p.merged)
    for (const r of p.merged) {
      if (spot == null || Math.abs(r.contract.strike - spot) <= band) {
        strikeSet.add(r.contract.strike)
      }
    }
  }

  if (strikeSet.size === 0 && spot != null) {
    for (const p of pulls) {
      for (const r of p.merged) strikeSet.add(r.contract.strike)
    }
  }

  const strikes = [...strikeSet].sort((a, b) => b - a)
  let atmStrike: number | null = null
  if (spot != null && strikes.length > 0) {
    atmStrike = strikes.reduce((best, s) => (Math.abs(s - spot!) < Math.abs(best - spot!) ? s : best), strikes[0])
  }

  const gexRows: PivotRow[] = []
  const vexRows: PivotRow[] = []

  for (const strike of strikes) {
    const gRow: PivotRow = { strike, isSpotRow: atmStrike != null && strike === atmStrike }
    const vRow: PivotRow = { strike, isSpotRow: atmStrike != null && strike === atmStrike }
    for (const exp of week) {
      const merged = byExp.get(exp) ?? []
      const { gex, vex } = sumByStrike(merged, strike)
      const key = expiryColKey(exp)
      gRow[key] = gex
      vRow[key] = vex
    }
    gexRows.push(gRow)
    vexRows.push(vRow)
  }

  return {
    weekExpiries: week,
    spot,
    gexRows,
    vexRows,
    strikeBand: band,
    thetaStrikeRange: sr,
  }
}
