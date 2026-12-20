/* NexoPulse – Real Mathematical Technical Analysis Engine */
(function (TV) {
  function sma(values, period) {
    const out = new Array(values.length).fill(null);
    if (period <= 0 || values.length < period) return out;
    let sum = 0;
    for (let i = 0; i < values.length; i++) {
      sum += values[i];
      if (i >= period) sum -= values[i - period];
      if (i >= period - 1) out[i] = sum / period;
    }
    return out;
  }

  function ema(values, period) {
    const out = new Array(values.length).fill(null);
    if (period <= 0 || values.length < period) return out;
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

  function bollinger(values, period, stdMult) {
    const p = period || 20;
    const mult = stdMult || 2;
    const mid = sma(values, p);
    const upper = new Array(values.length).fill(null);
    const lower = new Array(values.length).fill(null);
    const width = new Array(values.length).fill(null);
    for (let i = p - 1; i < values.length; i++) {
      let sq = 0;
      for (let j = i - p + 1; j <= i; j++) {
        const d = values[j] - mid[i];
        sq += d * d;
      }
      const sd = Math.sqrt(sq / p);
      upper[i] = mid[i] + mult * sd;
      lower[i] = mid[i] - mult * sd;
      width[i] = mid[i] ? ((upper[i] - lower[i]) / mid[i]) * 100 : 0;
    }
    return { upper, mid, lower, width };
  }

  function rsi(values, period) {
    const p = period || 14;
    const out = new Array(values.length).fill(null);
    if (values.length <= p) return out;
    let gainSum = 0;
    let lossSum = 0;
    for (let i = 1; i <= p; i++) {
      const diff = values[i] - values[i - 1];
      if (diff >= 0) gainSum += diff;
      else lossSum += -diff;
    }
    let avgGain = gainSum / p;
    let avgLoss = lossSum / p;
    out[p] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);

    for (let i = p + 1; i < values.length; i++) {
      const diff = values[i] - values[i - 1];
      const gain = diff > 0 ? diff : 0;
      const loss = diff < 0 ? -diff : 0;
      avgGain = (avgGain * (p - 1) + gain) / p;
      avgLoss = (avgLoss * (p - 1) + loss) / p;
      out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + avgGain / avgLoss);
    }
    return out;
  }

  function macd(values, fast, slow, signalP) {
    const f = fast || 12;
    const s = slow || 26;
    const sig = signalP || 9;
    const eFast = ema(values, f);
    const eSlow = ema(values, s);
    const line = values.map((_, i) => (eFast[i] !== null && eSlow[i] !== null ? eFast[i] - eSlow[i] : null));

    const validIdx = [];
    const validVals = [];
    for (let i = 0; i < line.length; i++) {
      if (line[i] !== null) {
        validIdx.push(i);
        validVals.push(line[i]);
      }
    }
    const sigRaw = ema(validVals, sig);
    const signal = new Array(values.length).fill(null);
    const hist = new Array(values.length).fill(null);
    for (let k = 0; k < validIdx.length; k++) {
      const idx = validIdx[k];
      signal[idx] = sigRaw[k];
      hist[idx] = sigRaw[k] !== null ? line[idx] - sigRaw[k] : null;
    }
    return { line, signal, hist };
  }

  function atr(candles, period) {
    const p = period || 14;
    const tr = candles.map((c, i) => {
      if (i === 0) return c.high - c.low;
      const pc = candles[i - 1].close;
      return Math.max(c.high - c.low, Math.abs(c.high - pc), Math.abs(c.low - pc));
    });
    return sma(tr, p);
  }

  function fibonacci(candles, startIdx, endIdx) {
    const slice = candles.slice(startIdx || 0, endIdx || candles.length);
    if (!slice.length) return null;
    let hi = -Infinity;
    let lo = Infinity;
    let hiIdx = 0;
    let loIdx = 0;
    slice.forEach((c, i) => {
      if (c.high > hi) { hi = c.high; hiIdx = i; }
      if (c.low < lo) { lo = c.low; loIdx = i; }
    });
    const range = hi - lo;
    const bullishSwing = loIdx < hiIdx;
    const ratios = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
    const levels = ratios.map((r) => ({
      ratio: r,
      label: (r * 100).toFixed(1).replace('.0', '') + '%',
      price: bullishSwing ? hi - range * r : lo + range * r
    }));
    return { high: hi, low: lo, bullishSwing, levels };
  }

  function detectSupportResistance(candles, lookback) {
    const slice = candles.slice(-(lookback || 120));
    if (slice.length < 15) return { supports: [], resistances: [] };
    const pivots = [];
    const w = 3;
    for (let i = w; i < slice.length - w; i++) {
      let isHigh = true;
      let isLow = true;
      for (let j = i - w; j <= i + w; j++) {
        if (j === i) continue;
        if (slice[j].high >= slice[i].high) isHigh = false;
        if (slice[j].low <= slice[i].low) isLow = false;
      }
      if (isHigh) pivots.push({ price: slice[i].high, type: 'R' });
      if (isLow) pivots.push({ price: slice[i].low, type: 'S' });
    }
    const lastPrice = slice[slice.length - 1].close;
    const tolerance = lastPrice * 0.008;

    // Cluster nearby pivots
    const clusters = [];
    pivots.sort((a, b) => a.price - b.price).forEach((p) => {
      const existing = clusters.find((cl) => Math.abs(cl.avg - p.price) <= tolerance);
      if (existing) {
        existing.prices.push(p.price);
        existing.avg = existing.prices.reduce((s, v) => s + v, 0) / existing.prices.length;
        existing.touches += 1;
      } else {
        clusters.push({ avg: p.price, prices: [p.price], touches: 1 });
      }
    });

    const resistances = clusters
      .filter((c) => c.avg > lastPrice * 1.001)
      .sort((a, b) => a.avg - b.avg)
      .slice(0, 3);
    const supports = clusters
      .filter((c) => c.avg < lastPrice * 0.999)
      .sort((a, b) => b.avg - a.avg)
      .slice(0, 3);

    return { supports, resistances };
  }

  function autoTrendline(candles, lookback) {
    const n = candles.length;
    const len = Math.min(lookback || 70, n);
    const start = n - len;
    const slice = candles.slice(start);
    const closes = slice.map((c) => c.close);
    // Linear regression
    let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
    for (let i = 0; i < len; i++) {
      sumX += i;
      sumY += closes[i];
      sumXY += i * closes[i];
      sumXX += i * i;
    }
    const denom = len * sumXX - sumX * sumX || 1;
    const slope = (len * sumXY - sumX * sumY) / denom;
    const intercept = (sumY - slope * sumX) / len;
    // Upper/lower channel from residuals
    let maxRes = -Infinity;
    let minRes = Infinity;
    for (let i = 0; i < len; i++) {
      const reg = intercept + slope * i;
      maxRes = Math.max(maxRes, slice[i].high - reg);
      minRes = Math.min(minRes, slice[i].low - reg);
    }
    const dir = slope / (closes[0] || 1) > 0.00018 ? 'bullish' : slope / (closes[0] || 1) < -0.00018 ? 'bearish' : 'sideways';
    return {
      startIdx: start,
      endIdx: n - 1,
      startPrice: intercept,
      endPrice: intercept + slope * (len - 1),
      upperOffset: maxRes,
      lowerOffset: minRes,
      slope,
      direction: dir
    };
  }

  function volumeAnalysis(candles) {
    const vols = candles.map((c) => c.volume);
    const vSma = sma(vols, 20);
    const lastVol = vols[vols.length - 1] || 0;
    const avgVol = vSma[vSma.length - 1] || lastVol || 1;
    const ratio = lastVol / avgVol;
    const recent = candles.slice(-20);
    let buyVol = 0, sellVol = 0;
    recent.forEach((c) => {
      if (c.close >= c.open) buyVol += c.volume;
      else sellVol += c.volume;
    });
    const totalRecent = buyVol + sellVol || 1;
    const buyPct = Math.round((buyVol / totalRecent) * 100);
    return {
      sma20: vSma,
      lastVol,
      avgVol,
      ratio,
      spike: ratio >= 1.5,
      buyPct,
      sellPct: 100 - buyPct
    };
  }

  function lastValid(arr) {
    for (let i = arr.length - 1; i >= 0; i--) {
      if (arr[i] !== null && arr[i] !== undefined && !isNaN(arr[i])) return arr[i];
    }
    return null;
  }

  function analyze(candles) {
    const closes = candles.map((c) => c.close);
    const lastClose = closes[closes.length - 1] || 0;
    const sma20 = sma(closes, 20);
    const sma50 = sma(closes, 50);
    const ema20 = ema(closes, 20);
    const ema50 = ema(closes, 50);
    const bb = bollinger(closes, 20, 2);
    const rsiArr = rsi(closes, 14);
    const macdObj = macd(closes, 12, 26, 9);
    const atrArr = atr(candles, 14);
    const sr = detectSupportResistance(candles, 120);
    const fib = fibonacci(candles, Math.max(0, candles.length - 100), candles.length);
    const trend = autoTrendline(candles, 70);
    const vol = volumeAnalysis(candles);

    const vRsi = lastValid(rsiArr) ?? 50;
    const vMacd = lastValid(macdObj.line) ?? 0;
    const vSig = lastValid(macdObj.signal) ?? 0;
    const vHist = lastValid(macdObj.hist) ?? 0;
    const vSma20 = lastValid(sma20) ?? lastClose;
    const vSma50 = lastValid(sma50) ?? lastClose;
    const vEma20 = lastValid(ema20) ?? lastClose;
    const vEma50 = lastValid(ema50) ?? lastClose;
    const vBbUp = lastValid(bb.upper) ?? lastClose * 1.02;
    const vBbLo = lastValid(bb.lower) ?? lastClose * 0.98;
    const vBbWidth = lastValid(bb.width) ?? 0;
    const vAtr = lastValid(atrArr) ?? lastClose * 0.015;

    // Composite score (-5 to +5)
    let score = 0;
    const factors = [];

    if (lastClose > vEma20 && vEma20 > vEma50) {
      score += 2;
      factors.push({ name: 'EMA Trend (20/50)', reading: 'Price > EMA20 > EMA50', bias: 'bullish' });
    } else if (lastClose < vEma20 && vEma20 < vEma50) {
      score -= 2;
      factors.push({ name: 'EMA Trend (20/50)', reading: 'Price < EMA20 < EMA50', bias: 'bearish' });
    } else {
      factors.push({ name: 'EMA Trend (20/50)', reading: 'Mixed / Crossing', bias: 'neutral' });
    }

    if (vMacd > vSig && vHist > 0) {
      score += 1;
      factors.push({ name: 'MACD (12,26,9)', reading: `Hist +${vHist.toFixed(Math.abs(vHist) < 0.01 ? 5 : 3)}`, bias: 'bullish' });
    } else if (vMacd < vSig && vHist < 0) {
      score -= 1;
      factors.push({ name: 'MACD (12,26,9)', reading: `Hist ${vHist.toFixed(Math.abs(vHist) < 0.01 ? 5 : 3)}`, bias: 'bearish' });
    } else {
      factors.push({ name: 'MACD (12,26,9)', reading: 'Flat / Transitioning', bias: 'neutral' });
    }

    if (vRsi < 32) {
      score += 1;
      factors.push({ name: 'RSI (14)', reading: `${vRsi.toFixed(1)} (Oversold)`, bias: 'bullish' });
    } else if (vRsi > 68) {
      score -= 1;
      factors.push({ name: 'RSI (14)', reading: `${vRsi.toFixed(1)} (Overbought)`, bias: 'bearish' });
    } else if (vRsi >= 54) {
      score += 0.5;
      factors.push({ name: 'RSI (14)', reading: `${vRsi.toFixed(1)} (Bullish bias)`, bias: 'bullish' });
    } else if (vRsi <= 46) {
      score -= 0.5;
      factors.push({ name: 'RSI (14)', reading: `${vRsi.toFixed(1)} (Bearish bias)`, bias: 'bearish' });
    } else {
      factors.push({ name: 'RSI (14)', reading: `${vRsi.toFixed(1)} (Neutral)`, bias: 'neutral' });
    }

    const bbPos = vBbUp > vBbLo ? (lastClose - vBbLo) / (vBbUp - vBbLo) : 0.5;
    if (bbPos < 0.18) {
      score += 0.5;
      factors.push({ name: 'Bollinger (20,2)', reading: `Lower band (${(bbPos * 100).toFixed(0)}%)`, bias: 'bullish' });
    } else if (bbPos > 0.82) {
      score -= 0.5;
      factors.push({ name: 'Bollinger (20,2)', reading: `Upper band (${(bbPos * 100).toFixed(0)}%)`, bias: 'bearish' });
    } else {
      factors.push({ name: 'Bollinger (20,2)', reading: `Mid-channel (${(bbPos * 100).toFixed(0)}%)`, bias: 'neutral' });
    }

    if (vol.buyPct >= 58) {
      score += 0.5;
      factors.push({ name: 'Volume Flow', reading: `${vol.buyPct}% buy-side`, bias: 'bullish' });
    } else if (vol.buyPct <= 42) {
      score -= 0.5;
      factors.push({ name: 'Volume Flow', reading: `${vol.sellPct}% sell-side`, bias: 'bearish' });
    } else {
      factors.push({ name: 'Volume Flow', reading: `Balanced (${vol.buyPct}/${vol.sellPct})`, bias: 'neutral' });
    }

    const action = score >= 1.5 ? 'BUY' : score <= -1.5 ? 'SELL' : 'HOLD';
    const confidence = Math.min(82, Math.max(38, Math.round(45 + Math.abs(score) * 7.5)));

    return {
      lastClose,
      sma20, sma50, ema20, ema50, bb, rsiArr, macdObj, atrArr, sr, fib, trend, vol,
      snapshot: {
        rsi: vRsi,
        macd: vMacd,
        macdSignal: vSig,
        macdHist: vHist,
        sma20: vSma20,
        sma50: vSma50,
        ema20: vEma20,
        ema50: vEma50,
        bbUpper: vBbUp,
        bbLower: vBbLo,
        bbWidth: vBbWidth,
        bbPos,
        atr: vAtr
      },
      score,
      action,
      confidence,
      factors
    };
  }

  const MIN_RR = 3.0;

  function buildSignal(asset, timeframe) {
    const candles = TV.data.getCandles(asset.symbol, timeframe || '4H');
    const a = analyze(candles);
    const price = a.lastClose;
    const dec = asset.decimals;
    const atrVal = Math.max(a.snapshot.atr, price * 0.004);
    const rawAction = a.action;

    let entry = price;
    let stopLoss = null;
    let tp1 = null;
    let tp2 = null;
    let tp3 = null;
    let rr = null;
    let logicalRR = null;
    let suppressed = false;
    let suppressedReason = null;
    let meetsMinRR = false;
    let finalAction = rawAction;

    // Pick logical target from structure (furthest valid S/R cluster or Fib 1.618/2.0 extension of swing)
    const swingRange = a.fib ? Math.max(a.fib.high - a.fib.low, atrVal * 2) : atrVal * 3;

    if (rawAction === 'BUY') {
      const nearSup = a.sr.supports[0] ? a.sr.supports[0].avg : price - atrVal * 1.6;
      stopLoss = Number(Math.min(price - atrVal * 1.0, Math.max(price - atrVal * 2.4, nearSup - atrVal * 0.2)).toFixed(dec));
      const risk = Math.max(price - stopLoss, price * 0.002);

      // Logical resistance target (nearest major overhead resistance; fallback only if clear air above!)
      const resClusters = (a.sr.resistances || []).map((r) => r.avg).filter((p) => p > price + risk * 0.5);
      const nearestRes = resClusters.length ? resClusters[0] : null;
      // If an overhead resistance exists right in front of price, measure true R:R against that wall!
      const candidateTarget = nearestRes !== null ? nearestRes : (a.fib && a.fib.high > price + risk ? a.fib.high : price + swingRange * 0.618);
      logicalRR = (candidateTarget - price) / risk;

      if (logicalRR >= MIN_RR) {
        meetsMinRR = true;
        finalAction = 'BUY';
        rr = logicalRR;
        tp1 = Number((price + risk * 1.5).toFixed(dec));
        tp2 = Number((price + risk * 2.2).toFixed(dec));
        tp3 = Number(Math.max(candidateTarget, price + risk * MIN_RR).toFixed(dec));
      } else {
        // Strictly suppress signal below 1:3 R:R!
        finalAction = 'HOLD';
        suppressed = true;
        rr = logicalRR;
        suppressedReason = `Logical target ${TV.data.formatPrice(candidateTarget, dec)} yields only 1:${logicalRR.toFixed(2)} R:R against stop ${TV.data.formatPrice(stopLoss, dec)} (below strict 1:3.0 minimum).`;
        tp1 = Number(candidateTarget.toFixed(dec));
      }
    } else if (rawAction === 'SELL') {
      const nearRes = a.sr.resistances[0] ? a.sr.resistances[0].avg : price + atrVal * 1.6;
      stopLoss = Number(Math.max(price + atrVal * 1.0, Math.min(price + atrVal * 2.4, nearRes + atrVal * 0.2)).toFixed(dec));
      const risk = Math.max(stopLoss - price, price * 0.002);

      const supClusters = (a.sr.supports || []).map((s) => s.avg).filter((p) => p < price - risk * 0.5);
      const nearestSup = supClusters.length ? supClusters[0] : null;
      const candidateTarget = nearestSup !== null ? nearestSup : (a.fib && a.fib.low < price - risk ? a.fib.low : price - swingRange * 0.618);
      logicalRR = (price - candidateTarget) / risk;

      if (logicalRR >= MIN_RR) {
        meetsMinRR = true;
        finalAction = 'SELL';
        rr = logicalRR;
        tp1 = Number((price - risk * 1.5).toFixed(dec));
        tp2 = Number((price - risk * 2.2).toFixed(dec));
        tp3 = Number(Math.min(candidateTarget, price - risk * MIN_RR).toFixed(dec));
      } else {
        finalAction = 'HOLD';
        suppressed = true;
        rr = logicalRR;
        suppressedReason = `Logical target ${TV.data.formatPrice(candidateTarget, dec)} yields only 1:${logicalRR.toFixed(2)} R:R against stop ${TV.data.formatPrice(stopLoss, dec)} (below strict 1:3.0 minimum).`;
        tp1 = Number(candidateTarget.toFixed(dec));
      }
    } else {
      stopLoss = a.sr.supports[0] ? Number(a.sr.supports[0].avg.toFixed(dec)) : Number((price - atrVal * 1.5).toFixed(dec));
      tp1 = a.sr.resistances[0] ? Number(a.sr.resistances[0].avg.toFixed(dec)) : Number((price + atrVal * 1.5).toFixed(dec));
      logicalRR = 0;
    }

    const bullFactors = a.factors.filter((f) => f.bias === 'bullish').length;
    const bearFactors = a.factors.filter((f) => f.bias === 'bearish').length;
    const explanation = suppressed
      ? `Signal suppressed by strict 1:3 R:R filter. Technical bias leaned ${rawAction} (${rawAction === 'BUY' ? bullFactors : bearFactors}/${a.factors.length} factors), but reward-to-risk is only 1:${logicalRR.toFixed(2)}.`
      : finalAction === 'BUY'
      ? `Qualified BUY setup: ${bullFactors}/${a.factors.length} indicators bullish with verified 1:${rr.toFixed(2)} R:R potential (≥ 1:3.0 minimum).`
      : finalAction === 'SELL'
      ? `Qualified SELL setup: ${bearFactors}/${a.factors.length} indicators bearish with verified 1:${rr.toFixed(2)} R:R potential (≥ 1:3.0 minimum).`
      : `No qualifying setup: signals are mixed (${bullFactors} bullish, ${bearFactors} bearish) — wait for clean structure offering ≥ 1:3 R:R.`;

    const limitation = suppressed
      ? suppressedReason
      : a.snapshot.bbWidth < 2.2
      ? 'Low Bollinger Band compression detected — false breakouts are more frequent ahead of volatility expansion.'
      : a.snapshot.rsi > 68 || a.snapshot.rsi < 32
      ? 'RSI is stretched, raising mean-reversion pullback risk. Check macro calendar for news catalysts.'
      : 'Derived from technical OHLCV indicators; does not guarantee target completion or reflect breaking news.';

    return {
      symbol: asset.symbol,
      name: asset.name,
      category: asset.category,
      timeframe: timeframe || '4H',
      action: finalAction,
      rawAction,
      minRR: MIN_RR,
      meetsMinRR,
      suppressed,
      suppressedReason,
      confidence: a.confidence,
      score: a.score,
      price,
      entry: Number(entry.toFixed(dec)),
      stopLoss,
      tp1,
      tp2,
      tp3,
      rr,
      logicalRR,
      factors: a.factors,
      explanation,
      limitation,
      analysis: a
    };
  }

  TV.ta = {
    MIN_RR,
    sma,
    ema,
    bollinger,
    rsi,
    macd,
    atr,
    fibonacci,
    detectSupportResistance,
    autoTrendline,
    volumeAnalysis,
    analyze,
    buildSignal
  };
})(window.TV = window.TV || {});
