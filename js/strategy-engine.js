/* NexoPulse – Natural-Language Strategy Parser, Graph Builder & Zero-Look-Ahead Backtest Engine */
(function (TV) {
  const STORE_KEY = 'np_strategies_v1';

  const EXAMPLES = [
    {
      label: 'BTC RSI + EMA200 Dip',
      asset: 'BTC/USDT',
      timeframe: '1H',
      prompt: 'Buy BTC when RSI(14) drops below 35 and price is above EMA(200); sell when RSI hits 68 or stop-loss is 3%, take profit 9%.'
    },
    {
      label: 'Gold EMA Cross Breakout',
      asset: 'XAU/USD',
      timeframe: '4H',
      prompt: 'Buy Gold when EMA(20) crosses above EMA(50); sell when EMA(20) crosses below EMA(50) or stop-loss is 2.5%, take profit 8%.'
    },
    {
      label: 'Silver Mean Reversion',
      asset: 'XAG/USD',
      timeframe: '1H',
      prompt: 'Buy Silver when price drops below Bollinger lower and RSI(14) below 40; sell when RSI hits 65 or stop-loss is 2%, trailing stop 2.5%.'
    },
    {
      label: 'ETH MACD Momentum',
      asset: 'ETH/USDT',
      timeframe: '15m',
      prompt: 'Buy ETH when MACD crosses above signal and price is above SMA(50); stop-loss is 2.5%, take profit 7.5%.'
    },
    {
      label: 'SOL Short Overbought',
      asset: 'SOL/USDT',
      timeframe: '1H',
      prompt: 'Short SOL when RSI(14) is above 70; cover when RSI drops below 40 or stop-loss is 3%, take profit 9%.'
    }
  ];

  // Deterministic indicator helpers
  function calcEMA(vals, period) {
    const out = new Array(vals.length).fill(null);
    if (vals.length < period) return out;
    const k = 2 / (period + 1);
    let sum = 0;
    for (let i = 0; i < period; i++) sum += vals[i];
    let prev = sum / period;
    out[period - 1] = prev;
    for (let i = period; i < vals.length; i++) {
      prev = vals[i] * k + prev * (1 - k);
      out[i] = prev;
    }
    return out;
  }

  function calcSMA(vals, period) {
    const out = new Array(vals.length).fill(null);
    let sum = 0;
    for (let i = 0; i < vals.length; i++) {
      sum += vals[i];
      if (i >= period) sum -= vals[i - period];
      if (i >= period - 1) out[i] = sum / period;
    }
    return out;
  }

  function calcRSI(vals, period) {
    const p = period || 14;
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

  function calcBB(vals, period) {
    const p = period || 20;
    const mid = calcSMA(vals, p);
    const upper = new Array(vals.length).fill(null);
    const lower = new Array(vals.length).fill(null);
    for (let i = p - 1; i < vals.length; i++) {
      let sq = 0;
      for (let j = i - p + 1; j <= i; j++) sq += (vals[j] - mid[i]) ** 2;
      const std = Math.sqrt(sq / p);
      upper[i] = mid[i] + 2 * std;
      lower[i] = mid[i] - 2 * std;
    }
    return { upper, mid, lower };
  }

  function calcMACD(vals) {
    const fast = calcEMA(vals, 12);
    const slow = calcEMA(vals, 26);
    const line = vals.map((_, i) => (fast[i] !== null && slow[i] !== null ? fast[i] - slow[i] : null));
    const valid = line.filter((v) => v !== null);
    const sigValid = calcEMA(valid, 9);
    const signal = new Array(vals.length).fill(null);
    let idx = 0;
    for (let i = 0; i < line.length; i++) {
      if (line[i] !== null) {
        signal[i] = sigValid[idx++] ?? null;
      }
    }
    return { line, signal };
  }

  // Plain-English -> Validated Strategy AST
  function parseLocal(prompt, asset, timeframe) {
    const text = String(prompt || '').trim();
    const lower = text.toLowerCase();
    const warnings = [];
    if (text.length < 6) {
      return { strategy: null, warnings: ['Enter a trading rule (for example: "Buy BTC when RSI(14) drops below 30; stop-loss 3%, take profit 9%").'] };
    }

    const splitExit = lower.split(/;|\bsell\s+when\b|\bexit\s+when\b|\bcover\s+when\b/);
    const entryPart = splitExit[0] || lower;
    const exitPart = splitExit.slice(1).join(' ');

    const isShort = /\b(short|sell\s+entry)\b/.test(entryPart) && !/\b(buy|long)\b/.test(entryPart);
    const logic = /\bor\b/.test(entryPart) ? 'OR' : 'AND';
    const entryConds = [];
    const exitConds = [];

    // RSI entry
    const rsiLow = entryPart.match(/rsi\s*(?:\(\s*(\d+)\s*\))?\s*(?:drops?\s*below|below|under|<|less\s*than)\s*(\d+(?:\.\d+)?)/);
    if (rsiLow) entryConds.push({ indicator: 'RSI', period: Number(rsiLow[1] || 14), operator: '<', compareTo: 'value', value: Number(rsiLow[2]) });
    const rsiHigh = entryPart.match(/rsi\s*(?:\(\s*(\d+)\s*\))?\s*(?:above|over|>|greater\s*than|hits?)\s*(\d+(?:\.\d+)?)/);
    if (rsiHigh) entryConds.push({ indicator: 'RSI', period: Number(rsiHigh[1] || 14), operator: '>', compareTo: 'value', value: Number(rsiHigh[2]) });

    // MA cross entry (e.g. EMA(20) crosses above EMA(50))
    const maCross = entryPart.match(/(ema|sma)\s*\(?\s*(\d+)\s*\)?\s*cross(?:es)?\s*(above|below)\s*(ema|sma)\s*\(?\s*(\d+)\s*\)?/);
    if (maCross) {
      entryConds.push({
        indicator: maCross[1].toUpperCase(),
        period: Number(maCross[2]),
        operator: maCross[3] === 'above' ? 'crosses_above' : 'crosses_below',
        compareTo: maCross[4].toUpperCase(),
        comparePeriod: Number(maCross[5]),
        value: 0
      });
    } else {
      // Price above/below EMA/SMA
      const priceMa = entryPart.match(/(?:price\s*(?:is\s*)?)?(above|below|over|under|>|<)\s*(ema|sma)\s*\(?\s*(\d+)\s*\)?/);
      if (priceMa) {
        entryConds.push({
          indicator: 'PRICE',
          period: 1,
          operator: /above|over|>/.test(priceMa[1]) ? '>' : '<',
          compareTo: priceMa[2].toUpperCase(),
          comparePeriod: Number(priceMa[3]),
          value: 0
        });
      }
    }

    // MACD entry
    if (/macd/.test(entryPart)) {
      const below = /below|bearish/.test(entryPart);
      entryConds.push({ indicator: 'MACD', period: 12, operator: below ? 'crosses_below' : 'crosses_above', compareTo: 'MACD_SIGNAL', comparePeriod: 9, value: 0 });
    }

    // Bollinger Bands entry
    if (/bollinger|\bbb\b/.test(entryPart)) {
      const up = /upper|above/.test(entryPart);
      entryConds.push({ indicator: 'PRICE', period: 1, operator: up ? '>' : '<', compareTo: up ? 'BB_UPPER' : 'BB_LOWER', comparePeriod: 20, value: 0 });
    }

    // Volume spike
    const volMatch = entryPart.match(/volume\s*(?:above|>|over)\s*(\d+(?:\.\d+)?)/);
    if (volMatch) entryConds.push({ indicator: 'VOLUME', period: 1, operator: '>', compareTo: 'value', value: Number(volMatch[1]) });

    // Exit conditions
    if (exitPart) {
      const rx = exitPart.match(/rsi\s*(?:\(\s*(\d+)\s*\))?\s*(?:hits?|above|over|>|reaches?)\s*(\d+(?:\.\d+)?)/);
      if (rx) exitConds.push({ indicator: 'RSI', period: Number(rx[1] || 14), operator: '>=', compareTo: 'value', value: Number(rx[2]) });
      const rxLow = exitPart.match(/rsi\s*(?:\(\s*(\d+)\s*\))?\s*(?:drops?\s*below|below|under|<)\s*(\d+(?:\.\d+)?)/);
      if (rxLow) exitConds.push({ indicator: 'RSI', period: Number(rxLow[1] || 14), operator: '<=', compareTo: 'value', value: Number(rxLow[2]) });
      const exCross = exitPart.match(/(ema|sma)\s*\(?\s*(\d+)\s*\)?\s*cross(?:es)?\s*(above|below)\s*(ema|sma)\s*\(?\s*(\d+)\s*\)?/);
      if (exCross) {
        exitConds.push({
          indicator: exCross[1].toUpperCase(),
          period: Number(exCross[2]),
          operator: exCross[3] === 'above' ? 'crosses_above' : 'crosses_below',
          compareTo: exCross[4].toUpperCase(),
          comparePeriod: Number(exCross[5]),
          value: 0
        });
      }
    }

    const slMatch = lower.match(/stop[\s-]*loss\s*(?:is|at|of|=)?\s*(\d+(?:\.\d+)?)\s*%/);
    const tpMatch = lower.match(/take[\s-]*profit\s*(?:is|at|of|=)?\s*(\d+(?:\.\d+)?)\s*%/);
    const trailMatch = lower.match(/trailing[\s-]*stop\s*(?:is|at|of|=)?\s*(\d+(?:\.\d+)?)\s*%/);
    const allocMatch = lower.match(/(\d+(?:\.\d+)?)\s*%\s*(?:of\s*)?(?:capital|balance|allocation)/);
    const fixedMatch = lower.match(/\$\s*(\d+(?:\.\d+)?)/);

    if (!entryConds.length) {
      warnings.push('Could not match a specific indicator condition — added default RSI(14) < 35 rule. Click any node to customize.');
      entryConds.push({ indicator: 'RSI', period: 14, operator: '<', compareTo: 'value', value: 35 });
    }
    if (!slMatch) warnings.push('No Stop-Loss % specified — defaulted to 3% for risk protection.');
    if (!tpMatch) warnings.push('No Take-Profit % specified — generated progressive TP1/TP2/TP3 targets.');

    const tpTop = tpMatch ? Math.max(0.5, Number(tpMatch[1])) : 9;
    const strategy = {
      version: 1,
      name: `${asset} ${timeframe} ${isShort ? 'Short' : 'Long'} Strategy`,
      asset,
      timeframe,
      side: isShort ? 'short' : 'long',
      entry: { logic, conditions: entryConds },
      exit: {
        conditions: exitConds,
        stopLossPct: slMatch ? Math.max(0.2, Math.min(50, Number(slMatch[1]))) : 3,
        takeProfits: [
          { pct: Number((tpTop * 0.45).toFixed(1)), allocPct: 33 },
          { pct: Number((tpTop * 0.75).toFixed(1)), allocPct: 33 },
          { pct: Number(tpTop.toFixed(1)), allocPct: 34 }
        ],
        trailingStopPct: trailMatch ? Math.max(0.2, Math.min(50, Number(trailMatch[1]))) : null
      },
      positionSizing: {
        mode: fixedMatch ? 'fixed_usd' : 'percent',
        allocationPct: allocMatch ? Math.max(1, Math.min(100, Number(allocMatch[1]))) : 25,
        fixedUsd: fixedMatch ? Math.max(10, Number(fixedMatch[1])) : 2500,
        maxOpenTrades: 1
      }
    };
    return { strategy, warnings, source: 'deterministic-local' };
  }

  async function parsePrompt(prompt, asset, timeframe) {
    // Try server-side Supabase Edge Function parse-strategy when configured
    if (TV.supabase && TV.supabase.isConfigured()) {
      try {
        const sb = await TV.supabase.getClient();
        if (sb) {
          const { data, error } = await sb.functions.invoke('parse-strategy', {
            body: { prompt, asset, timeframe }
          });
          if (!error && data && data.strategy) {
            return { strategy: data.strategy, warnings: data.warnings || [], source: data.source || 'edge-function' };
          }
        }
      } catch (_) {}
    }
    return parseLocal(prompt, asset, timeframe);
  }

  function condLabel(c) {
    const lhs = c.indicator === 'PRICE' ? 'Price' : c.indicator === 'VOLUME' ? 'Volume' : c.indicator === 'MACD' ? 'MACD' : `${c.indicator}(${c.period})`;
    const opMap = { '<': '<', '<=': '≤', '>': '>', '>=': '≥', crosses_above: 'crosses ↑', crosses_below: 'crosses ↓' };
    const rhs = c.compareTo === 'value' ? String(c.value)
      : c.compareTo === 'MACD_SIGNAL' ? 'Signal'
      : c.compareTo === 'BB_UPPER' ? 'BB Upper'
      : c.compareTo === 'BB_LOWER' ? 'BB Lower'
      : `${c.compareTo}(${c.comparePeriod || c.period})`;
    return `${lhs} ${opMap[c.operator] || c.operator} ${rhs}`;
  }

  function astToSummary(ast) {
    if (!ast) return '';
    const act = ast.side === 'short' ? 'Short' : 'Buy';
    const joiner = ast.entry.logic === 'OR' ? ' or ' : ' and ';
    const eTxt = (ast.entry.conditions || []).map(condLabel).join(joiner) || 'no conditions';
    const xRules = (ast.exit.conditions || []).map(condLabel).join(' or ');
    const tpTxt = (ast.exit.takeProfits || []).map((t, i) => `TP${i + 1} ${t.pct}%`).join(', ');
    const trail = ast.exit.trailingStopPct ? `, trailing stop ${ast.exit.trailingStopPct}%` : '';
    const sz = ast.positionSizing.mode === 'fixed_usd' ? `$${ast.positionSizing.fixedUsd}` : `${ast.positionSizing.allocationPct}% capital`;
    return `${act} ${ast.asset} (${ast.timeframe}) when ${eTxt}; exit ${xRules ? 'when ' + xRules + ' or ' : ''}stop-loss ${ast.exit.stopLossPct}%${trail}; targets ${tpTxt} (${sz}).`;
  }

  function astToGraph(ast) {
    const nodes = [];
    const edges = [];
    nodes.push({
      id: 'n_data', type: 'data', x: 24, y: 120,
      title: 'Data Source', sub: `${ast.asset} · ${ast.timeframe}`,
      data: { asset: ast.asset, timeframe: ast.timeframe }
    });

    const conds = ast.entry.conditions || [];
    conds.forEach((c, idx) => {
      const id = `n_ind_${idx}`;
      nodes.push({
        id, type: 'indicator', x: 220, y: 36 + idx * 102,
        title: c.indicator === 'PRICE' ? 'Price Filter' : `${c.indicator}(${c.period})`,
        sub: condLabel(c),
        data: { condIndex: idx, ...c }
      });
      edges.push({ from: 'n_data', to: id });
      edges.push({ from: id, to: 'n_logic' });
    });

    nodes.push({
      id: 'n_logic', type: 'logic', x: 430, y: 120,
      title: `Logic Gate (${ast.entry.logic})`,
      sub: conds.length > 1 ? `All ${conds.length} rules (${ast.entry.logic})` : 'Pass-through rule',
      data: { logic: ast.entry.logic }
    });

    nodes.push({
      id: 'n_entry', type: 'entry', x: 616, y: 66,
      title: `Entry: ${ast.side === 'short' ? 'SHORT' : 'BUY / LONG'}`,
      sub: ast.positionSizing.mode === 'fixed_usd' ? `$${ast.positionSizing.fixedUsd} fixed` : `${ast.positionSizing.allocationPct}% allocation`,
      data: { side: ast.side, ...ast.positionSizing }
    });

    nodes.push({
      id: 'n_exit', type: 'exit', x: 616, y: 196,
      title: 'Exit & Risk',
      sub: `SL ${ast.exit.stopLossPct}% · TP3 ${(ast.exit.takeProfits[2] || ast.exit.takeProfits[0] || { pct: 9 }).pct}%`,
      data: { stopLossPct: ast.exit.stopLossPct, trailingStopPct: ast.exit.trailingStopPct, takeProfits: ast.exit.takeProfits }
    });

    nodes.push({
      id: 'n_out', type: 'output', x: 816, y: 120,
      title: 'Backtest Output', sub: 'Equity · Metrics · Log',
      data: {}
    });

    edges.push({ from: 'n_logic', to: 'n_entry' });
    edges.push({ from: 'n_entry', to: 'n_exit' });
    edges.push({ from: 'n_entry', to: 'n_out' });
    edges.push({ from: 'n_exit', to: 'n_out' });
    return { nodes, edges };
  }

  // Deterministic Zero-Look-Ahead Backtest Simulator
  function runBacktest(bars, ast, cfg) {
    const initialCapital = Math.max(10, Number(cfg.initialCapital || 10000));
    const feeRate = Math.max(0, Number(cfg.feesPct || 0.1)) / 100;
    const slipRate = Math.max(0, Number(cfg.slippagePct || 0.05)) / 100;
    const isLong = ast.side !== 'short';

    const closes = bars.map((b) => b.close);
    const cache = {};
    const getSeries = (name, period) => {
      if (name === 'PRICE') return closes;
      if (name === 'VOLUME') return bars.map((b) => b.volume);
      if (name === 'BB_UPPER') {
        if (!cache.bb) cache.bb = calcBB(closes, 20);
        return cache.bb.upper;
      }
      if (name === 'BB_LOWER') {
        if (!cache.bb) cache.bb = calcBB(closes, 20);
        return cache.bb.lower;
      }
      if (name === 'MACD') {
        if (!cache.macd) cache.macd = calcMACD(closes);
        return cache.macd.line;
      }
      if (name === 'MACD_SIGNAL') {
        if (!cache.macd) cache.macd = calcMACD(closes);
        return cache.macd.signal;
      }
      const key = `${name}_${period}`;
      if (!cache[key]) {
        cache[key] = name === 'RSI' ? calcRSI(closes, period || 14)
          : name === 'SMA' ? calcSMA(closes, period || 20)
          : calcEMA(closes, period || 20);
      }
      return cache[key];
    };

    const evalCond = (c, i) => {
      const lhsArr = getSeries(c.indicator, c.period);
      const rhsArr = c.compareTo === 'value' ? null : getSeries(c.compareTo, c.comparePeriod || c.period);
      const lhs = lhsArr[i];
      const rhs = rhsArr ? rhsArr[i] : Number(c.value);
      if (lhs === null || lhs === undefined || rhs === null || rhs === undefined) return false;
      if (c.operator === '<') return lhs < rhs;
      if (c.operator === '<=') return lhs <= rhs;
      if (c.operator === '>') return lhs > rhs;
      if (c.operator === '>=') return lhs >= rhs;
      if (i === 0) return false;
      const lp = lhsArr[i - 1];
      const rp = rhsArr ? rhsArr[i - 1] : Number(c.value);
      if (lp === null || rp === null) return false;
      return c.operator === 'crosses_above' ? (lp <= rp && lhs > rhs) : (lp >= rp && lhs < rhs);
    };

    let cash = initialCapital;
    let qty = 0;
    let entryPrice = 0;
    let entryIdx = 0;
    let entryFee = 0;
    let peakPx = 0;
    let troughPx = Infinity;
    let tpStage = 0;
    let pendingEntry = false;
    let pendingExit = false;

    const trades = [];
    const equityCurve = [];
    const firstClose = bars[0]?.close || 1;
    const tps = ast.exit.takeProfits || [{ pct: 4, allocPct: 33 }, { pct: 7, allocPct: 33 }, { pct: 10, allocPct: 34 }];
    const slPct = Number(ast.exit.stopLossPct || 3);
    const trailPct = ast.exit.trailingStopPct ? Number(ast.exit.trailingStopPct) : null;

    const closePos = (idx, rawFill, reason) => {
      const fill = isLong ? rawFill * (1 - slipRate) : rawFill * (1 + slipRate);
      const exitFee = qty * fill * feeRate;
      const gross = isLong ? (fill - entryPrice) * qty : (entryPrice - fill) * qty;
      const pnl = gross - entryFee - exitFee;
      cash += entryPrice * qty + gross - exitFee;
      trades.push({
        id: `T-${trades.length + 1}`,
        side: ast.side,
        entryIndex: entryIdx,
        exitIndex: idx,
        entryTime: bars[entryIdx].time,
        exitTime: bars[idx].time,
        entryPrice,
        exitPrice: fill,
        size: qty,
        pnl,
        pnlPct: entryPrice * qty > 0 ? (pnl / (entryPrice * qty)) * 100 : 0,
        fees: entryFee + exitFee,
        exitReason: reason,
        durationBars: Math.max(1, idx - entryIdx)
      });
      qty = 0;
      tpStage = 0;
    };

    for (let i = 0; i < bars.length; i++) {
      const b = bars[i];

      // 1. Fill previous bar's close signal strictly at CURRENT bar open (zero look-ahead)
      if (pendingEntry && qty === 0) {
        const budget = ast.positionSizing.mode === 'fixed_usd'
          ? Math.min(cash, Number(ast.positionSizing.fixedUsd || 1000))
          : cash * (Number(ast.positionSizing.allocationPct || 25) / 100);
        const fill = isLong ? b.open * (1 + slipRate) : b.open * (1 - slipRate);
        const q = fill > 0 ? (budget / (1 + feeRate)) / fill : 0;
        if (q > 0) {
          entryFee = q * fill * feeRate;
          cash -= q * fill + entryFee;
          qty = q;
          entryPrice = fill;
          entryIdx = i;
          peakPx = fill;
          troughPx = fill;
          tpStage = 0;
        }
        pendingEntry = false;
      }

      if (pendingExit && qty > 0) {
        closePos(i, b.open, 'INDICATOR_EXIT');
        pendingExit = false;
      }

      // 2. Check SL / Trailing SL / TP1-TP3 intrabar
      if (qty > 0) {
        if (b.high > peakPx) peakPx = b.high;
        if (b.low < troughPx) troughPx = b.low;
        const slPx = isLong ? entryPrice * (1 - slPct / 100) : entryPrice * (1 + slPct / 100);
        const slHit = isLong ? b.low <= slPx : b.high >= slPx;
        const trailPx = trailPct ? (isLong ? peakPx * (1 - trailPct / 100) : troughPx * (1 + trailPct / 100)) : null;
        const trailHit = trailPx !== null && (isLong ? b.low <= trailPx : b.high >= trailPx);
        const tpTarget = tps[Math.min(tpStage, tps.length - 1)];
        const tpPx = isLong ? entryPrice * (1 + tpTarget.pct / 100) : entryPrice * (1 - tpTarget.pct / 100);
        const tpHit = isLong ? b.high >= tpPx : b.low <= tpPx;

        if (slHit) closePos(i, slPx, 'SL');
        else if (trailHit) closePos(i, trailPx, 'TRAILING_SL');
        else if (tpHit) {
          const reason = `TP${Math.min(3, tps.length)}`;
          const topTarget = tps[tps.length - 1];
          const topPx = isLong ? entryPrice * (1 + topTarget.pct / 100) : entryPrice * (1 - topTarget.pct / 100);
          if (isLong ? b.high >= topPx : b.low <= topPx) closePos(i, topPx, reason);
          else if (tpStage < tps.length - 1) tpStage++;
          else closePos(i, tpPx, reason);
        }
      }

      // 3. Evaluate entry/exit rules strictly on bar close
      if (i < bars.length - 1) {
        if (qty === 0 && ast.entry.conditions.length > 0) {
          const match = ast.entry.logic === 'OR'
            ? ast.entry.conditions.some((c) => evalCond(c, i))
            : ast.entry.conditions.every((c) => evalCond(c, i));
          if (match) pendingEntry = true;
        } else if (qty > 0 && ast.exit.conditions.length > 0) {
          if (ast.exit.conditions.some((c) => evalCond(c, i))) pendingExit = true;
        }
      }

      const eq = cash + (qty > 0 ? qty * entryPrice + (isLong ? (b.close - entryPrice) : (entryPrice - b.close)) * qty : 0);
      equityCurve.push({ time: b.time, equity: eq, buyHold: initialCapital * (b.close / firstClose) });
    }

    if (qty > 0 && bars.length) {
      closePos(bars.length - 1, bars[bars.length - 1].close, 'END_OF_DATA');
    }

    const finalEq = equityCurve[equityCurve.length - 1]?.equity || initialCapital;
    const netProfitUsd = finalEq - initialCapital;
    const wins = trades.filter((t) => t.pnl > 0);
    const losses = trades.filter((t) => t.pnl <= 0);
    const grossWin = wins.reduce((s, t) => s + t.pnl, 0);
    const grossLoss = Math.abs(losses.reduce((s, t) => s + t.pnl, 0));

    let peak = initialCapital, maxDd = 0;
    const rets = [];
    for (let i = 0; i < equityCurve.length; i++) {
      const e = equityCurve[i].equity;
      if (e > peak) peak = e;
      const dd = peak > 0 ? ((peak - e) / peak) * 100 : 0;
      if (dd > maxDd) maxDd = dd;
      if (i > 0 && equityCurve[i - 1].equity > 0) {
        rets.push((e - equityCurve[i - 1].equity) / equityCurve[i - 1].equity);
      }
    }
    const mean = rets.length ? rets.reduce((a, b) => a + b, 0) / rets.length : 0;
    const std = rets.length ? Math.sqrt(rets.reduce((s, r) => s + (r - mean) ** 2, 0) / rets.length) : 0;
    const barsPerYear = ast.timeframe === '1D' ? 365 : ast.timeframe === '4H' ? 2190 : 8760;
    const sharpeRatio = std > 0 ? (mean / std) * Math.sqrt(barsPerYear) : 0;

    return {
      metrics: {
        totalReturnPct: (netProfitUsd / initialCapital) * 100,
        netProfitUsd,
        buyHoldReturnPct: ((bars[bars.length - 1]?.close || firstClose) / firstClose - 1) * 100,
        winRatePct: trades.length ? (wins.length / trades.length) * 100 : 0,
        maxDrawdownPct: maxDd,
        sharpeRatio,
        profitFactor: grossLoss > 0 ? grossWin / grossLoss : (grossWin > 0 ? 99.9 : 0),
        totalTrades: trades.length,
        avgTradeDurationBars: trades.length ? trades.reduce((s, t) => s + t.durationBars, 0) / trades.length : 0
      },
      trades,
      equityCurve,
      tpStageReached: tpStage
    };
  }

  function loadSaved() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY) || '[]'); } catch (_) { return []; }
  }
  async function saveStrategy(payload) {
    const rec = {
      id: 'st_' + Date.now(),
      ...payload,
      updated_at: new Date().toISOString()
    };
    const all = loadSaved();
    all.unshift(rec);
    try { localStorage.setItem(STORE_KEY, JSON.stringify(all.slice(0, 30))); } catch (_) {}

    if (TV.supabase && TV.supabase.isConfigured()) {
      try {
        const sb = await TV.supabase.getClient();
        const { data: { user } } = sb ? await sb.auth.getUser() : { data: { user: null } };
        if (sb && user) {
          const { data, error } = await sb.from('strategies').insert({
            user_id: user.id,
            name: payload.name,
            natural_language_prompt: payload.prompt,
            asset: payload.asset,
            timeframe: payload.timeframe,
            strategy_json: payload.strategy,
            graph_layout_json: payload.graph
          }).select('id').maybeSingle();
          if (!error && data) return { saved: true, remote: true, id: data.id, rec };
        }
      } catch (_) {}
    }
    return { saved: true, remote: false, id: rec.id, rec };
  }

  TV.strategy = {
    EXAMPLES,
    parsePrompt,
    parseLocal,
    astToSummary,
    astToGraph,
    runBacktest,
    loadSaved,
    saveStrategy
  };
})(window.TV = window.TV || {});
