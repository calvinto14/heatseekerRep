import type { ColDef } from 'ag-grid-community'
import { airPocketStyleFromRegime, signedExposureToBackground, type HeatScale } from './heatmap'
import { fmtExposure, fmtStrike } from './formatNumber'
import { expiryColKey, type PivotRow } from './pivotTypes'

export const KING_TOOLTIP =
  'King node (Skylit): among the largest |exposure| cells on this heatmap. MMs often hold the most size there; price frequently gravitates toward these strikes near expiration (see Skylit Core Concepts).'

export function strikeColumnDef(): ColDef<PivotRow> {
  return {
    field: 'strike',
    headerName: 'Strike',
    pinned: 'left',
    width: 104,
    sortable: false,
    filter: false,
    lockPosition: true,
    suppressMovable: true,
    cellClass: 'heatseek-strike-cell',
    cellClassRules: {
      'atm-strike-pill': (p) => Boolean(p.data?.isSpotRow),
    },
    valueFormatter: (p) => (p.value != null ? fmtStrike(Number(p.value)) : ''),
  }
}

export function maxAbsPivot(rows: PivotRow[], expiries: string[]): number {
  let m = 0
  for (const row of rows) {
    for (const exp of expiries) {
      const v = row[expiryColKey(exp)]
      if (typeof v === 'number' && Number.isFinite(v)) m = Math.max(m, Math.abs(v))
    }
  }
  return m || 1
}

/**
 * Largest positive / |negative| for per-sign intensity, plus **regime** in [-1, 1] for air-pocket tint:
 * `(sumPos - sumNeg) / (sumPos + sumNeg)` over visible cells (Barney ↔ Pika).
 */
export function heatScalePivot(rows: PivotRow[], expiries: string[]): HeatScale {
  let maxPos = 0
  let maxNeg = 0
  let sumPos = 0
  let sumNeg = 0
  for (const row of rows) {
    for (const exp of expiries) {
      const v = row[expiryColKey(exp)]
      if (typeof v !== 'number' || !Number.isFinite(v)) continue
      if (v > 0) {
        maxPos = Math.max(maxPos, v)
        sumPos += v
      } else if (v < 0) {
        maxNeg = Math.max(maxNeg, -v)
        sumNeg += -v
      }
    }
  }
  const tot = sumPos + sumNeg
  const regime = tot < 1e-12 ? 0 : (sumPos - sumNeg) / tot
  return { maxPos, maxNeg, regime }
}

/** Cells tied for global max |exposure| in this table (key = `${strike}|${expiryColKey}`). */
export function kingCellKeys(rows: PivotRow[], expiries: string[]): Set<string> {
  let max = 0
  for (const row of rows) {
    for (const exp of expiries) {
      const v = row[expiryColKey(exp)]
      if (typeof v === 'number' && Number.isFinite(v)) max = Math.max(max, Math.abs(v))
    }
  }
  const out = new Set<string>()
  if (!(max > 0)) return out
  const tol = Math.max(1e-9 * max, 1e-12)
  for (const row of rows) {
    for (const exp of expiries) {
      const k = expiryColKey(exp)
      const v = row[k]
      if (typeof v === 'number' && Number.isFinite(v) && Math.abs(Math.abs(v) - max) <= tol) {
        out.add(`${row.strike}|${k}`)
      }
    }
  }
  return out
}

export function buildPivotColumnDefs(
  expiries: string[],
  heatScale: HeatScale,
  kingKeys: ReadonlySet<string> = new Set(),
): ColDef<PivotRow>[] {
  const cols: ColDef<PivotRow>[] = [strikeColumnDef()]
  for (const exp of expiries) {
    const key = expiryColKey(exp)
    cols.push({
      colId: key,
      headerName: exp,
      flex: 1,
      minWidth: 118,
      sortable: false,
      filter: false,
      lockPosition: true,
      suppressMovable: true,
      valueGetter: (p) => p.data?.[key],
      cellClass: 'heatseek-exposure-cell',
      cellClassRules: {
        'heatseek-king-cell': (p) =>
          p.data != null && kingKeys.size > 0 && kingKeys.has(`${p.data.strike}|${key}`),
      },
      valueFormatter: (p) => {
        if (p.value == null || p.data == null) return ''
        const s = fmtExposure(Number(p.value))
        return kingKeys.has(`${p.data.strike}|${key}`) ? `${s}\u00a0★` : s
      },
      tooltipValueGetter: (p) =>
        p.data != null && kingKeys.has(`${p.data.strike}|${key}`) ? KING_TOOLTIP : undefined,
      cellStyle: (p) => {
        const v = p.data?.[key]
        if (typeof v !== 'number' || !Number.isFinite(v)) {
          return airPocketStyleFromRegime(heatScale.regime)
        }
        return signedExposureToBackground(v, heatScale)
      },
    })
  }
  return cols
}
