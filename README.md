# 📈 Market Pulse AI

A stock-intelligence dashboard — an executive read on the market, wrapped in a
fast, single-page interface with **13 modules**, a sentiment engine, opportunity
and risk radars, a persistent watchlist, a paper-trading portfolio simulator and
a built-in analyst assistant.

It's a **zero-dependency, zero-build** static site: plain HTML, CSS and
JavaScript. Open `index.html` and it runs. All figures come from a self-contained
mock data layer, so the whole thing works offline — no API keys required — and
the data layer is designed to be swapped for a live provider later (see
[Going live](#going-live)).

> ⚠️ **Not investment advice.** All prices, scores and signals are illustrative
> demo data.

---

## Modules

| #   | Module                   | What it does                                                                   |
| --- | ------------------------ | ------------------------------------------------------------------------------ |
| 1   | **Executive Summary**    | Auto-narrated briefing: headline, sentiment, breadth, top movers, headlines    |
| 2   | **Market Overview**      | Indices, rates & commodities, cap-weighted sector heatmap, breadth donut       |
| 3   | **Top Stocks**           | Full universe in a sortable, sector-filterable table                           |
| 4   | **Magnificent 7**        | The mega-cap complex — weights, P/E, trend sparklines                          |
| 5   | **Theme Investing**      | Curated baskets (AI, semis, cloud, energy…) with member breakdowns             |
| 6   | **News Skimmer**         | Sentiment-tagged headline feed, filterable by tone and ticker                  |
| 7   | **Sentiment Engine**     | Fear/greed gauge blended from news, breadth and volatility                     |
| 8   | **Opportunity Radar**    | Stocks ranked by momentum + value + sentiment signals; describes, no picks     |
| 9   | **Risk Radar**           | Stocks flagged by beta, P/E, move and sentiment signals; describes, no picks   |
| 10  | **Relationship Mapping** | Correlation web across the leaders; tightest pairs                             |
| 11  | **Watchlist**            | A persistent, editable set of tracked tickers (saved in-browser)               |
| 12  | **Portfolio Simulator**  | Paper portfolio with P&L, allocation donut and buy/sell trading                |
| 13  | **AI Assistant**         | Rule-based analyst over the dataset, offline; never gives buy/sell/avoid picks |

Extras: global ticker search, a shared stock **detail drawer**, a light/dark
theme toggle, an index **ticker tape**, and a fully responsive layout.

---

## Run it

No tooling needed. Either:

```bash
# 1) Just open the file
open index.html            # macOS  (xdg-open on Linux)

# 2) …or serve it (recommended, avoids any file:// quirks)
python3 -m http.server 8000
#   then visit http://localhost:8000
```

Any static host works too — GitHub Pages, Netlify, Vercel, S3. There is no build
step and no server-side code.

**Live:** https://jazz-h.github.io/MarketPulse/ — deployed by GitHub Pages straight from
`main` (Settings → Pages → Deploy from a branch → `main` / root). `.nojekyll` tells
Pages to serve the files as-is.

---

## Formatting (for working on it)

The site still needs no tooling to run. `package.json` holds dev tools only, nothing that
ships: Prettier 3.10.2 with its defaults (`.prettierrc.json` is `{}`), and a Husky 9.1.7
pre-commit hook that runs lint-staged 17.6.3 to format the files you stage.

```bash
npm ci                 # once per clone (Node 22): installs the tools and turns the hook on
npm run format:check   # what's left unformatted
npm run format         # format the whole repo
npm test               # Assistant smoke: every suggestion chip answers, no picks
```

Use `npm ci`, not `npm install` (which can rewrite `package-lock.json`). `.gitattributes`
keeps line endings LF, as Prettier expects. `.git-blame-ignore-revs` lists the one-time
reformat; run `git config blame.ignoreRevsFile .git-blame-ignore-revs` once to skip it in
`git blame`.

---

## Project structure

```
marketpulse/
├── index.html                 # App shell + script includes
├── assets/
│   ├── css/styles.css         # Design system (light + dark) and layout
│   └── js/
│       ├── shared/
│       │   ├── data.js        # Data layer: mock datasets + provider abstraction
│       │   ├── utils.js       # Formatting, SVG charts (sparkline/gauge/donut/meter), store
│       │   └── app.js         # Module registry, router, tape, search, detail drawer
│       └── features/          # One folder per Area, one file per dashboard module (13)
│           ├── overview/      # summary, overview
│           ├── markets/       # stocks, mag7, themes
│           ├── intelligence/  # news, sentiment, opportunity, risk, relationships
│           └── my-desk/       # watchlist, portfolio, assistant
├── docs/
│   ├── PROJECT_BLUEPRINT.md   # Original requirements + build notes
│   └── agents/                # How coding agents use issues, labels and domain docs
├── CLAUDE.md                  # Purpose & direction, Layout, rules for coding agents
├── GLOSSARY.md                # Areas and domain terms
└── package.json               # Dev tools only (Prettier, Husky, lint-staged); nothing ships
```

Each module is a small self-contained file that calls `MP.registerModule({...})`
with an `id`, `title`, `icon` and a `render(root, ctx)` function. The router in
`app.js` handles the rest (hash-based navigation, e.g. `#/sentiment`).

---

## Going live

The app never touches raw data directly — everything flows through `MP.data.*`,
which today is backed by a **mock provider** in `assets/js/data.js`. To connect a
real feed (Finnhub, Alpha Vantage, Polygon, …), implement a provider with the
same method surface and register it:

```js
MP.data.registerProvider({
  id: "finnhub",
  label: "Finnhub (live)",
  isLive: true,
  getStocks: async () => {
    /* fetch + map to the same shape */
  },
  getIndices: async () => {
    /* … */
  },
  // …override only what you need; the rest falls back to the mock provider
});
```

Every downstream module keeps working unchanged. The sidebar badge reflects the
active source.

---

## Tech notes

- **No runtime dependencies, no build.** (`package.json` holds dev-only formatting
  tools.) Plain scripts loaded in order; a small `MP.*`
  global namespace ties it together.
- **Deterministic mock data.** Sparklines and price histories are generated from
  a seeded PRNG so shapes stay stable across renders instead of flickering.
- **Persistence.** Watchlist, portfolio and theme choice are saved to
  `localStorage` and survive reloads.
- **Accessible + responsive.** Keyboard-dismissible drawer/search, semantic
  headings, and a mobile layout with a collapsible sidebar.

Built from the Market Pulse AI blueprint — see `docs/PROJECT_BLUEPRINT.md`.
