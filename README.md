# HeatSeekRep

Dark-mode **GEX**, **VEX**, and **Confluence** strike × expiry heatmaps built with **React**, **Vite**, and **ag-Grid**. Data comes from **Theta Terminal v3** (second-order greeks + open interest). The UI is inspired by Skylit-style dealer positioning reads: signed heat, regime-tinted “air” in empty/low cells, **King** nodes (★), and an **ATM** strike rail.

---

## Features

| Tab | What you see |
|-----|----------------|
| **GEX** | Gamma exposure (CALL+PUT) per strike × expiry, heat-scaled to this grid. |
| **VEX** | Vanna exposure the same way, with its **own** heat scale (not GEX’s). |
| **Confluence** | Per expiry: **GEX** column, **VEX** column (paired heats), and **Δ** (alignment read). |

**Confluence Δ column**

- **A** — Same sign as GEX and VEX; both sides are “material” vs the grid median \|·\| (confirmation).
- **C** — Opposite signs with both material (conflict / mixed story).
- **—** — Otherwise neutral or weak dual read. Hover for G/V values, dominance (G-led / balanced / V-led), and notes.

**Markers**

- **★** — King cell: tied for max \|exposure\| **within that metric’s** table (GEX kings on GEX; VEX kings on VEX; both can apply on Confluence).
- **✦** — Dual top tier: \|Gex\| and \|Vex\| both in the top ~10% of **this** view for that cell (soft highlight).

**Keyboard** (⌘ on macOS, **Ctrl** on Windows/Linux)

- **⌘G** — GEX tab  
- **⌘V** — VEX tab  
- **⌘B** — Confluence tab  

---

## Prerequisites

1. **Theta Terminal v3** running locally, with **Options Pro** (or equivalent) so `/v3/option/snapshot/greeks/second_order` is available.
2. **Node.js 20+** recommended.

---

## Quick start

```bash
git clone https://github.com/calvinto14/heatSeekRep.git
cd heatSeekRep
npm install
npm run dev
```

Open **`http://127.0.0.1:5173/`**.

The dev server proxies **`/v3` → `http://127.0.0.1:25503`**. Use **`127.0.0.1`** consistently for Theta; mixing `localhost` can cause confusing CORS or connection issues.

---

## Scripts

| Command | Purpose |
|---------|---------|
| `npm run dev` | Vite dev server + API proxy |
| `npm run build` | Typecheck + production bundle |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | ESLint |

---

## How the grid works

- **Week expiries:** Expiries are filtered to the **current ISO week** in **America/New_York** (Mon–Sun). If none qualify, the app falls back to the **next five** expiries on or after today.
- **Rows:** Strikes, **high to low**. **Spot row** is highlighted when present.
- **Strike band:** Same *ratio* as SPX ±500 vs a **5500** reference: `band = spot × (500/5500)`. Strikes outside the band are dropped (unless that would remove every row).
- **Theta `strike_range`:** Derived from band ÷ strike step (SPX/SPXW **5**, others **1**), clamped roughly **28–200**.
- **Refresh:** Every **15s**, plus **Refresh now**.
- **Columns:** Strike pinned left; expiry columns fixed — no drag, resize, sort, or filter on purpose (heatmap-first layout).
- **Heat scale:** Green→yellow uses the **largest positive** in the grid; blue→purple uses the **largest \|negative\|** (per tab / per metric on Confluence).
- **Air / regime:** Low-\|value\| cells sit on a base tinted by **(sumPos − sumNeg) / (sumPos + sumNeg)** over visible cells, then ramp into heat (`src/lib/heatmap.ts`). Confluence uses a **blended** regime for neutral Δ cells and overlay chrome.

**Note:** Pixel-matching a static Skylit screenshot is not the goal—Theta inputs, scaling, and columns differ. Read **sign** and **relative** intensity.

Tune how exposure is built from greeks/OI in **`src/lib/aggregationConfig.ts`**.

---

## Project layout

```
src/
  App.tsx              # Tabs, grid, air CSS variable, shortcuts
  App.css              # Tab chrome, king/dual-tier/confluence Δ styles
  lib/
    weekPivot.ts       # Load + pivot week data
    weekExpirations.ts # NY week / fallback expiries
    thetaClient.ts     # Theta `/v3` fetch helpers
    pivotColumns.ts    # GEX/VEX column defs, strike col, king keys
    confluenceColumns.ts
    confluenceSignals.ts
    heatmap.ts         # HeatScale, signed backgrounds, regime air
    …
```

---

## Security & credentials

- **Do not commit** Theta passwords, API keys, or session files. Keep them in **Theta / env / files outside this repo**.
- This repository is meant to contain **only** the web app (`heatSeekRep/`). If you keep a parent folder with `creds.txt` or `config.toml`, keep that folder **out of git** or list those paths in **`.gitignore`**.
- A **private** GitHub repo limits who can see the code you push; it does not undo a secret that was already committed—rotate credentials if that ever happens.

---

## Troubleshooting

- **Empty grid / “No rows”** — Common outside RTH or when snapshots are empty; try during session hours and **Refresh now**.
- **Network errors** — Confirm Theta is listening on **25503** and the dev proxy target matches (see `vite.config.ts`).

---

## Build

```bash
npm run build
npm run preview
```

---

## License

No license file is included; all rights reserved unless you add one. If you open-source this, add a `LICENSE` and pick terms explicitly.
