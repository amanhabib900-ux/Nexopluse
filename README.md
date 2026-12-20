# NexoPulse – Smart Trading Assistant

A modern, zero-dependency, AI-powered trading support web application built with HTML5, CSS3, modular JavaScript, and a custom HTML5 Canvas financial charting engine.

## Features Included
1. **Modern Dashboard** — Simulated live prices for Stocks, Forex, Crypto, and Commodities; gainers/losers/volume tables with sparklines; interactive Candlestick / Line / Bar chart; customizable persistent watchlist.
2. **AI Trading Assistant** — Context-aware chatbot for Q&A, indicator explanations, bullish/bearish/neutral scenarios, uncertainty disclaimers, live chart capture, and uploaded chart screenshot heuristic analysis.
3. **Technical Analysis Workstation** — Interactive Canvas engine with **RSI (14)**, **MACD (12,26,9)**, **SMA (20/50)**, **EMA (20/50)**, **Bollinger Bands (20,2)**, **Fibonacci Retracement**, **Auto Support & Resistance Detection**, **Auto & Custom-Drawn Trendlines**, and **Volume Analysis**.
4. **Trading Signals & Alerts** — Rule-based BUY / SELL / HOLD setups with entry, stop loss, take profit, R:R ratio, confluence notes, limitations, and live-monitored custom price alerts with toast notifications.
5. **Risk Management Calculator** — Account balance, risk %, Long/Short validation, leverage & fees, position size, R:R visual bar, break-even win rate, 1R/2R/3R target ladder, and consecutive loss drawdown simulation.
6. **Trading Journal** — Full trade CRUD, chart screenshot upload & lightbox, auto-calculated P&L & R-multiple, Win Rate / Profit Factor / Max Drawdown KPIs, SVG equity curve & P&L bar chart, and CSV export.
7. **Learning Center** — 7 educational categories, custom SVG candlestick diagrams, completion progress tracker, and interactive quizzes.
8. **Economic Calendar & Market News** — Macro events with UTC/Local toggle & impact badges, plus filterable/bookmarkable market news headlines.
9. **User Authentication** — Sign up, login (demo account: `trader@nexopulse.app` / `NexoPulse2026!`), password strength meter, and profile preferences stored locally in the browser with SHA-256 hashing.

## Running Locally
- **Double-click** `index.html` in Chrome/Edge (works directly with no build step), **or**
- Serve via PowerShell:
  ```powershell
  .\serve.ps1 -Port 4173
  ```
  Then open `http://localhost:4173`.

> **Disclaimer:** NexoPulse uses a simulated local market feed and client-side educational heuristics. It does not execute trades, provide personalized financial advice, or guarantee profits.

## Liquidity Monitor, Security & Verification

### Security Model
- **Server-side keys only:** Private exchange and metals API keys (`METALS_API_KEY`, `METALS_API_BASE_URL`, `OPENAI_API_KEY`, `GEMINI_API_KEY`, `ADMIN_VERIFY_SECRET`, `STRIPE_WEBHOOK_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `PAYMENT_WEBHOOK_SECRET`) live strictly inside Supabase Edge Function secrets — never in browser JS.
- **Runtime payload sanitization:** Every incoming WebSocket/REST depth frame passes through `sanitizeOrderBookPayload()` (`src/lib/liquidityMath.ts`) and `sanitizeBook()` (`js/views/liquidity.js`), dropping `NaN`/non-positive values, coalescing duplicate price levels, sorting bids DESC / asks ASC, and flagging `empty`, `locked` (`bid === ask`), and `crossed` (`ask < bid`) books.

### Feed Configuration
- **Crypto (`BTC/USDT`, `ETH/USDT`, `SOL/USDT`, etc.) & Gold proxy (`XAU/USD` via `PAXGUSDT`):** Public Binance REST/WebSocket `@depth20@1000ms` (no key required).
- **Metals Proxy (`supabase/functions/metals-orderbook-proxy/index.ts`):** Deploy with `supabase functions deploy metals-orderbook-proxy` and set `METALS_API_KEY` + `METALS_API_BASE_URL` for authenticated metals feeds.
- **Offline Replay Mode:** Toggle **Use Offline Replay** in `/#liquidity` or use `ReplayMockAdapter` with `src/fixtures/orderBookReplay.json`.

### Supabase SQL Migrations
Run in order in Supabase SQL Editor:
1. `supabase/schema.sql`
2. `supabase/migrations/002_financial_ledger.sql`
3. `supabase/migrations/003_pro_subscriptions.sql`
4. `supabase/migrations/004_auth_profiles_trigger.sql`
5. `supabase/migrations/005_strategy_builder.sql`
6. `supabase/migrations/006_liquidity_monitor.sql`

### Running Unit Tests
In a Node/Vitest environment containing this repo:
```bash
npx vitest run src/lib/liquidityMath.test.ts strategy-builder/backtestEngine.test.ts
```
