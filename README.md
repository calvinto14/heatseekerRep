# HeatSeekRep

Dark-mode **GEX** / **VEX** / **Confluence** pivot tables (ag-Grid) backed by **Theta Terminal v3**. Each **column** (or column group on Confluence) is an **expiration in the current ISO week** (America/New_York, Mon–Sun). Each **row** is a **strike** (highest strike at the **top**, descending). Cell values = **CALL+PUT** exposure for that strike × expiry. Uses **second-order greeks** + **OI**, Skylit-style signed heat (green→yellow positive, blue→purple negative), **King node** marker (★) on tied max-|exposure| cells, **ATM** strike highlight. **Confluence** pairs **GEX** and **VEX** heat per expiry with a compact **Δ** column (**A** aligned, **C** conflict, **—** neutral) and optional **✦** when both |Gex| and |Vex| are in the top ~10% of the view; keyboard **⌘G / ⌘V / ⌘B** (Ctrl on Windows/Linux).

## Prerequisites

1. **Theta Terminal v3** locally (**Options Pro** for `/v3/option/snapshot/greeks/second_order`).
2. **Node.js** 20+ recommended.

## Run

```bash
cd heatSeekRep
npm install
npm run dev
```

Open `http://127.0.0.1:5173/`. Dev proxy: **`/v3` → `http://127.0.0.1:25503`**. Do not mix `localhost` and `127.0.0.1` for Theta.

## Behavior

- **Week expiries:** Listed expirations filtered to the current ISO week in NY; if none, falls back to the **next five** expirations on/after today.
- **Strike band:** Same **ratio** as SPX ±500 vs a **5500** reference: `band = spot × (500/5500)`. Strikes outside the band are dropped (unless that would remove all rows).
- **Theta `strike_range`:** Derived from band ÷ strike step (SPX/SPXW **5**, others **1**), clamped ~28–200.
- **Auto-refresh:** Every **15 seconds**, plus **Refresh now**.
- **Columns:** Fixed order (strike pinned, then expiries); **no** column drag, resize, sort, or filter.
- **Heat scale:** Green→yellow uses the **largest positive** cell in the grid; blue→purple uses the **largest |negative|**. (A single global max would hide yellow when negatives dwarf positives.)
- **Air / faded cells:** Low-|value| cells blend from a **regime-tinted** base (Barney-leaning purple-grey ↔ neutral `#3e6889` ↔ Pika-leaning green-teal) using `(sumPos − sumNeg) / (sumPos + sumNeg)` over the visible grid, then into green→yellow or navy→purple ramps (`src/lib/heatmap.ts`).
- **Skylit vs our colors:** Matching a Trinity/screenshot pixel-perfect is unlikely—we use Theta-based exposure, per-view maxPos/maxNeg scaling, and no DEX column. Compare **sign** and **relative** intensity, not only raw dollars to a static image.

Tune exposure sign/multiplier in `src/lib/aggregationConfig.ts`.

## Build

```bash
npm run build
npm run preview
```
