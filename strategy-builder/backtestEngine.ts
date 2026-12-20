// NexoPulse – Deterministic Zero-Look-Ahead Backtest Engine (TypeScript)
// Signals are evaluated STRICTLY on bar close (i) and filled at NEXT bar open (i + 1).
import type { BacktestConfig, BacktestMetrics, BacktestTrade, OHLCVBar, StrategyAST, StrategyCondition } from "./types";

function calcEMA(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  if (values.length < period) return out;
  const k = 2 / (period + 1);
  let sum = 0;
  for (let i = 0; i < period; i++) sum += values[i];
  let prev = sum / period;
  out[period - 1] = prev;
  for (let i = period; i < values.length; i++) {
    prev = values[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

function calcSMA(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    sum += values[i];
    if (i >= period) sum -= values[i - period];
    if (i >= period - 1) out[i] = sum / period;
  }
  return out;
}

function calcRSI(values: number[], period = 14): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  if (values.length <= period) return out;
  let gain = 0;
  let loss = 0;
  for (let i = 1; i <= period; i++) {
    const d = values[i] - values[i - 1];
    if (d >= 0) gain += d;
    else loss -= d;
  }
  let avgGain = gain / period;
  let avgLoss = loss / period;
  out[period] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  for (let i = period + 1; i < values.length; i++) {
    const d = values[i] - values[i - 1];
    avgGain = (avgGain * (period - 1) + Math.max(0, d)) / period;
    avgLoss = (avgLoss * (period - 1) + Math.max(0, -d)) / period;
    out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
  }
  return out;
}

function seriesValue(
  ind: string,
  period: number,
  i: number,
  bars: OHLCVBar[],
  closes: number[],
  cache: Map<string, (number | null)[]>,
): number | null {
  if (ind === "PRICE") return bars[i]?.close ?? null;
  if (ind === "VOLUME") return bars[i]?.volume ?? null;
  const key = `${ind}_${period}`;
  if (!cache.has(key)) {
    if (ind === "RSI") cache.set(key, calcRSI(closes, period || 14));
    else if (ind === "EMA") cache.set(key, calcEMA(closes, period || 20));
    else if (ind === "SMA") cache.set(key, calcSMA(closes, period || 20));
    else cache.set(key, calcEMA(closes, period || 12));
  }
  return cache.get(key)?.[i] ?? null;
}

function evalCond(c: StrategyCondition, i: number, bars: OHLCVBar[], closes: number[], cache: Map<string, (number | null)[]>): boolean {
  const lhs = seriesValue(c.indicator, c.period, i, bars, closes, cache);
  const rhs = c.compareTo === "value" ? c.value : seriesValue(c.compareTo, c.comparePeriod || c.period, i, bars, closes, cache);
  if (lhs === null || rhs === null) return false;
  if (c.operator === "<") return lhs < rhs;
  if (c.operator === "<=") return lhs <= rhs;
  if (c.operator === ">") return lhs > rhs;
  if (c.operator === ">=") return lhs >= rhs;
  const lhsPrev = i > 0 ? seriesValue(c.indicator, c.period, i - 1, bars, closes, cache) : null;
  const rhsPrev = c.compareTo === "value" ? c.value : (i > 0 ? seriesValue(c.compareTo, c.comparePeriod || c.period, i - 1, bars, closes, cache) : null);
  if (lhsPrev === null || rhsPrev === null) return false;
  return c.operator === "crosses_above" ? lhsPrev <= rhsPrev && lhs > rhs : lhsPrev >= rhsPrev && lhs < rhs;
}

export function runBacktest(bars: OHLCVBar[], strategy: StrategyAST, cfg: BacktestConfig): {
  metrics: BacktestMetrics;
  trades: BacktestTrade[];
  equityCurve: { time: number; equity: number; buyHold: number }[];
} {
  const closes = bars.map((b) => b.close);
  const cache = new Map<string, (number | null)[]>();
  const feeRate = cfg.feesPct / 100;
  const slipRate = cfg.slippagePct / 100;
  const isLong = strategy.side === "long";

  let cash = cfg.initialCapital;
  let posQty = 0;
  let entryPrice = 0;
  let entryIdx = 0;
  let entryFee = 0;
  let peakPrice = 0;
  let troughPrice = Infinity;
  let pendingEntry = false;
  let pendingExit = false;

  const trades: BacktestTrade[] = [];
  const equityCurve: { time: number; equity: number; buyHold: number }[] = [];
  const firstClose = bars[0]?.close || 1;

  for (let i = 0; i < bars.length; i++) {
    const b = bars[i];

    // 1. Execute pending signals strictly at CURRENT bar OPEN (zero look-ahead!)
    if (pendingEntry && posQty === 0) {
      const budget = strategy.positionSizing.mode === "fixed_usd"
        ? Math.min(cash, strategy.positionSizing.fixedUsd)
        : cash * (strategy.positionSizing.allocationPct / 100);
      const fill = isLong ? b.open * (1 + slipRate) : b.open * (1 - slipRate);
      const qty = fill > 0 ? (budget / (1 + feeRate)) / fill : 0;
      if (qty > 0) {
        const notional = qty * fill;
        entryFee = notional * feeRate;
        cash -= notional + entryFee;
        posQty = qty;
        entryPrice = fill;
        entryIdx = i;
        peakPrice = fill;
        troughPrice = fill;
      }
      pendingEntry = false;
    }

    if (pendingExit && posQty > 0) {
      const fill = isLong ? b.open * (1 - slipRate) : b.open * (1 + slipRate);
      const notional = posQty * fill;
      const exitFee = notional * feeRate;
      const grossPnl = isLong ? (fill - entryPrice) * posQty : (entryPrice - fill) * posQty;
      const pnl = grossPnl - entryFee - exitFee;
      cash += entryPrice * posQty + grossPnl - exitFee;
      trades.push({
        id: `T-${trades.length + 1}`,
        side: strategy.side,
        entryIndex: entryIdx,
        exitIndex: i,
        entryTime: bars[entryIdx].time,
        exitTime: b.time,
        entryPrice,
        exitPrice: fill,
        size: posQty,
        pnl,
        pnlPct: ((pnl / (entryPrice * posQty)) * 100),
        fees: entryFee + exitFee,
        exitReason: "INDICATOR_EXIT",
        durationBars: i - entryIdx,
      });
      posQty = 0;
      pendingExit = false;
    }

    // 2. Check intrabar Stop-Loss / Trailing Stop / Take-Profit
    if (posQty > 0) {
      if (b.high > peakPrice) peakPrice = b.high;
      if (b.low < troughPrice) troughPrice = b.low;
      const slLevel = isLong ? entryPrice * (1 - strategy.exit.stopLossPct / 100) : entryPrice * (1 + strategy.exit.stopLossPct / 100);
      const tpLast = strategy.exit.takeProfits[strategy.exit.takeProfits.length - 1]?.pct ?? 8;
      const tpLevel = isLong ? entryPrice * (1 + tpLast / 100) : entryPrice * (1 - tpLast / 100);
      const trailPct = strategy.exit.trailingStopPct;
      const trailHit = trailPct
        ? (isLong ? b.low <= peakPrice * (1 - trailPct / 100) : b.high >= troughPrice * (1 + trailPct / 100))
        : false;
      const slHit = isLong ? b.low <= slLevel : b.high >= slLevel;
      const tpHit = isLong ? b.high >= tpLevel : b.low <= tpLevel;

      if (slHit || trailHit || tpHit) {
        const rawFill = slHit ? slLevel : trailHit ? (isLong ? peakPrice * (1 - (trailPct ?? 0) / 100) : troughPrice * (1 + (trailPct ?? 0) / 100)) : tpLevel;
        const fill = isLong ? rawFill * (1 - slipRate) : rawFill * (1 + slipRate);
        const exitFee = posQty * fill * feeRate;
        const grossPnl = isLong ? (fill - entryPrice) * posQty : (entryPrice - fill) * posQty;
        const pnl = grossPnl - entryFee - exitFee;
        cash += entryPrice * posQty + grossPnl - exitFee;
        trades.push({
          id: `T-${trades.length + 1}`,
          side: strategy.side,
          entryIndex: entryIdx,
          exitIndex: i,
          entryTime: bars[entryIdx].time,
          exitTime: b.time,
          entryPrice,
          exitPrice: fill,
          size: posQty,
          pnl,
          pnlPct: (pnl / (entryPrice * posQty)) * 100,
          fees: entryFee + exitFee,
          exitReason: slHit ? "SL" : trailHit ? "TRAILING_SL" : "TP3",
          durationBars: i - entryIdx,
        });
        posQty = 0;
      }
    }

    // 3. Evaluate rules strictly at bar CLOSE for NEXT bar fill
    if (i < bars.length - 1) {
      if (posQty === 0 && strategy.entry.conditions.length > 0) {
        const match = strategy.entry.logic === "OR"
          ? strategy.entry.conditions.some((c) => evalCond(c, i, bars, closes, cache))
          : strategy.entry.conditions.every((c) => evalCond(c, i, bars, closes, cache));
        if (match) pendingEntry = true;
      } else if (posQty > 0 && strategy.exit.conditions.length > 0) {
        if (strategy.exit.conditions.some((c) => evalCond(c, i, bars, closes, cache))) {
          pendingExit = true;
        }
      }
    }

    const markEquity = cash + (posQty > 0 ? posQty * entryPrice + (isLong ? (b.close - entryPrice) : (entryPrice - b.close)) * posQty : 0);
    const buyHold = cfg.initialCapital * (b.close / firstClose);
    equityCurve.push({ time: b.time, equity: markEquity, buyHold });
  }

  const finalEq = equityCurve[equityCurve.length - 1]?.equity ?? cfg.initialCapital;
  const netProfitUsd = finalEq - cfg.initialCapital;
  const wins = trades.filter((t) => t.pnl > 0);
  const losses = trades.filter((t) => t.pnl <= 0);
  const grossWin = wins.reduce((s, t) => s + t.pnl, 0);
  const grossLoss = Math.abs(losses.reduce((s, t) => s + t.pnl, 0));

  let peak = cfg.initialCapital;
  let maxDd = 0;
  const rets: number[] = [];
  for (let i = 0; i < equityCurve.length; i++) {
    const eq = equityCurve[i].equity;
    if (eq > peak) peak = eq;
    const dd = peak > 0 ? ((peak - eq) / peak) * 100 : 0;
    if (dd > maxDd) maxDd = dd;
    if (i > 0 && equityCurve[i - 1].equity > 0) {
      rets.push((eq - equityCurve[i - 1].equity) / equityCurve[i - 1].equity);
    }
  }
  const meanRet = rets.length ? rets.reduce((a, b) => a + b, 0) / rets.length : 0;
  const stdRet = rets.length ? Math.sqrt(rets.reduce((s, r) => s + (r - meanRet) ** 2, 0) / rets.length) : 0;
  const sharpeRatio = stdRet > 0 ? (meanRet / stdRet) * Math.sqrt(cfg.barsPerYear ?? 252) : 0;

  return {
    metrics: {
      totalReturnPct: (netProfitUsd / cfg.initialCapital) * 100,
      netProfitUsd,
      buyHoldReturnPct: ((bars[bars.length - 1]?.close ?? firstClose) / firstClose - 1) * 100,
      winRatePct: trades.length ? (wins.length / trades.length) * 100 : 0,
      maxDrawdownPct: maxDd,
      sharpeRatio,
      profitFactor: grossLoss > 0 ? grossWin / grossLoss : grossWin > 0 ? 99.9 : 0,
      totalTrades: trades.length,
      avgTradeDurationBars: trades.length ? trades.reduce((s, t) => s + t.durationBars, 0) / trades.length : 0,
    },
    trades,
    equityCurve,
  };
}
