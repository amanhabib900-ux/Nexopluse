// NexoPulse – LiquidityMonitor React / Next.js Reference Page
import React, { useEffect, useMemo, useState } from "react";
import {
  computeCumulativeDepth,
  computeOrderBookImbalance,
  computeSpreadBps,
  estimateSlippage,
  type NormalizedOrderBook,
} from "../lib/liquidityMath";
import type { OrderBookAdapter } from "../lib/orderBookAdapters";

export interface LiquidityMonitorProps {
  adapter: OrderBookAdapter;
  symbols?: string[];
  initialSymbol?: string;
}

export function LiquidityMonitor({
  adapter,
  symbols = ["BTC/USDT", "ETH/USDT", "XAU/USD", "XAG/USD"],
  initialSymbol = "BTC/USDT",
}: LiquidityMonitorProps) {
  const [symbol, setSymbol] = useState(initialSymbol);
  const [orderUsd, setOrderUsd] = useState(50000);
  const [book, setBook] = useState<NormalizedOrderBook | null>(null);
  const [spreadHistory, setSpreadHistory] = useState<{ ts: number; bps: number }[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setError(null);
    const unsub = adapter.subscribe(
      symbol,
      (next) => {
        setBook(next);
        const sp = computeSpreadBps(next);
        if (sp.spreadBps !== null) {
          setSpreadHistory((prev) => [...prev.slice(-59), { ts: next.timestamp, bps: sp.spreadBps! }]);
        }
      },
      (err) => setError(err.message),
    );
    return unsub;
  }, [adapter, symbol]);

  const metrics = useMemo(() => {
    if (!book) return null;
    const spread = computeSpreadBps(book);
    const obi = computeOrderBookImbalance(book, 10);
    const qty = spread.midPrice ? orderUsd / spread.midPrice : 0;
    const buySlip = estimateSlippage(book, "buy", qty);
    const depth = computeCumulativeDepth(book, 15);
    return { spread, obi, buySlip, depth };
  }, [book, orderUsd]);

  return (
    <section>
      <header style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
        <h2>Liquidity Monitor — {symbol}</h2>
        <select value={symbol} onChange={(e) => setSymbol(e.target.value)}>
          {symbols.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <label>
          Order Size ($)
          <input type="number" min={100} value={orderUsd} onChange={(e) => setOrderUsd(Number(e.target.value) || 0)} />
        </label>
      </header>

      {error && <div role="alert">{error}</div>}

      {metrics ? (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 12, marginTop: 12 }}>
            <div><strong>Mid</strong><div>{metrics.spread.midPrice?.toFixed(2) ?? "—"}</div></div>
            <div><strong>Spread (bps)</strong><div>{metrics.spread.spreadBps?.toFixed(2) ?? "—"} ({metrics.spread.condition})</div></div>
            <div><strong>OBI (Top 10)</strong><div>{(metrics.obi.obi * 100).toFixed(1)}%</div></div>
            <div><strong>Est. Slippage</strong><div>{metrics.buySlip.slippageBps?.toFixed(2) ?? "—"} bps {metrics.buySlip.insufficientDepth ? "(Insufficient Depth)" : ""}</div></div>
          </div>

          <div style={{ marginTop: 16 }}>
            <h3>Cumulative Depth ({metrics.depth.bids.length} bids / {metrics.depth.asks.length} asks)</h3>
            <p>Spread timeline samples: {spreadHistory.length}</p>
          </div>
        </>
      ) : (
        <p>Connecting to {adapter.id}…</p>
      )}
    </section>
  );
}
