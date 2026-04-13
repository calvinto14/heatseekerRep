import { expiryColKey, type PivotRow } from './pivotTypes'

const EPS = 1e-10

export type ConfluenceGridStats = {
  medianAbsGex: number
  medianAbsVex: number
  p90AbsGex: number
  p90AbsVex: number
}

export type ConfluenceAnalysis = {
  letter: 'A' | 'C' | '—'
  dualTopTier: boolean
  tooltipLines: string[]
}

function sortedAbsNonZero(rows: PivotRow[], expiries: string[]): number[] {
  const vals: number[] = []
  for (const row of rows) {
    for (const exp of expiries) {
      const v = row[expiryColKey(exp)]
      if (typeof v === 'number' && Number.isFinite(v) && v !== 0) vals.push(Math.abs(v))
    }
  }
  return vals.sort((a, b) => a - b)
}

function percentileLinear(sortedAsc: number[], p: number): number {
  if (sortedAsc.length === 0) return 0
  if (sortedAsc.length === 1) return sortedAsc[0]!
  const rank = (sortedAsc.length - 1) * p
  const lo = Math.floor(rank)
  const hi = Math.ceil(rank)
  if (lo === hi) return sortedAsc[lo]!
  const w = rank - lo
  return sortedAsc[lo]! * (1 - w) + sortedAsc[hi]! * w
}

function medianSorted(sortedAsc: number[]): number {
  if (sortedAsc.length === 0) return 0
  const mid = Math.floor(sortedAsc.length / 2)
  if (sortedAsc.length % 2) return sortedAsc[mid]!
  return (sortedAsc[mid - 1]! + sortedAsc[mid]!) / 2
}

export function computeConfluenceGridStats(
  gexRows: PivotRow[],
  vexRows: PivotRow[],
  expiries: string[],
): ConfluenceGridStats {
  const gAbs = sortedAbsNonZero(gexRows, expiries)
  const vAbs = sortedAbsNonZero(vexRows, expiries)
  return {
    medianAbsGex: medianSorted(gAbs),
    medianAbsVex: medianSorted(vAbs),
    p90AbsGex: percentileLinear(gAbs, 0.9),
    p90AbsVex: percentileLinear(vAbs, 0.9),
  }
}

export function vexRowByStrike(vexRows: PivotRow[]): Map<number, PivotRow> {
  const m = new Map<number, PivotRow>()
  for (const r of vexRows) m.set(r.strike, r)
  return m
}

/** Top ~10% |G| and top ~10% |V| in the same cell (soft dual-king). */
export function dualTopTierKeys(
  gexRows: PivotRow[],
  vexByStrike: Map<number, PivotRow>,
  expiries: string[],
  stats: ConfluenceGridStats,
): Set<string> {
  const out = new Set<string>()
  const gTh = stats.p90AbsGex
  const vTh = stats.p90AbsVex
  if (gTh <= 0 || vTh <= 0) return out

  for (const row of gexRows) {
    const vx = vexByStrike.get(row.strike)
    if (!vx) continue
    for (const exp of expiries) {
      const k = expiryColKey(exp)
      const g = row[k]
      const v = vx[k]
      if (typeof g !== 'number' || !Number.isFinite(g)) continue
      if (typeof v !== 'number' || !Number.isFinite(v)) continue
      const ag = Math.abs(g)
      const av = Math.abs(v)
      if (ag >= gTh && av >= vTh) out.add(`${row.strike}|${k}`)
    }
  }
  return out
}

export function analyzeConfluence(
  g: number,
  v: number,
  stats: ConfluenceGridStats,
  isDualTopTier: boolean,
): ConfluenceAnalysis {
  const lines: string[] = []

  if (!Number.isFinite(g) || !Number.isFinite(v)) {
    lines.push('Missing GEX or VEX for this cell.')
    return { letter: '—', dualTopTier: false, tooltipLines: lines }
  }

  const ag = Math.abs(g)
  const av = Math.abs(v)
  const matG = stats.medianAbsGex <= EPS ? ag > EPS : ag >= stats.medianAbsGex
  const matV = stats.medianAbsVex <= EPS ? av > EPS : av >= stats.medianAbsVex
  const dualMaterial = matG && matV

  let letter: 'A' | 'C' | '—' = '—'

  if (g === 0 && v === 0) {
    lines.push('Zero GEX and VEX here.')
    return { letter: '—', dualTopTier: isDualTopTier, tooltipLines: lines }
  }

  if (dualMaterial && g * v < 0) {
    letter = 'C'
    lines.push(
      'Conflict: opposite signs with both at or above median |exposure| in this view—mixed dealer story, chop risk.',
    )
  } else if (dualMaterial && g * v > 0) {
    letter = 'A'
    lines.push('Aligned: same sign; both at or above median |exposure|—confirmation across gamma and vanna.')
  } else {
    lines.push(
      'Neutral: at least one side is small vs this grid’s median |Gex| or |Vex|—weaker dual read.',
    )
  }

  const ratio = av < EPS ? Infinity : ag / av
  if (ratio > 2) lines.push('Dominance: G-led (|Gex| ≫ |Vex|).')
  else if (ratio < 0.5) lines.push('Dominance: V-led (|Vex| ≫ |Gex|).')
  else lines.push('Dominance: balanced |Gex| vs |Vex|.')

  if (isDualTopTier) {
    lines.push('Dual top tier: |Gex| and |Vex| both in top ~10% of this view—key confluence level.')
  }

  return { letter, dualTopTier: isDualTopTier, tooltipLines: lines }
}

export function blendedRegime(regG: number, regV: number): number {
  return Math.max(-1, Math.min(1, (regG + regV) / 2))
}
