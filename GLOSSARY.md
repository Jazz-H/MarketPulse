# Market Pulse AI

A single-page stock-intelligence dashboard: an executive read on the market, built on illustrative mock data.

## Areas

**Overview**:
The **Area** that gives the day's read at a glance: the **Executive Summary** and the market overview.
Its **Modules** live in `assets/js/features/overview/` (`summary.js`, `overview.js`).

**Markets**:
The **Area** that lists what is tracked: the **Universe**, the **Magnificent 7** and the **Themes**.
Its **Modules** live in `assets/js/features/markets/` (`stocks.js`, `mag7.js`, `themes.js`).

**Intelligence**:
The **Area** that interprets the market: news, the **Sentiment Score**, the **Opportunity Score**, **Risk Flags** and
relationships between stocks.
Its **Modules** live in `assets/js/features/intelligence/` (`news.js`, `sentiment.js`, `opportunity.js`, `risk.js`, `relationships.js`).

**My Desk**:
The **Area** that holds her own things: the **Watchlist**, the **Paper Portfolio** and the **Assistant**.
Its **Modules** live in `assets/js/features/my-desk/` (`watchlist.js`, `portfolio.js`, `assistant.js`).

Code two or more Areas use (the **Provider** in `data.js`, `utils.js`, the shell in `app.js`) lives in
`assets/js/shared/`. Scripts load in a fixed order from `index.html`; `stocks.js` (Markets) defines `MP.ui.stockTable`,
so it must load before `mag7.js` and `watchlist.js`.

## Language

**Module**:
One page of the dashboard, belonging to exactly one **Area**.
_Avoid_: view, tab, screen

**Provider**:
The single source every **Module** reads market data from; today the mock provider, later possibly a live one.
_Avoid_: API, feed, backend

**Universe**:
The fixed set of stocks the dashboard tracks.
_Avoid_: stock list, coverage

**Magnificent 7**:
The seven mega-cap stocks shown together as one complex.
_Avoid_: Mag7 (in prose), big tech

**Theme**:
A curated basket of stocks from the **Universe** that share an investment idea (AI, semis, energy...).
_Avoid_: basket, sector

**Breadth**:
How many stocks in the **Universe** rose, fell or stayed flat today.
_Avoid_: advance/decline (in prose)

**Sentiment Score**:
A market mood reading from -1 (extreme fear) to 1 (extreme greed), blended from news tone, **Breadth** and volatility.
_Avoid_: fear/greed index, mood score

**Opportunity Score**:
A transparent ranking number for a stock, combining momentum, valuation and news sentiment; illustrative, never a pick.
_Avoid_: buy signal, rating, recommendation, idea, top pick

**Risk Flag**:
A plain-words note of which risk signal fired for a stock ("Beta 1.6 or higher", "P/E over 55", "Down 1.5% or more today",
"News sentiment −0.4 or lower"); each adds points to its risk level (High, Moderate, Low). It describes, never says what
to sell or avoid.
_Avoid_: warning, alert, red flag

**Executive Summary**:
The narrated digest of the day built from the other readings.
_Avoid_: briefing, recap

**Watchlist**:
Her saved set of tickers to follow, kept in this browser.
_Avoid_: favorites, tracked list

**Paper Portfolio**:
Pretend cash and holdings in the Portfolio Simulator; never real money or real trades.
_Avoid_: portfolio (alone), account

**Assistant**:
The rule-based analyst that answers questions from the **Provider**'s data, offline. Every built-in suggestion chip gets
a real answer (`npm test`); buy, sell, avoid and opportunity questions name no stocks and describe a radar's signals.
_Avoid_: AI, chatbot, Jarvis
