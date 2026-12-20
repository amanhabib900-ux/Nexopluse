// NexoPulse – Unit Tests for Zero-Look-Ahead Backtest Engine (Vitest / Jest compatible)
import { describe, expect, it } from "vitest";
import { runBacktest } from "./backtestEngine";
import type { OHLCVBar, StrategyAST } from "./types";

function makeBars(closes: number[]): OHLCVBar[] {
  return closes.map((c, i) => ({
    time: 1700000000000 + i * 3600000,
    open: i > 0 ? closes[i - 1] : c,
    high: c * 1.01,
    low: c * 0.99,
    close: c,
    volume: 1000,
  }));
}

const BASE_STRATEGY: StrategyAST = {
  version: 1,
  name: "Test RSI Dip",
  asset: "BTC/USDT",
  timeframe: "1H",
  side: "long",
  entry: { logic: "AND", conditions: [{ indicator: "PRICE", period: 1, operator: "<", compareTo: "value", value: 95 }] },
  exit: { conditions: [], stopLossPct: 5, takeProfits: [{ pct: 10, allocPct: 100 }], trailingStopPct: null },
  positionSizing: { mode: "percent", allocationPct: 50, fixedUsd: 1000, maxOpenTrades: 1 },
};

describe("runBacktest", () => {
  it("fills strictly on the NEXT bar open (zero look-ahead bias)", () => {
    const bars = makeBars([100, 90, 92, 95, 105]);
    const res = runBacktest(bars, BASE_STRATEGY, { initialCapital: 10000, feesPct: 0, slippagePct: 0 });
    expect(res.trades.length).toBeGreaterThanOrEqual(1);
    expect(res.trades[0].entryIndex).toBe(2); // signal on bar 1 close (90 < 95) -> fill on bar 2 open!
    expect(res.trades[0].entryPrice).toBeCloseTo(bars[2].open, 6);
  });

  it("triggers Stop-Loss when intrabar low breaches SL level", () => {
    const bars = makeBars([100, 90, 92, 85, 84]);
    const res = runBacktest(bars, BASE_STRATEGY, { initialCapital: 10000, feesPct: 0.1, slippagePct: 0.05 });
    expect(res.trades[0].exitReason).toBe("SL");
    expect(res.trades[0].pnl).toBeLessThan(0);
  });
});
