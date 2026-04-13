import type { ColDef, ColGroupDef } from 'ag-grid-community'
import { analyzeConfluence, blendedRegime, type ConfluenceGridStats } from './confluenceSignals'
import { airPocketStyleFromRegime, signedExposureToBackground, type HeatScale } from './heatmap'
import { fmtExposure } from './formatNumber'
import { expiryColKey, type PivotRow } from './pivotTypes'
import { KING_TOOLTIP, strikeColumnDef } from './pivotColumns'

const DUAL_TIER_TOOLTIP =
  'Dual top tier: |Gex| and |Vex| both in the top ~10% of this view—watch for confluence at this strike/expiry.'

function cellKey(strike: number, expiryKey: string): string {
  return `${strike}|${expiryKey}`
}

function exposureTooltip(
  strikeKey: string,
  kingKeys: ReadonlySet<string>,
  dualKeys: ReadonlySet<string>,
): string | undefined {
  const parts: string[] = []
  if (kingKeys.has(strikeKey)) parts.push(KING_TOOLTIP)
  if (dualKeys.has(strikeKey)) parts.push(DUAL_TIER_TOOLTIP)
  if (parts.length === 0) return undefined
  return parts.join('\n\n')
}

export function buildConfluenceColumnDefs(
  expiries: string[],
  scaleGex: HeatScale,
  scaleVex: HeatScale,
  kingGex: ReadonlySet<string>,
  kingVex: ReadonlySet<string>,
  vexByStrike: Map<number, PivotRow>,
  stats: ConfluenceGridStats,
  dualTopTierKeys: ReadonlySet<string>,
): (ColDef<PivotRow> | ColGroupDef<PivotRow>)[] {
  const out: (ColDef<PivotRow> | ColGroupDef<PivotRow>)[] = [strikeColumnDef()]

  for (const exp of expiries) {
    const key = expiryColKey(exp)
    const gexCol: ColDef<PivotRow> = {
      colId: `conf-gex-${key}`,
      headerName: 'GEX',
      flex: 1,
      minWidth: 96,
      sortable: false,
      filter: false,
      lockPosition: true,
      suppressMovable: true,
      valueGetter: (p) => p.data?.[key],
      cellClass: 'heatseek-exposure-cell',
      cellClassRules: {
        'heatseek-king-cell': (p) =>
          p.data != null && kingGex.size > 0 && kingGex.has(cellKey(p.data.strike, key)),
        'heatseek-dual-tier-cell': (p) =>
          p.data != null && dualTopTierKeys.has(cellKey(p.data.strike, key)),
      },
      valueFormatter: (p) => {
        if (p.value == null || p.data == null) return ''
        const sk = cellKey(p.data.strike, key)
        const s = fmtExposure(Number(p.value))
        const king = kingGex.has(sk)
        const dual = dualTopTierKeys.has(sk)
        let t = s
        if (king) t += '\u00a0★'
        if (dual) t += '\u00a0✦'
        return t
      },
      tooltipValueGetter: (p) =>
        p.data != null ? exposureTooltip(cellKey(p.data.strike, key), kingGex, dualTopTierKeys) : undefined,
      cellStyle: (p) => {
        const v = p.data?.[key]
        if (typeof v !== 'number' || !Number.isFinite(v)) {
          return airPocketStyleFromRegime(scaleGex.regime)
        }
        return signedExposureToBackground(v, scaleGex)
      },
    }

    const vexCol: ColDef<PivotRow> = {
      colId: `conf-vex-${key}`,
      headerName: 'VEX',
      flex: 1,
      minWidth: 96,
      sortable: false,
      filter: false,
      lockPosition: true,
      suppressMovable: true,
      valueGetter: (p) => {
        const st = p.data?.strike
        if (st == null) return undefined
        return vexByStrike.get(st)?.[key]
      },
      cellClass: 'heatseek-exposure-cell',
      cellClassRules: {
        'heatseek-king-cell': (p) =>
          p.data != null && kingVex.size > 0 && kingVex.has(cellKey(p.data.strike, key)),
        'heatseek-dual-tier-cell': (p) =>
          p.data != null && dualTopTierKeys.has(cellKey(p.data.strike, key)),
      },
      valueFormatter: (p) => {
        if (p.value == null || p.data == null) return ''
        const sk = cellKey(p.data.strike, key)
        const s = fmtExposure(Number(p.value))
        const king = kingVex.has(sk)
        const dual = dualTopTierKeys.has(sk)
        let t = s
        if (king) t += '\u00a0★'
        if (dual) t += '\u00a0✦'
        return t
      },
      tooltipValueGetter: (p) =>
        p.data != null ? exposureTooltip(cellKey(p.data.strike, key), kingVex, dualTopTierKeys) : undefined,
      cellStyle: (p) => {
        const st = p.data?.strike
        if (st == null) return airPocketStyleFromRegime(scaleVex.regime)
        const v = vexByStrike.get(st)?.[key]
        if (typeof v !== 'number' || !Number.isFinite(v)) {
          return airPocketStyleFromRegime(scaleVex.regime)
        }
        return signedExposureToBackground(v, scaleVex)
      },
    }

    const deltaCol: ColDef<PivotRow> = {
      colId: `conf-delta-${key}`,
      headerName: 'Δ',
      width: 56,
      maxWidth: 64,
      sortable: false,
      filter: false,
      lockPosition: true,
      suppressMovable: true,
      cellClass: 'heatseek-confluence-delta-cell',
      valueGetter: (p) => {
        const row = p.data
        if (row == null) return undefined
        const g = row[key]
        const vx = vexByStrike.get(row.strike)?.[key]
        if (typeof g !== 'number' || !Number.isFinite(g)) return undefined
        if (typeof vx !== 'number' || !Number.isFinite(vx)) return undefined
        const sk = cellKey(row.strike, key)
        return analyzeConfluence(g, vx, stats, dualTopTierKeys.has(sk)).letter
      },
      tooltipValueGetter: (p) => {
        const row = p.data
        if (row == null) return undefined
        const g = row[key]
        const vx = vexByStrike.get(row.strike)?.[key]
        if (typeof g !== 'number' || !Number.isFinite(g)) return 'Missing GEX.'
        if (typeof vx !== 'number' || !Number.isFinite(vx)) return 'Missing VEX.'
        const sk = cellKey(row.strike, key)
        const a = analyzeConfluence(g, vx, stats, dualTopTierKeys.has(sk))
        return [`GEX ${fmtExposure(g)} · VEX ${fmtExposure(vx)}`, ...a.tooltipLines].join('\n')
      },
      cellClassRules: {
        'heatseek-confluence-a': (p) => p.value === 'A',
        'heatseek-confluence-c': (p) => p.value === 'C',
        'heatseek-confluence-dash': (p) => p.value === '—',
      },
      cellStyle: () => airPocketStyleFromRegime(blendedRegime(scaleGex.regime, scaleVex.regime)),
    }

    out.push({
      headerName: exp,
      marryChildren: true,
      children: [gexCol, vexCol, deltaCol],
    })
  }

  return out
}
