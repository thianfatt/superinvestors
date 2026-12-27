# Superinvestors

Track quarterly superinvestor buys, sells, portfolio conviction, and corporate insider trades across your stock watchlist — powered by static snapshots from `dataroma.com`, hosted free on **GitHub Pages**, and installable as an **Android PWA**.

## Features

- **Watchlist Workspace (Split Master-Detail):** Manage your local watchlist (saved on-device in `localStorage`), add personal tags and thesis notes, export/import JSON or CSV, and spot unseen latest-quarter moves with **New** badges.
- **Smart Money Signals & Noise Filter:** Classifies latest-quarter activity (`Strong Buy`, `Bullish`, `Mixed`, `Bearish`, `Strong Sell`, `Quiet`) with an optional **Material only** filter that ignores trivial rebalancing moves (`<5%` share change or `<0.05%` portfolio impact).
- **8-Quarter Activity Chart & Full Breakdown:** Interactive diverging bar chart (`Funds` vs `Impact %`), quarter-by-quarter superinvestor activity table, top holders ranked by portfolio conviction, and Form 4 corporate insider transactions.
- **Discovery Feed:** Market-wide Top Buys & Top Sells (last quarter and last 2 quarters, by fund count or portfolio %), High-Conviction Big Bets, and real-time `$50k+` insider purchases.
- **Installable Android PWA:** Open the live GitHub Pages URL in Chrome on Android and tap **Install app** (or **⋮ → Add to Home screen → Install**).

## Manual Data Refresh (GitHub Actions)

Data refreshes only when you trigger it manually:

1. Open **Actions → Sync Dataroma & Deploy Pages → Run workflow** on GitHub (or tap **Refresh** inside the app).
2. Optionally enter new comma-separated ticker symbols (e.g. `COST, V, MA`) in the `tickers` input to add them to `tickers.json` and include them in future syncs.
3. Wait ~30–60 seconds for the workflow to scrape `dataroma.com`, commit updated JSON snapshots under `public/data/`, and redeploy GitHub Pages.
4. Tap **Refresh → Reload** inside the app to pull the new snapshot.

## Local Development

```bash
npm install
npm run sync   # Fetch fresh snapshots from dataroma.com into public/data/
npm run dev    # Start local dev server on http://localhost:3000
npm run build  # Build static export into ./out
```
