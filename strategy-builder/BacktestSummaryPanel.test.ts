// Unit tests for BacktestSummaryPanel metric formatting & Win Rate prominence
import { describe, expect, it } from "vitest";
import {
  formatProfitFactor,
  formatSignedCurrency,
  formatSignedPct,
  formatWinRateSummary,
  getWinRateTone,
} from "./BacktestSummaryPanel";
import type { BacktestMetrics, BacktestTrade } from "./types";

const sampleMetrics = (overrides: Partial<BacktestMetrics> = {}): BacktestMetrics => ({
  totalReturnPct: 18.45,
  netProfitUsd: 1845.25,
  buyHoldReturnPct: 9.2,
  winRatePct: 64,
  maxDrawdownPct: 5.3,
  sharpeRatio: 1.82,
  profitFactor: 2.15,
  totalTrades: 100,
  avgTradeDurationBars: 14.2,
  ...overrides,
});

const mkTrade = (id: string, pnl: number): BacktestTrade => ({
  id,
  side: "long",
  entryIndex: 0,
  exitIndex: 5,
  entryTime: 1700000000000,
  exitTime: 1700018000000,
  entryPrice: 95000,
  exitPrice: pnl >= 0 ? 96000 : 94000,
  size: 0.1,
  pnl,
  pnlPct: pnl >= 0 ? 1.05 : -1.05,
  fees: 1.5,
  exitReason: pnl >= 0 ? "TP1" : "SL",
  durationBars: 5,
});

describe("BacktestSummaryPanel formatting & Win Rate prominence", () => {
  it("renders '--%' placeholder state cleanly before a backtest is executed", () => {
    const s = formatWinRateSummary(null);
    expect(s.tone).toBe("idle");
    expect(s.winRateText).toBe("--%");
    expect(s.netPnlText).toBe("--");
    expect(s.totalReturnText).toBe("--%");
    expect(s.profitFactorText).toBe("--");
    expect(s.maxDrawdownText).toBe("--%");
  });

  it("handles zero-trade backtests gracefully without NaN", () => {
    const s = formatWinRateSummary(sampleMetrics({ totalTrades: 0, winRatePct: 0 }), []);
    expect(s.tone).toBe("idle");
    expect(s.winRateText).toBe("--%");
    expect(s.winRateTooltip).toBe("0 Wins out of 0 Trades (no signals triggered)");
  });

  it("assigns conditional color tones using the 50% Win Rate threshold", () => {
    expect(getWinRateTone(sampleMetrics({ winRatePct: 50 }))).toBe("good");
    expect(getWinRateTone(sampleMetrics({ winRatePct: 68.5 }))).toBe("good");
    expect(getWinRateTone(sampleMetrics({ winRatePct: 49.9 }))).toBe("low");
    expect(getWinRateTone(sampleMetrics({ totalTrades: 0 }))).toBe("idle");
  });

  it("formats Win Rate tooltip breakdown using trade records when present", () => {
    const trades = [mkTrade("T-1", 120), mkTrade("T-2", -40), mkTrade("T-3", 80)];
    const s = formatWinRateSummary(sampleMetrics({ totalTrades: 3, winRatePct: 66.67 }), trades);
    expect(s.wins).toBe(2);
    expect(s.losses).toBe(1);
    expect(s.winRateText).toBe("66.7%");
    expect(s.winRateTooltip).toBe("2 Wins out of 3 Trades (1 Loss)");
  });

  it("derives accurate Wins / Losses tooltip for large runs without passing trade arrays", () => {
    const s = formatWinRateSummary(sampleMetrics({ totalTrades: 100, winRatePct: 64 }));
    expect(s.winRateTooltip).toBe("64 Wins out of 100 Trades (36 Losses)");
  });

  it("formats currency, percentages, and infinite profit factor accurately", () => {
    expect(formatSignedCurrency(1845.25)).toBe("+$1,845.25");
    expect(formatSignedCurrency(-320.5)).toBe("−$320.50");
    expect(formatSignedPct(18.45)).toBe("+18.45%");
    expect(formatSignedPct(-4.2)).toBe("−4.20%");
    expect(formatProfitFactor(99.9)).toBe("∞");
    expect(formatProfitFactor(2.156)).toBe("2.16");
  });
});
