import { useCallback, useEffect, useMemo, useState } from 'react'
import { AgGridReact } from 'ag-grid-react'
import { ModuleRegistry, AllCommunityModule } from 'ag-grid-community'
import { loadWeekPivot } from './lib/weekPivot'
import type { PivotRow } from './lib/pivotTypes'
import { regimeAirHex } from './lib/heatmap'
import { buildConfluenceColumnDefs } from './lib/confluenceColumns'
import { blendedRegime, computeConfluenceGridStats, dualTopTierKeys, vexRowByStrike } from './lib/confluenceSignals'
import { buildPivotColumnDefs, heatScalePivot, kingCellKeys } from './lib/pivotColumns'
import './App.css'

ModuleRegistry.registerModules([AllCommunityModule])

const TICKERS = ['SPX', 'SPXW', 'QQQ', 'SPY'] as const
const REFRESH_MS = 15_000

type ExposureTab = 'gex' | 'vex' | 'confluence'

export default function App() {
  const [ticker, setTicker] = useState<string>('SPY')
  const [exposureTab, setExposureTab] = useState<ExposureTab>('gex')
  const [weekExpiries, setWeekExpiries] = useState<string[]>([])
  const [spot, setSpot] = useState<number | null>(null)
  const [strikeBand, setStrikeBand] = useState<number>(0)
  const [thetaSr, setThetaSr] = useState<number>(0)
  const [gexRows, setGexRows] = useState<PivotRow[]>([])
  const [vexRows, setVexRows] = useState<PivotRow[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lastFetch, setLastFetch] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const r = await loadWeekPivot(ticker)
      setWeekExpiries(r.weekExpiries)
      setSpot(r.spot)
      setStrikeBand(r.strikeBand)
      setThetaSr(r.thetaStrikeRange)
      setGexRows(r.gexRows)
      setVexRows(r.vexRows)
      setLastFetch(new Date().toISOString())
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      setGexRows([])
      setVexRows([])
      setWeekExpiries([])
    } finally {
      setLoading(false)
    }
  }, [ticker])

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    const id = window.setInterval(() => void refresh(), REFRESH_MS)
    return () => window.clearInterval(id)
  }, [refresh])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.ctrlKey && !e.metaKey) return
      const k = e.key.toLowerCase()
      if (k === 'g') {
        e.preventDefault()
        setExposureTab('gex')
      }
      if (k === 'v') {
        e.preventDefault()
        setExposureTab('vex')
      }
      if (k === 'b') {
        e.preventDefault()
        setExposureTab('confluence')
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const scaleGex = useMemo(() => heatScalePivot(gexRows, weekExpiries), [gexRows, weekExpiries])
  const scaleVex = useMemo(() => heatScalePivot(vexRows, weekExpiries), [vexRows, weekExpiries])
  const kingGex = useMemo(() => kingCellKeys(gexRows, weekExpiries), [gexRows, weekExpiries])
  const kingVex = useMemo(() => kingCellKeys(vexRows, weekExpiries), [vexRows, weekExpiries])

  const confluenceStats = useMemo(
    () => computeConfluenceGridStats(gexRows, vexRows, weekExpiries),
    [gexRows, vexRows, weekExpiries],
  )
  const vexByStrike = useMemo(() => vexRowByStrike(vexRows), [vexRows])
  const dualTopTier = useMemo(
    () => dualTopTierKeys(gexRows, vexByStrike, weekExpiries, confluenceStats),
    [gexRows, vexByStrike, weekExpiries, confluenceStats],
  )

  const gexCols = useMemo(
    () => buildPivotColumnDefs(weekExpiries, scaleGex, kingGex),
    [weekExpiries, scaleGex, kingGex],
  )
  const vexCols = useMemo(
    () => buildPivotColumnDefs(weekExpiries, scaleVex, kingVex),
    [weekExpiries, scaleVex, kingVex],
  )
  const confluenceCols = useMemo(
    () =>
      buildConfluenceColumnDefs(
        weekExpiries,
        scaleGex,
        scaleVex,
        kingGex,
        kingVex,
        vexByStrike,
        confluenceStats,
        dualTopTier,
      ),
    [
      weekExpiries,
      scaleGex,
      scaleVex,
      kingGex,
      kingVex,
      vexByStrike,
      confluenceStats,
      dualTopTier,
    ],
  )

  const activeRows = exposureTab === 'vex' ? vexRows : gexRows
  const activeCols =
    exposureTab === 'confluence' ? confluenceCols : exposureTab === 'gex' ? gexCols : vexCols

  const activeAirHex = useMemo(() => {
    if (exposureTab === 'gex') return regimeAirHex(scaleGex.regime)
    if (exposureTab === 'vex') return regimeAirHex(scaleVex.regime)
    return regimeAirHex(blendedRegime(scaleGex.regime, scaleVex.regime))
  }, [exposureTab, scaleGex.regime, scaleVex.regime])

  const getRowId = useCallback((p: { data: PivotRow }) => `k-${p.data.strike}`, [])

  const gridDefaults = useMemo(
    () => ({
      sortable: false,
      filter: false,
      resizable: false,
      suppressMovable: true,
      lockPosition: true,
    }),
    [],
  )

  return (
    <div className="app-shell dark">
      <header className="header header--compact">
        <div className="header-row">
          <h1>HeatSeekRep</h1>
          <section className="controls controls--inline" aria-label="Ticker and refresh">
            <label className="field">
              <span>Ticker</span>
              <select value={ticker} onChange={(e) => setTicker(e.target.value)}>
                {TICKERS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" className="secondary" disabled={loading} onClick={() => void refresh()}>
              Refresh now
            </button>
          </section>
        </div>
        <details className="header-details">
          <summary>Connection &amp; week logic</summary>
          <p className="tagline">
            Week view (NY): expiries in ISO week or next five · band = SPX ±500 scaled by spot (
            <code>500 / 5500</code> × underlying) · refresh <strong>15s</strong> · Theta{' '}
            <code>/v3</code> → <code>127.0.0.1:25503</code> · use <code>127.0.0.1</code> consistently
          </p>
        </details>
      </header>

      <div className="meta meta--compact">
        {loading && <span className="pill loading">Loading…</span>}
        {lastFetch && <span className="pill">Updated {new Date(lastFetch).toLocaleTimeString()}</span>}
        {spot != null && (
          <span className="pill spot">
            Band ±{strikeBand.toFixed(1)} · strike_range={thetaSr}
          </span>
        )}
        {weekExpiries.length > 0 && (
          <span className="pill muted">
            Expiries: {weekExpiries.join(', ')} · {gexRows.length} strikes
          </span>
        )}
        <span className="pill muted tab-hint">⌘G / ⌘V / ⌘B</span>
      </div>

      <div className="heatmap-toolbar">
        <nav className={`tab-bar tab-bar--${exposureTab}`} aria-label="Exposure view">
          <button
            id="tab-gex"
            type="button"
            role="tab"
            aria-selected={exposureTab === 'gex'}
            aria-controls="heatmap-panel"
            className={`tab ${exposureTab === 'gex' ? 'active' : ''}`}
            onClick={() => setExposureTab('gex')}
          >
            GEX
          </button>
          <button
            id="tab-vex"
            type="button"
            role="tab"
            aria-selected={exposureTab === 'vex'}
            aria-controls="heatmap-panel"
            className={`tab ${exposureTab === 'vex' ? 'active' : ''}`}
            onClick={() => setExposureTab('vex')}
          >
            VEX
          </button>
          <button
            id="tab-confluence"
            type="button"
            role="tab"
            aria-selected={exposureTab === 'confluence'}
            aria-controls="heatmap-panel"
            className={`tab ${exposureTab === 'confluence' ? 'active' : ''}`}
            onClick={() => setExposureTab('confluence')}
          >
            Confluence
          </button>
        </nav>
        {spot != null && (
          <div className="spot-banner" aria-label="Underlying spot">
            <span className="spot-banner-symbol">{ticker}</span>
            <span className="spot-banner-price">${spot.toFixed(2)}</span>
          </div>
        )}
      </div>

      {error && <pre className="status error">{error}</pre>}
      {!loading && !error && gexRows.length === 0 && lastFetch && (
        <p className="status warn">
          No rows: all expirations in this week returned empty snapshots (common outside RTH), or strikes fell outside the band. Try{' '}
          <strong>Refresh now</strong> during the session.
        </p>
      )}

      <section
        id="heatmap-panel"
        className="heatmap-stage"
        role="tabpanel"
        aria-labelledby={
          exposureTab === 'gex' ? 'tab-gex' : exposureTab === 'vex' ? 'tab-vex' : 'tab-confluence'
        }
        aria-live="polite"
      >
        <div
          className="gridWrap ag-theme-quartz heatseek-grid"
          style={{ '--heatseek-air-pocket': activeAirHex } as React.CSSProperties}
        >
          <div className="gridInner">
            <AgGridReact<PivotRow>
              key={exposureTab}
              theme="legacy"
              enableBrowserTooltips
              containerStyle={{ width: '100%', height: '100%' }}
              rowData={activeRows}
              columnDefs={activeCols}
              getRowId={getRowId}
              defaultColDef={gridDefaults}
              suppressMovableColumns
            />
          </div>
        </div>
      </section>
    </div>
  )
}
