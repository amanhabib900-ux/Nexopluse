/* NexoPulse – Cancellable Backtest Web Worker (Zero Look-Ahead + Fee/Slippage/Gap Modeling) */
self.onmessage = function (evt) {
  const { id, bars, config, strategy } = evt.data || {};
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  try {
    const result = runWorkerBacktest(bars || [], config || {}, strategy || null, (pct) => {
      self.postMessage({ id, type: 'PROGRESS', pct });
    });
    const elapsed = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;
    result.durationMs = Number(elapsed.toFixed(2));
    self.postMessage({ id, type: 'DONE', ok: true, result });
  } catch (err) {
    self.postMessage({ id, type: 'ERROR', ok: false, error: err && err.message ? err.message : 'Backtest worker error' });
  }
};

function calcEMA(vals, p) {
  const out = new Array(vals.length).fill(null);
  if (vals.length < p) return out;
  const k = 2 / (p + 1);
  let sum = 0;
  for (let i = 0; i < p; i++) sum += vals[i];
  let prev = sum / p;
  out[p - 1] = prev;
  for (let i = p; i < vals.length; i++) {
    prev = vals[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
}

function calcSMA(vals, p) {
  const out = new Array(vals.length).fill(null);
  let sum = 0;
  for (let i = 0; i < vals.length; i++) {
    sum += vals[i];
    if (i >= p) sum -= vals[i - p];
    if (i >= p - 1) out[i] = sum / p;
  }
  return out;
}

function calcRSI(vals, p) {
  const out = new Array(vals.length).fill(null);
  if (vals.length <= p) return out;
  let g = 0, l = 0;
  for (let i = 1; i <= p; i++) {
    const d = vals[i] - vals[i - 1];
    if (d >= 0) g += d; else l -= d;
  }
  let ag = g / p, al = l / p;
  out[p] = al === 0 ? 100 : 100 - 100 / (1 + ag / al);
  for (let i = p + 1; i < vals.length; i++) {
    const d = vals[i] - vals[i - 1];
    ag = (ag * (p - 1) + Math.max(0, d)) / p;
    al = (al * (p - 1) + Math.max(0, -d)) / p;
    out[i] = al === 0 ? 100 : 100 - 100 / (1 + ag / al);
  }
  return out;
}

function runWorkerBacktest(bars, cfg, strat, onProgress) {
  const initialCapital = Math.max(10, Number(cfg.initialCapital || 10000));
  const feeRate = Math.max(0, Number(cfg.feesPct || 0.1)) / 100;
  const slipRate = Math.max(0, Number(cfg.slippagePct || 0.05)) / 100;
  const slPct = Math.max(0.2, Number((strat && strat.exit && strat.exit.stopLossPct) ?? cfg.stopLossPct ?? 3));
  const tps = (strat && strat.exit && Array.isArray(strat.exit.takeProfits) && strat.exit.takeProfits.length)
    ? strat.exit.takeProfits
    : [{ pct: Math.max(0.2, Number(cfg.takeProfitPct || 9)), allocPct: 100 }];
  const topTpPct = Number(tps[tps.length - 1].pct || 9);
  const trailPct = (strat && strat.exit && strat.exit.trailingStopPct) ? Number(strat.exit.trailingStopPct) : null;
  const allocPct = Math.max(5, Math.min(100, Number((strat && strat.positionSizing && strat.positionSizing.allocationPct) ?? cfg.allocationPct ?? 35))) / 100;
  const isLong = ((strat && strat.side) || cfg.side) !== 'short';

  const closes = bars.map((b) => b.close);
  const cache = {};
  const getSeries = (ind, period) => {
    if (ind === 'PRICE') return closes;
    if (ind === 'VOLUME') return bars.map((b) => b.volume);
    const key = `${ind}_${period}`;
    if (!cache[key]) {
      cache[key] = ind === 'RSI' ? calcRSI(closes, period || 14)
        : ind === 'SMA' ? calcSMA(closes, period || 20)
        : calcEMA(closes, period || 20);
    }
    return cache[key];
  };

  const evalCond = (c, i) => {
    const la = getSeries(c.indicator, c.period);
    const ra = c.compareTo === 'value' ? null : getSeries(c.compareTo, c.comparePeriod || c.period);
    const l = la[i], r = ra ? ra[i] : Number(c.value);
    if (l === null || l === undefined || r === null || r === undefined) return false;
    if (c.operator === '<') return l < r;
    if (c.operator === '<=') return l <= r;
    if (c.operator === '>') return l > r;
    if (c.operator === '>=') return l >= r;
    if (i === 0) return false;
    const lp = la[i - 1], rp = ra ? ra[i - 1] : Number(c.value);
    if (lp === null || rp === null) return false;
    return c.operator === 'crosses_above' ? (lp <= rp && l > r) : (lp >= rp && l < r);
  };

  const rsiFallback = calcRSI(closes, 14);
  const emaFast = calcEMA(closes, 20);
  const emaSlow = calcEMA(closes, 50);

  let cash = initialCapital, qty = 0, entryPrice = 0, entryIdx = 0, entryFee = 0;
  let peakPx = 0, troughPx = Infinity, pendingEntry = false, pendingExit = false;
  const trades = [], equityCurve = [], drawdownCurve = [];
  const firstClose = bars[0] ? bars[0].close : 1;
  let peakEq = initialCapital, maxDrawdownPct = 0;

  const closePos = (idx, rawFill, reason) => {
    const fill = isLong ? rawFill * (1 - slipRate) : rawFill * (1 + slipRate);
    const exitFee = qty * fill * feeRate;
    const gross = isLong ? (fill - entryPrice) * qty : (entryPrice - fill) * qty;
    const pnl = gross - entryFee - exitFee;
    cash += entryPrice * qty + gross - exitFee;
    trades.push({
      id: 'T-' + (trades.length + 1),
      tradeSeq: trades.length + 1,
      side: isLong ? 'LONG' : 'SHORT',
      entryIndex: entryIdx,
      exitIndex: idx,
      entryTime: bars[entryIdx].time,
      exitTime: bars[idx].time,
      entryPrice,
      exitPrice: fill,
      size: qty,
      grossPnl: gross,
      pnl,
      pnlPct: entryPrice * qty > 0 ? (pnl / (entryPrice * qty)) * 100 : 0,
      fees: entryFee + exitFee,
      exitReason: reason,
      durationBars: Math.max(1, idx - entryIdx)
    });
    qty = 0;
  };

  const progStep = Math.max(25, Math.floor(bars.length / 8));
  for (let i = 0; i < bars.length; i++) {
    if (onProgress && bars.length >= 60 && i > 0 && i % progStep === 0) {
      onProgress(Math.min(96, Math.round((i / bars.length) * 100)));
    }
    const b = bars[i];

    // 1. Execute strictly at CURRENT bar open (zero look-ahead)
    if (pendingEntry && qty === 0) {
      const budget = cash * allocPct;
      const fill = isLong ? b.open * (1 + slipRate) : b.open * (1 - slipRate);
      const q = fill > 0 ? (budget / (1 + feeRate)) / fill : 0;
      if (q > 0) {
        entryFee = q * fill * feeRate;
        cash -= q * fill + entryFee;
        qty = q; entryPrice = fill; entryIdx = i; peakPx = fill; troughPx = fill;
      }
      pendingEntry = false;
    }

    if (pendingExit && qty > 0) {
      closePos(i, b.open, 'INDICATOR_EXIT');
      pendingExit = false;
    }

    // 2. Intrabar SL / Gap-Aware SL / Trailing SL / TP check
    if (qty > 0) {
      if (b.high > peakPx) peakPx = b.high;
      if (b.low < troughPx) troughPx = b.low;
      const slPx = isLong ? entryPrice * (1 - slPct / 100) : entryPrice * (1 + slPct / 100);
      const tpPx = isLong ? entryPrice * (1 + topTpPct / 100) : entryPrice * (1 - topTpPct / 100);
      const gapSl = isLong ? b.open <= slPx : b.open >= slPx;
      const gapTp = isLong ? b.open >= tpPx : b.open <= tpPx;
      const slHit = isLong ? b.low <= slPx : b.high >= slPx;
      const tpHit = isLong ? b.high >= tpPx : b.low <= tpPx;
      const trailPx = trailPct ? (isLong ? peakPx * (1 - trailPct / 100) : troughPx * (1 + trailPct / 100)) : null;
      const trailHit = trailPx !== null && (isLong ? b.low <= trailPx : b.high >= trailPx);

      if (gapSl) closePos(i, b.open, 'SL_GAP');
      else if (gapTp) closePos(i, b.open, 'TP_GAP');
      else if (slHit) closePos(i, slPx, 'SL');
      else if (trailHit) closePos(i, trailPx, 'TRAILING_SL');
      else if (tpHit) closePos(i, tpPx, `TP${Math.min(3, tps.length)}`);
    }

    // 3. Evaluate rules strictly on bar CLOSE for NEXT bar fill
    if (i < bars.length - 1) {
      if (qty === 0) {
        let hit = false;
        if (strat && strat.entry && Array.isArray(strat.entry.conditions) && strat.entry.conditions.length) {
          hit = strat.entry.logic === 'OR'
            ? strat.entry.conditions.some((c) => evalCond(c, i))
            : strat.entry.conditions.every((c) => evalCond(c, i));
        } else if (rsiFallback[i] !== null && emaFast[i] !== null && emaSlow[i] !== null) {
          hit = isLong ? (rsiFallback[i] < 48 && emaFast[i] >= emaSlow[i] * 0.992) || rsiFallback[i] < 34 : rsiFallback[i] > 62;
        }
        if (hit) pendingEntry = true;
      } else {
        const exitConds = (strat && strat.exit && Array.isArray(strat.exit.conditions)) ? strat.exit.conditions : [];
        if (exitConds.length) {
          if (exitConds.some((c) => evalCond(c, i))) pendingExit = true;
        } else if (rsiFallback[i] !== null && (isLong ? rsiFallback[i] >= 70 : rsiFallback[i] <= 32)) {
          pendingExit = true;
        }
      }
    }

    const eq = cash + (qty > 0 ? qty * entryPrice + (isLong ? b.close - entryPrice : entryPrice - b.close) * qty : 0);
    if (eq > peakEq) peakEq = eq;
    const ddPct = peakEq > 0 ? ((peakEq - eq) / peakEq) * 100 : 0;
    if (ddPct > maxDrawdownPct) maxDrawdownPct = ddPct;
    equityCurve.push({ time: b.time, equity: eq, buyHold: initialCapital * (b.close / firstClose) });
    drawdownCurve.push({ time: b.time, ddPct });
  }

  if (qty > 0 && bars.length) closePos(bars.length - 1, bars[bars.length - 1].close, 'EOD');

  const finalEq = equityCurve.length ? equityCurve[equityCurve.length - 1].equity : initialCapital;
  const netProfitUsd = finalEq - initialCapital;
  const wins = trades.filter((t) => t.pnl > 0);
  const losses = trades.filter((t) => t.pnl <= 0);
  const grossWin = wins.reduce((s, t) => s + t.pnl, 0);
  const grossLoss = Math.abs(losses.reduce((s, t) => s + t.pnl, 0));
  const rets = [];
  for (let i = 1; i < equityCurve.length; i++) {
    const prev = equityCurve[i - 1].equity;
    if (prev > 0) rets.push((equityCurve[i].equity - prev) / prev);
  }
  const mean = rets.length ? rets.reduce((a, b) => a + b, 0) / rets.length : 0;
  const std = rets.length ? Math.sqrt(rets.reduce((s, r) => s + (r - mean) ** 2, 0) / rets.length) : 0;
  const sharpeRatio = std > 0 ? (mean / std) * Math.sqrt(252) : 0;

  return {
    metrics: {
      totalReturnPct: (netProfitUsd / initialCapital) * 100,
      netProfitUsd,
      buyHoldReturnPct: bars.length ? ((bars[bars.length - 1].close / firstClose) - 1) * 100 : 0,
      winRatePct: trades.length ? (wins.length / trades.length) * 100 : 0,
      maxDrawdownPct,
      sharpeRatio,
      profitFactor: grossLoss > 0 ? grossWin / grossLoss : (grossWin > 0 ? 99.9 : 0),
      totalTrades: trades.length,
      avgTradeDurationBars: trades.length ? trades.reduce((s, t) => s + t.durationBars, 0) / trades.length : 0
    },
    equityCurve,
    drawdownCurve,
    trades
  };
}
