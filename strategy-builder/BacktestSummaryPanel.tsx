// NexoPulse – BacktestSummaryPanel (Prominent Win Rate Hero + Core Metrics)
// Supports Crypto, Gold, and Silver backtest payloads in dark & light themes.
import React from "react";
import type { BacktestMetrics, BacktestTrade } from "./types";

export type WinRateTone = "good" | "low" | "idle";

export interface BacktestSummaryPanelProps {
  metrics: BacktestMetrics | null | undefined;
  trades?: BacktestTrade[];
  isRunning?: boolean;
  assetLabel?: string;
}

export interface FormattedSummary {
  tone: WinRateTone;
  winRateText: string;
  winRateTooltip: string;
  wins: number;
  losses: number;
  totalTrades: number;
  netPnlText: string;
  totalReturnText: string;
  profitFactorText: string;
  maxDrawdownText: string;
  sharpeText: string;
  avgDurationText: string;
}

export function getWinRateTone(metrics: BacktestMetrics | null | undefined): WinRateTone {
  if (!metrics || !Number.isFinite(metrics.totalTrades) || metrics.totalTrades <= 0) {
    return "idle";
  }
  return metrics.winRatePct >= 50 ? "good" : "low";
}

export function formatSignedCurrency(val: number): string {
  const sign = val >= 0 ? "+" : "−";
  return `${sign}$${Math.abs(val).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatSignedPct(val: number, decimals = 2): string {
  const sign = val >= 0 ? "+" : "−";
  return `${sign}${Math.abs(val).toFixed(decimals)}%`;
}

export function formatProfitFactor(val: number): string {
  if (!Number.isFinite(val) || val >= 99) return "∞";
  return val.toFixed(2);
}

export function formatWinRateSummary(
  metrics: BacktestMetrics | null | undefined,
  trades: BacktestTrade[] = []
): FormattedSummary {
  if (!metrics) {
    return {
      tone: "idle",
      winRateText: "--%",
      winRateTooltip: "Run a backtest to calculate Win Rate across Crypto, Gold, or Silver",
      wins: 0,
      losses: 0,
      totalTrades: 0,
      netPnlText: "--",
      totalReturnText: "--%",
      profitFactorText: "--",
      maxDrawdownText: "--%",
      sharpeText: "--",
      avgDurationText: "--",
    };
  }

  const totalTrades = Math.max(0, Math.round(metrics.totalTrades || 0));
  const winsFromTrades = trades.length
    ? trades.filter((t) => t.pnl > 0).length
    : Math.round((Math.max(0, Math.min(100, metrics.winRatePct)) / 100) * totalTrades);
  const wins = Math.min(totalTrades, Math.max(0, winsFromTrades));
  const losses = Math.max(0, totalTrades - wins);
  const tone = getWinRateTone(metrics);

  const winWord = wins === 1 ? "Win" : "Wins";
  const tradeWord = totalTrades === 1 ? "Trade" : "Trades";
  const lossWord = losses === 1 ? "Loss" : "Losses";
  const winRateTooltip =
    totalTrades === 0
      ? "0 Wins out of 0 Trades (no signals triggered)"
      : `${wins} ${winWord} out of ${totalTrades} ${tradeWord} (${losses} ${lossWord})`;

  return {
    tone,
    winRateText: totalTrades > 0 ? `${metrics.winRatePct.toFixed(1)}%` : "--%",
    winRateTooltip,
    wins,
    losses,
    totalTrades,
    netPnlText: formatSignedCurrency(metrics.netProfitUsd),
    totalReturnText: formatSignedPct(metrics.totalReturnPct, 2),
    profitFactorText: formatProfitFactor(metrics.profitFactor),
    maxDrawdownText: `−${Math.abs(metrics.maxDrawdownPct).toFixed(2)}%`,
    sharpeText: metrics.sharpeRatio.toFixed(2),
    avgDurationText: `${metrics.avgTradeDurationBars.toFixed(1)} bars`,
  };
}

export const BacktestSummaryPanel: React.FC<BacktestSummaryPanelProps> = ({
  metrics,
  trades = [],
  isRunning = false,
  assetLabel,
}) => {
  const s = formatWinRateSummary(metrics, trades);
  const barPct =
    metrics && s.totalTrades > 0
      ? Math.max(0, Math.min(100, metrics.winRatePct))
      : 0;
  const pnlClass = !metrics
    ? "text-muted"
    : metrics.netProfitUsd >= 0
      ? "text-bull"
      : "text-bear";

  return (
    <section
      className="sb-wr-grid"
      aria-label={`Backtest Summary${assetLabel ? ` for ${assetLabel}` : ""}`}
      data-testid="backtest-summary-grid"
    >
      {/* Absolute first child: Prominent Win Rate Hero Card */}
      <div
        className={`sb-wr-hero ${s.tone}`}
        tabIndex={0}
        role="group"
        aria-label={`Win Rate ${s.winRateText}. ${s.winRateTooltip}`}
        data-testid="win-rate-hero"
      >
        <div className="sb-wr-tooltip" role="tooltip" data-testid="win-rate-tooltip">
          {s.winRateTooltip}
        </div>
        <div className="row-between" style={{ gap: 6 }}>
          <span className="stat-label" style={{ margin: 0 }}>
            Win Rate
          </span>
          <span
            className={`badge ${
              s.tone === "good"
                ? "badge-bull"
                : s.tone === "low"
                  ? "badge-bear"
                  : "badge-neutral"
            }`}
          >
            {isRunning
              ? "UPDATING…"
              : s.tone === "good"
                ? "≥ 50% EDGE"
                : s.tone === "low"
                  ? "< 50% RISK"
                  : "AWAITING RUN"}
          </span>
        </div>
        <div className="sb-wr-value mono" data-testid="win-rate-value">
          {s.winRateText}
        </div>
        <div className="sb-wr-sub">
          {s.totalTrades > 0
            ? `${s.wins} W / ${s.losses} L · ${s.totalTrades} trades`
            : "Hover for Wins / Total breakdown"}
        </div>
        <div className="sb-wr-bar" aria-hidden="true">
          <span style={{ width: `${barPct.toFixed(1)}%` }} />
        </div>
      </div>

      {/* Immediately adjacent side-by-side core metrics */}
      <div className="sb-wr-metrics">
        <div className="stat-card" data-testid="metric-net-pnl">
          <div className="stat-label">Net P&amp;L</div>
          <div className={`stat-value mono ${pnlClass}`}>{s.netPnlText}</div>
          <div className="text-muted mono" style={{ fontSize: 10.5, marginTop: 2 }}>
            {s.totalReturnText}
          </div>
        </div>

        <div className="stat-card" data-testid="metric-total-trades">
          <div className="stat-label">Total Trades</div>
          <div className="stat-value mono">{metrics ? s.totalTrades : "--"}</div>
          <div className="text-muted mono" style={{ fontSize: 10.5, marginTop: 2 }}>
            {metrics ? `${s.wins}W · ${s.losses}L` : "-- W · -- L"}
          </div>
        </div>

        <div className="stat-card" data-testid="metric-profit-factor">
          <div className="stat-label">Profit Factor</div>
          <div className="stat-value mono">{s.profitFactorText}</div>
          <div className="text-muted mono" style={{ fontSize: 10.5, marginTop: 2 }}>
            Sharpe {s.sharpeText}
          </div>
        </div>

        <div className="stat-card" data-testid="metric-max-drawdown">
          <div className="stat-label">Max Drawdown</div>
          <div className={`stat-value mono ${metrics ? "text-bear" : "text-muted"}`}>
            {s.maxDrawdownText}
          </div>
          <div className="text-muted mono" style={{ fontSize: 10.5, marginTop: 2 }}>
            Avg {s.avgDurationText}
          </div>
        </div>
      </div>
    </section>
  );
};

export default BacktestSummaryPanel;
