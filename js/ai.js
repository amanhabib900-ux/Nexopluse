/* NexoPulse – Context-Aware AI Trading Assistant & Chart Image Analyzer */
(function (TV) {
  function fmtP(v, sym) {
    return TV.data.formatPrice(v, sym);
  }

  function generateReply(userText, contextSymbol, timeframe) {
    const q = (userText || '').toLowerCase();
    // Allow user to mention another symbol directly in their question
    // Priority 1: exact full symbol match (longest first so "BTC/USDT" beats substrings)
    let asset = TV.data.getAsset(contextSymbol);
    const sortedAssets = TV.data.market.assets.slice().sort((a, b) => b.symbol.length - a.symbol.length);
    const exactHit = sortedAssets.find((a) => q.includes(a.symbol.toLowerCase()));
    if (exactHit) {
      asset = exactHit;
    } else {
      // Priority 2: unambiguous base ticker or common asset name (exclude generic quote code "usd")
      const aliasHit = sortedAssets.find((a) => {
        const base = a.symbol.split('/')[0].toLowerCase();
        const nameWord = a.name.split(' ')[0].toLowerCase();
        if (base === 'usd' || base === 'eur' || base === 'gbp' || base === 'aud') {
          return a.symbol.includes('/') && new RegExp(`\\b${a.symbol.toLowerCase().replace('/', '\\s*/\\s*')}\\b`, 'i').test(q);
        }
        if (base.length >= 2 && new RegExp(`\\b${base}\\b`, 'i').test(q)) return true;
        if (nameWord.length >= 4 && new RegExp(`\\b${nameWord}\\b`, 'i').test(q)) return true;
        return false;
      });
      if (aliasHit) asset = aliasHit;
    }
    const tf = timeframe || '1H';
    const candles = TV.data.getCandles(asset.symbol, tf);
    const ta = TV.ta.analyze(candles);
    const s = ta.snapshot;
    const sup = ta.sr.supports[0] ? ta.sr.supports[0].avg : asset.price * 0.985;
    const sup2 = ta.sr.supports[1] ? ta.sr.supports[1].avg : asset.price * 0.965;
    const res = ta.sr.resistances[0] ? ta.sr.resistances[0].avg : asset.price * 1.015;
    const res2 = ta.sr.resistances[1] ? ta.sr.resistances[1].avg : asset.price * 1.035;

    // Educational indicator explanations
    if (q.includes('rsi') && !q.includes('analyze') && !q.includes('scenario')) {
      return {
        title: 'Understanding RSI (Relative Strength Index)',
        html: `
          <p><strong>RSI (14)</strong> measures the speed and magnitude of recent price changes on a 0–100 scale.</p>
          <h4>Current Live Example: ${asset.symbol} (${tf})</h4>
          <ul>
            <li>Current RSI: <strong class="mono">${s.rsi.toFixed(1)}</strong> (${s.rsi > 70 ? 'Overbought zone' : s.rsi < 30 ? 'Oversold zone' : 'Neutral/Trending band'})</li>
            <li><strong>Key tip:</strong> Readings above 70 don't guarantee a drop — strong uptrends can stay overbought for long stretches.</li>
            <li><strong>Divergence:</strong> Price making a higher high while RSI prints a lower high can signal weakening momentum (still requires price-structure confirmation).</li>
          </ul>`,
        disclaimer: 'Educational explanation only. RSI is a lagging momentum oscillator and produces false signals during strong trends.'
      };
    }

    if (q.includes('macd') && !q.includes('analyze') && !q.includes('scenario')) {
      return {
        title: 'Understanding MACD (12, 26, 9)',
        html: `
          <p><strong>MACD</strong> tracks the spread between the 12-period EMA and 26-period EMA, smoothed by a 9-period signal line.</p>
          <h4>Current Reading on ${asset.symbol} (${tf})</h4>
          <ul>
            <li>MACD Line: <strong class="mono">${s.macd.toFixed(4)}</strong> | Signal: <strong class="mono">${s.macdSignal.toFixed(4)}</strong></li>
            <li>Histogram: <strong class="mono ${s.macdHist >= 0 ? 'text-bull' : 'text-bear'}">${s.macdHist >= 0 ? '+' : ''}${s.macdHist.toFixed(4)}</strong></li>
            <li>Bullish crossovers above zero often reflect continuation strength; below zero they can be relief bounces inside a broader downtrend.</li>
          </ul>`,
        disclaimer: 'No single indicator predicts future prices. Pair MACD with structure, volume, and risk controls.'
      };
    }

    if (q.includes('risk') || q.includes('position size') || q.includes('1%')) {
      return {
        title: 'Position Sizing & Risk Management Framework',
        html: `
          <p>Professional risk control starts with deciding how much you are willing to lose <em>before</em> choosing entry size:</p>
          <ul>
            <li><strong>Formula:</strong> <code>Position Size = (Account Balance × Risk %) ÷ |Entry − Stop Loss|</code></li>
            <li><strong>Common Rule:</strong> Many disciplined traders risk <strong>0.5%–1.5%</strong> per idea so a losing streak never cripples the account.</li>
            <li><strong>Expectancy Check:</strong> A 1:2 R:R setup breaks even near <strong>33.3% win rate</strong> (before fees/slippage).</li>
            <li>Use the <strong>Risk Calculator</strong> tab in the sidebar to compute exact units and drawdown exposure live.</li>
          </ul>`,
        disclaimer: 'Risk formulas limit planned loss per trade, but overnight gaps and slippage can cause actual losses to exceed stop-loss estimates.'
      };
    }

    if (q.includes('fib') || q.includes('fibonacci')) {
      const f382 = ta.fib ? ta.fib.levels.find((l) => l.ratio === 0.382) : null;
      const f618 = ta.fib ? ta.fib.levels.find((l) => l.ratio === 0.618) : null;
      return {
        title: `Fibonacci Retracement Guide (${asset.symbol})`,
        html: `
          <p>Fibonacci retracements highlight common pullback zones (<strong>38.2%</strong>, <strong>50%</strong>, <strong>61.8%</strong>) between a major swing high and swing low.</p>
          <h4>Detected Swing Zones on ${asset.symbol} (${tf})</h4>
          <ul>
            <li>38.2% level: <strong class="mono">${f382 ? fmtP(f382.price, asset.symbol) : '—'}</strong></li>
            <li>61.8% "golden zone": <strong class="mono">${f618 ? fmtP(f618.price, asset.symbol) : '—'}</strong></li>
            <li>Fibonacci levels work best when they overlap horizontal support/resistance or a rising EMA — never as blind limit orders alone.</li>
          </ul>`,
        disclaimer: 'Swing selection is subjective; different timeframes yield different Fibonacci zones.'
      };
    }

    // Default: Full Market Analysis + Scenario Matrix for selected/mentioned asset
    const trendWord = s.ema20 > s.ema50 ? 'Bullish-leaning' : s.ema20 < s.ema50 ? 'Bearish-leaning' : 'Neutral / Range-bound';
    const rsiNote = s.rsi > 68 ? 'overbought territory — watch for pullback or consolidation' : s.rsi < 32 ? 'oversold territory — watch for stabilization or relief bounce' : 'balanced momentum zone';
    const bbNote = s.bbWidth < 2.2 ? 'tight Bollinger squeeze (low volatility; breakout expansion possible)' : s.bbPos > 0.8 ? 'trading near the upper band' : s.bbPos < 0.2 ? 'trading near the lower band' : 'centered inside the Bollinger channel';

    return {
      title: `Educational Market Analysis — ${asset.symbol} (${tf})`,
      symbol: asset.symbol,
      html: `
        <p>Current price: <strong class="mono">${fmtP(asset.price, asset.symbol)}</strong> (${asset.changePct >= 0 ? '+' : ''}${asset.changePct.toFixed(2)}%) · Bias: <strong>${trendWord}</strong> · Composite TA score: <strong class="mono">${ta.score >= 0 ? '+' : ''}${ta.score.toFixed(1)}</strong></p>
        <h4>Technical Indicator Snapshot</h4>
        <ul>
          <li><strong>Moving Averages:</strong> EMA20 (${fmtP(s.ema20, asset.symbol)}) vs EMA50 (${fmtP(s.ema50, asset.symbol)}) · SMA20 (${fmtP(s.sma20, asset.symbol)})</li>
          <li><strong>Momentum:</strong> RSI(14) at <strong>${s.rsi.toFixed(1)}</strong> (${rsiNote}) · MACD Hist <strong class="mono">${s.macdHist >= 0 ? '+' : ''}${s.macdHist.toFixed(Math.abs(s.macdHist) < 0.01 ? 5 : 3)}</strong></li>
          <li><strong>Volatility & Flow:</strong> ${bbNote} · Volume flow ${ta.vol.buyPct}% buy / ${ta.vol.sellPct}% sell</li>
          <li><strong>Key Support:</strong> <span class="mono text-bull">${fmtP(sup, asset.symbol)}</span> (secondary ${fmtP(sup2, asset.symbol)})</li>
          <li><strong>Key Resistance:</strong> <span class="mono text-bear">${fmtP(res, asset.symbol)}</span> (secondary ${fmtP(res2, asset.symbol)})</li>
        </ul>
        <div class="scenario-grid">
          <div class="scenario-box" style="border-top:2px solid var(--bull)">
            <strong class="text-bull">Bullish Scenario</strong>
            <p style="margin:4px 0 0">A firm close above <span class="mono">${fmtP(res, asset.symbol)}</span> with above-average volume could open a path toward <span class="mono">${fmtP(res2, asset.symbol)}</span>.</p>
          </div>
          <div class="scenario-box" style="border-top:2px solid var(--warn)">
            <strong class="text-warn">Neutral Scenario</strong>
            <p style="margin:4px 0 0">Range-bound rotation between <span class="mono">${fmtP(sup, asset.symbol)}</span> and <span class="mono">${fmtP(res, asset.symbol)}</span> while volatility compresses.</p>
          </div>
          <div class="scenario-box" style="border-top:2px solid var(--bear)">
            <strong class="text-bear">Bearish Scenario</strong>
            <p style="margin:4px 0 0">A breakdown below <span class="mono">${fmtP(sup, asset.symbol)}</span> invalidates near-term bullish structure and exposes <span class="mono">${fmtP(sup2, asset.symbol)}</span>.</p>
          </div>
        </div>`,
      disclaimer: 'Simulated demo data & educational technical synthesis only. Markets carry high uncertainty — never trade solely on automated commentary and never expect guaranteed profits.'
    };
  }

  // Client-side Canvas heuristic chart image analyzer
  function analyzeChartImage(dataUrl, fileName) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const w = 220;
        const h = Math.max(110, Math.round((img.height / (img.width || 1)) * w));
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        let px;
        try {
          px = ctx.getImageData(0, 0, w, h).data;
        } catch (_) {
          resolve(fallbackImageAnalysis(fileName, img.width, img.height));
          return;
        }

        let greenPx = 0, redPx = 0;
        let leftMassY = 0, leftCount = 0, rightMassY = 0, rightCount = 0;
        const rowActivity = new Array(h).fill(0);

        for (let y = Math.floor(h * 0.08); y < Math.floor(h * 0.88); y++) {
          for (let x = Math.floor(w * 0.05); x < Math.floor(w * 0.90); x++) {
            const idx = (y * w + x) * 4;
            const r = px[idx], g = px[idx + 1], b = px[idx + 2];
            const isGreen = g > r + 26 && g > b + 15 && g > 70;
            const isRed = r > g + 26 && r > b + 15 && r > 70;
            if (isGreen || isRed) {
              if (isGreen) greenPx++;
              else redPx++;
              rowActivity[y]++;
              if (x < w * 0.45) { leftMassY += y; leftCount++; }
              else if (x > w * 0.50) { rightMassY += y; rightCount++; }
            }
          }
        }

        const totalCandlesPx = greenPx + redPx;
        const greenPct = totalCandlesPx ? Math.round((greenPx / totalCandlesPx) * 100) : 50;
        const avgLeftY = leftCount ? leftMassY / leftCount : h / 2;
        const avgRightY = rightCount ? rightMassY / rightCount : h / 2;
        // Lower Y pixel means higher price on chart
        const slopeDelta = (avgLeftY - avgRightY) / h;
        const visualTrend = slopeDelta > 0.06 ? 'Upward Slope (Bullish Bias)' : slopeDelta < -0.06 ? 'Downward Slope (Bearish Bias)' : 'Lateral / Consolidating Structure';

        // Find top horizontal activity bands (candidate S/R congestion zones)
        const topBands = [];
        for (let y = Math.floor(h * 0.12); y < Math.floor(h * 0.85); y += 6) {
          let sum = 0;
          for (let dy = 0; dy < 6 && y + dy < h; dy++) sum += rowActivity[y + dy];
          topBands.push({ pctFromTop: Math.round((y / h) * 100), score: sum });
        }
        topBands.sort((a, b) => b.score - a.score);
        const zone1 = topBands[0] ? topBands[0].pctFromTop : 35;
        const zone2 = topBands.find((z) => Math.abs(z.pctFromTop - zone1) > 16)?.pctFromTop || 68;

        const patternHint = slopeDelta > 0.08 && greenPct > 54
          ? 'Possible ascending continuation / higher-high impulse structure'
          : slopeDelta < -0.08 && greenPct < 46
          ? 'Possible descending channel / distribution structure'
          : 'Possible range congestion, triangle, or base-building consolidation';

        resolve({
          title: `Visual Chart Scan — ${fileName || 'Uploaded Chart'}`,
          html: `
            <p>Scanned uploaded image (<strong>${img.width}×${img.height}px</strong>) using local pixel-cluster analysis.</p>
            <h4>Estimated Visual Structure</h4>
            <ul>
              <li><strong>Color Balance:</strong> <span class="text-bull">${greenPct}% bullish</span> vs <span class="text-bear">${100 - greenPct}% bearish</span> candle pixels detected.</li>
              <li><strong>Trajectory:</strong> <strong>${visualTrend}</strong></li>
              <li><strong>Possible Pattern Context:</strong> ${patternHint}</li>
              <li><strong>High-Density Price Bands (candidate S/R):</strong> approx. <strong>${Math.min(zone1, zone2)}%</strong> (upper zone) and <strong>${Math.max(zone1, zone2)}%</strong> (lower zone) from top of chart frame.</li>
            </ul>
            <h4>Checklist Before Acting</h4>
            <ul>
              <li>Confirm the timeframe (15m vs 1D dramatically changes signal reliability).</li>
              <li>Check whether volume expands on breaks of the dense upper/lower zones.</li>
              <li>Identify your invalidation level and run position size through the Risk Calculator.</li>
            </ul>`,
          disclaimer: 'Local heuristic image analysis only — cannot read exact numeric price axes or guarantee chart pattern recognition accuracy. Always verify levels directly on your live charting platform.'
        });
      };
      img.onerror = () => resolve(fallbackImageAnalysis(fileName, 0, 0));
      img.src = dataUrl;
    });
  }

  function fallbackImageAnalysis(name, w, h) {
    return {
      title: `Chart Upload Checklist — ${name || 'Chart Image'}`,
      html: `<p>Image received${w ? ` (${w}×${h}px)` : ''}. Pixel sampling was unavailable, so here is a structured analysis checklist to inspect your chart:</p>
        <ul>
          <li><strong>Trend & Structure:</strong> Mark the last 3 swing highs/lows (HH/HL = uptrend, LH/LL = downtrend).</li>
          <li><strong>Key Levels:</strong> Highlight horizontal zones where price reversed at least 2–3 times.</li>
          <li><strong>Momentum:</strong> Compare RSI/MACD peaks against price peaks for potential divergence.</li>
          <li><strong>Risk Setup:</strong> Define invalidation stop-loss and minimum 1:1.5–1:2 target before entry.</li>
        </ul>`,
      disclaimer: 'Educational guidance only. No profit guarantees or automated trade execution.'
    };
  }

  // Builds a clean, simple, beginner-friendly trade idea (NO auto-trading, educational only)
  function buildSimpleTradeIdea(symbol, timeframe) {
    const asset = TV.data.getAsset(symbol);
    const tf = timeframe || '1H';
    const sig = TV.ta.buildSignal(asset, tf);
    const ta = sig.analysis;
    const dec = asset.decimals;
    const sup = ta.sr.supports[0] ? ta.sr.supports[0].avg : asset.price * 0.985;
    const res = ta.sr.resistances[0] ? ta.sr.resistances[0].avg : asset.price * 1.015;

    let biasLabel = 'WAIT / NO TRADE';
    let biasClass = 'warn';
    let direction = 'Long';
    let headline = '';
    let steps = [];
    const isShort = sig.rawAction === 'SELL';
    const tpDir = isShort ? -1 : 1;
    const entry = Number(sig.entry.toFixed(dec));
    const atr = Math.max(ta.snapshot.atr, entry * 0.008);
    const baseRisk = sig.rawAction === 'HOLD' ? atr * 1.4 : Math.max(Math.abs(entry - sig.stopLoss), entry * 0.004);
    const stopLoss = Number((sig.stopLoss || (isShort ? entry + baseRisk : entry - baseRisk)).toFixed(dec));
    const minRR = TV.ta.MIN_RR || 3.0;
    const pctDiff = (target) => (((target - entry) / (entry || 1)) * 100);
    const rMult = (target) => Math.abs(target - entry) / (Math.abs(entry - stopLoss) || 1);

    // Strictly honor TV.ta.buildSignal() 1:3 minimum R:R gate!
    const qualified = sig.meetsMinRR === true && (sig.action === 'BUY' || sig.action === 'SELL') && sig.rr >= minRR;
    const tp1 = qualified ? Number(sig.tp1.toFixed(dec)) : Number((sig.tp1 || res).toFixed(dec));
    const tp2 = qualified ? Number(sig.tp2.toFixed(dec)) : Number((res).toFixed(dec));
    const tp3 = qualified ? Number(sig.tp3.toFixed(dec)) : Number((entry + tpDir * baseRisk * minRR).toFixed(dec));
    const tp1Src = qualified ? '1.5R Scale' : 'Nearest S/R';
    const tp2Src = qualified ? '2.2R Scale' : 'Structure';
    const tp3Src = qualified ? 'Qualifying ≥3R' : '1:3 Ref';

    if (qualified && sig.action === 'BUY') {
      biasLabel = `BUY SETUP (1:${sig.rr.toFixed(1)} R:R)`;
      biasClass = 'bull';
      direction = 'Long';
      headline = `Qualified LONG signal — ${asset.symbol} passes the strict 1:3 minimum R:R filter with 1:${sig.rr.toFixed(2)} potential reward-to-risk and bullish indicator alignment.`;
      steps = [
        `Entry level to monitor: ${fmtP(entry, asset.symbol)} (manual confirmation required).`,
        `Protective Stop Loss (SL): ${fmtP(stopLoss, asset.symbol)} (${pctDiff(stopLoss).toFixed(2)}%).`,
        `Progressive Targets: TP1 ${fmtP(tp1, asset.symbol)} (${rMult(tp1).toFixed(1)}R), TP2 ${fmtP(tp2, asset.symbol)} (${rMult(tp2).toFixed(1)}R), TP3 ${fmtP(tp3, asset.symbol)} (${rMult(tp3).toFixed(1)}R).`
      ];
    } else if (qualified && sig.action === 'SELL') {
      biasLabel = `SELL SETUP (1:${sig.rr.toFixed(1)} R:R)`;
      biasClass = 'bear';
      direction = 'Short';
      headline = `Qualified SHORT signal — ${asset.symbol} passes the strict 1:3 minimum R:R filter with 1:${sig.rr.toFixed(2)} potential reward-to-risk and bearish momentum.`;
      steps = [
        `Entry level to monitor: ${fmtP(entry, asset.symbol)} (manual confirmation required).`,
        `Protective Stop Loss (SL): ${fmtP(stopLoss, asset.symbol)} (+${Math.abs(pctDiff(stopLoss)).toFixed(2)}%).`,
        `Progressive Targets: TP1 ${fmtP(tp1, asset.symbol)} (${rMult(tp1).toFixed(1)}R), TP2 ${fmtP(tp2, asset.symbol)} (${rMult(tp2).toFixed(1)}R), TP3 ${fmtP(tp3, asset.symbol)} (${rMult(tp3).toFixed(1)}R).`
      ];
    } else {
      biasLabel = sig.suppressed ? `SUPPRESSED (1:${(sig.logicalRR || 0).toFixed(2)} < 1:3)` : 'NO SIGNAL (WAIT)';
      biasClass = 'warn';
      direction = isShort ? 'Short' : 'Long';
      headline = sig.suppressed
        ? `Actionable trade signal suppressed by the strict 1:3 minimum Risk-to-Reward rule. Best logical target currently offers only 1:${(sig.logicalRR || 0).toFixed(2)} R:R — waiting protects capital.`
        : `No qualifying ≥1:3 R:R trade signal on ${asset.symbol}. Signals are mixed between support ${fmtP(sup, asset.symbol)} and resistance ${fmtP(res, asset.symbol)}.`;
      steps = [
        `Do not force an entry while calculated Risk-to-Reward is below 1:3.0.`,
        `Watch key structure: Support ${fmtP(sup, asset.symbol)} and Resistance ${fmtP(res, asset.symbol)}.`,
        `Wait for a pullback closer to invalidation or a clean breakout expanding target room to ≥ 3× risk.`
      ];
    }

    return {
      symbol: asset.symbol,
      name: asset.name,
      timeframe: tf,
      isLive: Boolean(asset.isLive),
      dataSource: asset.dataSource || (asset.isLive ? 'Binance' : 'SIM'),
      price: asset.price,
      decimals: dec,
      action: qualified ? sig.action : 'HOLD',
      rawAction: sig.rawAction,
      suppressed: !qualified,
      meetsMinRR: qualified,
      minRR,
      suppressedReason: sig.suppressedReason || (!qualified ? 'No qualifying ≥1:3 R:R setup detected.' : null),
      direction,
      biasLabel,
      biasClass,
      headline,
      steps,
      entry,
      stopLoss,
      stopLossPct: pctDiff(stopLoss),
      takeProfit: tp3,
      tp1, tp1Pct: pctDiff(tp1), tp1R: rMult(tp1), tp1Src,
      tp2, tp2Pct: pctDiff(tp2), tp2R: rMult(tp2), tp2Src,
      tp3, tp3Pct: pctDiff(tp3), tp3R: rMult(tp3), tp3Src,
      rr: sig.logicalRR || rMult(tp3),
      support: sup,
      resistance: res,
      confidence: sig.confidence,
      limitation: sig.limitation
    };
  }

  function resizeImageFile(file, maxW) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Could not read image file.'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => resolve(reader.result);
        img.onload = () => {
          const cap = maxW || 1280;
          if (img.width <= cap) { resolve(reader.result); return; }
          const scale = cap / img.width;
          const c = document.createElement('canvas');
          c.width = cap;
          c.height = Math.round(img.height * scale);
          const ctx = c.getContext('2d');
          ctx.drawImage(img, 0, 0, c.width, c.height);
          resolve(c.toDataURL('image/jpeg', 0.86));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  // One-click interactive modal: analyzes ANY active chart and draws annotated strategy PNG directly on canvas
  async function openAnnotatedAnalysisModal(symbol, timeframe, onPinLevels) {
    const existing = document.getElementById('tv-ai-analysis-modal');
    if (existing) existing.remove();
    const tf = timeframe || TV.store.state.timeframe || '1H';
    const sym = symbol || TV.store.state.selectedSymbol;
    const esc = TV.store.escapeHtml;

    const wrap = document.createElement('div');
    wrap.id = 'tv-ai-analysis-modal';
    wrap.className = 'modal-backdrop';
    wrap.onclick = (e) => { if (e.target === wrap) wrap.remove(); };
    wrap.innerHTML = `
      <div class="modal modal-lg" style="max-width:1040px" role="dialog" aria-modal="true" aria-labelledby="aia-title">
        <div class="modal-header">
          <div class="row" style="gap:8px;flex-wrap:wrap">
            <span class="badge badge-bull">FREE AI ANALYSIS</span>
            <h3 id="aia-title">AI Technical Strategy — ${esc(sym)} (${esc(tf)})</h3>
            <span class="badge badge-neutral" id="aia-src">ANALYZING…</span>
          </div>
          <button type="button" class="btn-icon" id="aia-close" aria-label="Close">${TV.icon('x', 16)}</button>
        </div>
        <div class="modal-body stack" style="gap:12px">
          <div style="border:1px solid var(--border-default);border-radius:var(--radius-md);overflow:hidden;background:#070c16;min-height:260px;display:flex;align-items:center;justify-content:center">
            <canvas id="aia-canvas" style="display:block;width:100%"></canvas>
          </div>
          <div id="aia-details" class="stack" style="gap:10px"></div>
        </div>
        <div class="modal-footer" style="justify-content:space-between;flex-wrap:wrap">
          <span class="text-muted" style="font-size:11.5px">${TV.icon('shield', 12)} Educational strategy only — never executes trades automatically.</span>
          <div class="row" style="gap:8px">
            ${onPinLevels ? `<button type="button" class="btn btn-sm" id="aia-pin-btn">${TV.icon('candles', 13)} Pin Levels on Chart</button>` : ''}
            <button type="button" class="btn btn-sm" id="aia-dl-btn">${TV.icon('download', 13)} Download PNG</button>
            <button type="button" class="btn btn-sm" id="aia-calc-btn">${TV.icon('calc', 13)} Size Risk</button>
            <button type="button" class="btn btn-sm" id="aia-refresh-btn">${TV.icon('refresh', 13)} Re-Analyze</button>
            <button type="button" class="btn btn-sm btn-primary" id="aia-trade-btn">${TV.icon('shield', 13)} Review Manually</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);
    wrap.querySelector('#aia-close').onclick = () => wrap.remove();

    let latestIdea = null;
    let latestPng = null;

    async function run() {
      const srcBadge = wrap.querySelector('#aia-src');
      if (TV.live && TV.live.isLiveSymbol && TV.live.isLiveSymbol(sym)) {
        try { await TV.live.loadCandles(sym, tf); } catch (_) {}
      }
      const asset = TV.data.getAsset(sym);
      latestIdea = buildSimpleTradeIdea(sym, tf);
      if (srcBadge) {
        srcBadge.textContent = latestIdea.isLive ? '● LIVE · ' + latestIdea.dataSource : 'SIM';
        srcBadge.className = 'badge ' + (latestIdea.isLive ? 'badge-bull' : 'badge-neutral');
      }

      const canvas = wrap.querySelector('#aia-canvas');
      if (canvas && TV.chart && TV.chart.renderAnalysisChart) {
        latestPng = TV.chart.renderAnalysisChart(canvas, latestIdea);
      }

      const fmtPct = (v) => (v >= 0 ? '+' : '') + v.toFixed(2) + '%';
      const pinEl = wrap.querySelector('#aia-pin-btn');
      if (pinEl) pinEl.style.display = latestIdea.suppressed ? 'none' : 'inline-flex';
      const det = wrap.querySelector('#aia-details');
      det.innerHTML = `
        <div style="font-size:13px;line-height:1.5;background:var(--bg-card);border-left:3px solid ${latestIdea.suppressed ? 'var(--warn)' : 'var(--accent-cyan)'};padding:10px 13px;border-radius:var(--radius-sm)">
          <strong style="color:${latestIdea.suppressed ? 'var(--warn)' : 'var(--accent-cyan)'}">Analysis summary:</strong> ${esc(latestIdea.headline)}
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px">
          ${latestIdea.suppressed ? `
            <div class="level-box" style="border-top:2px solid var(--warn)">
              <small>Signal Status</small>
              <strong class="text-warn">SUPPRESSED</strong>
              <div class="text-muted mono" style="font-size:10.5px">Min R:R 1:3.0 rule</div>
            </div>
            <div class="level-box" style="border-top:2px solid var(--accent)">
              <small>Best Logical R:R</small>
              <strong class="mono">1 : ${(latestIdea.rr || 0).toFixed(2)}</strong>
              <div class="text-bear mono" style="font-size:10.5px">Below 1:3.0 min</div>
            </div>
            <div class="level-box" style="border-top:2px solid var(--bull)">
              <small>Key Support</small>
              <strong class="mono text-bull">${TV.data.formatPrice(latestIdea.support, asset.decimals)}</strong>
            </div>
            <div class="level-box" style="border-top:2px solid var(--bear)">
              <small>Key Resistance</small>
              <strong class="mono text-bear">${TV.data.formatPrice(latestIdea.resistance, asset.decimals)}</strong>
            </div>
          ` : `
            <div class="level-box" style="border-top:2px solid var(--accent)">
              <small>${latestIdea.action === 'SELL' ? 'Sell Entry' : 'Buy Entry'}</small>
              <strong class="mono">${TV.data.formatPrice(latestIdea.entry, asset.decimals)}</strong>
            </div>
            <div class="level-box" style="border-top:2px solid var(--bear)">
              <small>Stop Loss (SL)</small>
              <strong class="mono text-bear">${TV.data.formatPrice(latestIdea.stopLoss, asset.decimals)}</strong>
              <div class="text-bear mono" style="font-size:10.5px">${fmtPct(latestIdea.stopLossPct)}</div>
            </div>
            <div class="level-box" style="border-top:2px solid var(--bull)">
              <small>TP1 (${latestIdea.tp1R.toFixed(1)}R · ${esc(latestIdea.tp1Src)})</small>
              <strong class="mono text-bull">${TV.data.formatPrice(latestIdea.tp1, asset.decimals)}</strong>
              <div class="text-bull mono" style="font-size:10.5px">${fmtPct(latestIdea.tp1Pct)}</div>
            </div>
            <div class="level-box" style="border-top:2px solid var(--bull)">
              <small>TP2 (${latestIdea.tp2R.toFixed(1)}R · ${esc(latestIdea.tp2Src)})</small>
              <strong class="mono text-bull">${TV.data.formatPrice(latestIdea.tp2, asset.decimals)}</strong>
              <div class="text-bull mono" style="font-size:10.5px">${fmtPct(latestIdea.tp2Pct)}</div>
            </div>
            <div class="level-box" style="border-top:2px solid var(--bull)">
              <small>TP3 (${latestIdea.tp3R.toFixed(1)}R · ${esc(latestIdea.tp3Src)})</small>
              <strong class="mono text-bull">${TV.data.formatPrice(latestIdea.tp3, asset.decimals)}</strong>
              <div class="text-bull mono" style="font-size:10.5px">${fmtPct(latestIdea.tp3Pct)}</div>
            </div>
          `}
        </div>
        <div style="background:var(--bg-card);border:1px solid var(--border-subtle);border-radius:var(--radius-sm);padding:9px 12px;font-size:12.5px">
          <strong style="display:block;margin-bottom:4px;color:var(--text-secondary);font-size:11px;text-transform:uppercase">${latestIdea.suppressed ? 'Why Signal Was Suppressed' : 'Full Strategy Plan (≥ 1:3 R:R Verified)'}</strong>
          <ul style="margin:0;padding-left:18px;line-height:1.55">
            ${latestIdea.steps.map((s) => `<li>${esc(s)}</li>`).join('')}
          </ul>
        </div>
      `;
    }

    wrap.querySelector('#aia-refresh-btn').onclick = run;
    wrap.querySelector('#aia-dl-btn').onclick = () => {
      if (!latestPng) return;
      const a = document.createElement('a');
      a.href = latestPng;
      a.download = `NexoPulse-AI-${sym.replace('/', '-')}-${tf}.png`;
      a.click();
      TV.store.toast('Downloaded AI annotated chart PNG', 'bull');
    };
    wrap.querySelector('#aia-calc-btn').onclick = () => {
      if (!latestIdea) return;
      TV.store.state.calcPrefill = {
        symbol: latestIdea.symbol,
        direction: latestIdea.direction,
        entry: latestIdea.entry,
        stopLoss: latestIdea.stopLoss,
        takeProfit: latestIdea.tp2
      };
      wrap.remove();
      TV.app.navigate('calculator');
    };
    wrap.querySelector('#aia-trade-btn').onclick = () => {
      TV.store.state.selectedSymbol = sym;
      wrap.remove();
      TV.app.navigate('trading');
    };
    const pinBtn = wrap.querySelector('#aia-pin-btn');
    if (pinBtn && onPinLevels) {
      pinBtn.onclick = () => {
        if (!latestIdea) return;
        onPinLevels({ entry: latestIdea.entry, stopLoss: latestIdea.stopLoss, tp1: latestIdea.tp2 });
        TV.store.toast(`Pinned AI Entry, SL & TP levels on ${sym} chart`, 'bull');
        wrap.remove();
      };
    }

    await run();
  }

  // Institutional-grade 6-Check Confluence Analyst (strict 4/6 gate & min 1:2 R:R to TP2; outputs exact chart-annotation JSON)
  function evaluateConfluenceSignal(symbol, timeframe) {
    const asset = TV.data.getAsset(symbol || 'BTC/USDT');
    const tfNorm = String(timeframe || '1h').toLowerCase();
    const tfKey = tfNorm === '1h' ? '1H' : tfNorm === '4h' ? '4H' : tfNorm === '1d' ? '1D' : tfNorm === '15m' ? '15m' : (timeframe || '1H');
    const dec = asset.decimals;
    const round = (v) => Number(Number(v || 0).toFixed(dec));

    const ltfCandles = TV.data.getCandles(asset.symbol, tfKey) || [];
    const htf4h = TV.data.getCandles(asset.symbol, '4H') || ltfCandles;
    const htf1d = TV.data.getCandles(asset.symbol, '1D') || htf4h;

    if (ltfCandles.length < 30) {
      return {
        asset: asset.symbol,
        timeframe: tfNorm,
        signal: 'NO_TRADE',
        confidence_score: 0,
        confluence_passed: '0/6',
        entry_zone: { min: 0, max: 0 },
        stop_loss: 0,
        take_profits: { tp1: 0, tp2: 0, tp3: 0 },
        risk_reward_to_tp2: '1:0.0',
        market_bias: 'Ranging',
        key_levels: { support: [], resistance: [] },
        reasoning: ['Insufficient OHLCV history (<30 bars) to validate market structure and ATR(14).'],
        invalidation_note: 'Wait for historical candle series to load completely.',
        risk_warning: 'Not financial advice. Trade with proper position sizing.'
      };
    }

    const ta = TV.ta.analyze(ltfCandles);
    const ta4 = TV.ta.analyze(htf4h);
    const ta1d = TV.ta.analyze(htf1d);
    const s = ta.snapshot;
    const price = ltfCandles[ltfCandles.length - 1].close;
    const atr = Math.max(s.atr || 0, price * 0.004);

    // Structure helper (last 24 bars halves: HH/HL vs LH/LL)
    const detectStructure = (bars) => {
      const slice = bars.slice(-24);
      if (slice.length < 10) return 'Ranging';
      const mid = Math.floor(slice.length / 2);
      const hi1 = Math.max(...slice.slice(0, mid).map((b) => b.high));
      const lo1 = Math.min(...slice.slice(0, mid).map((b) => b.low));
      const hi2 = Math.max(...slice.slice(mid).map((b) => b.high));
      const lo2 = Math.min(...slice.slice(mid).map((b) => b.low));
      if (hi2 > hi1 && lo2 > lo1) return 'Bullish';
      if (hi2 < hi1 && lo2 < lo1) return 'Bearish';
      return 'Ranging';
    };

    const st4 = detectStructure(htf4h);
    const st1d = detectStructure(htf1d);
    const ema50_4 = ta4.snapshot.ema50;
    const ema200_4 = (ta4.ema200 && ta4.ema200.slice().reverse().find((v) => v !== null)) || ta4.snapshot.sma50 || ema50_4;
    const marketBias = (st4 === 'Bullish' && (ema50_4 >= ema200_4 || st1d === 'Bullish')) ? 'Bullish'
      : (st4 === 'Bearish' && (ema50_4 <= ema200_4 || st1d === 'Bearish')) ? 'Bearish' : 'Ranging';
    const leanDir = marketBias !== 'Ranging' ? marketBias : (s.ema20 >= s.ema50 ? 'Bullish' : 'Bearish');
    const isLong = leanDir === 'Bullish';

    const supports = (ta.sr.supports || []).slice(0, 3).map((x) => round(x.avg));
    const resistances = (ta.sr.resistances || []).slice(0, 3).map((x) => round(x.avg));
    const nearSup = ta.sr.supports[0] ? ta.sr.supports[0].avg : price - atr * 1.8;
    const nearRes = ta.sr.resistances[0] ? ta.sr.resistances[0].avg : price + atr * 1.8;

    const reasoning = [];
    let passed = 0;

    // 1. Higher-Timeframe Bias (4H / 1D structure + EMA 50/200)
    const c1 = marketBias !== 'Ranging' && ((isLong && ema50_4 >= ema200_4) || (!isLong && ema50_4 <= ema200_4));
    if (c1) { passed++; reasoning.push(`HTF Bias aligned (${marketBias}): 4H structure ${st4}, 1D ${st1d}, EMA50 ${isLong ? '≥' : '≤'} EMA200.`); }
    else reasoning.push(`HTF Bias weak/mixed: 4H=${st4}, 1D=${st1d}.`);

    // 2. Key Levels & Liquidity (1H/4H S/R proximity or recent sweep)
    const recent = ltfCandles.slice(-6);
    const sweptSup = recent.some((b) => b.low < nearSup && b.close > nearSup);
    const sweptRes = recent.some((b) => b.high > nearRes && b.close < nearRes);
    const distToZone = isLong ? Math.abs(price - nearSup) / atr : Math.abs(nearRes - price) / atr;
    const c2 = (isLong && (sweptSup || distToZone <= 2.2)) || (!isLong && (sweptRes || distToZone <= 2.2));
    if (c2) { passed++; reasoning.push(`Liquidity/Zone aligned: ${isLong ? (sweptSup ? 'sweep below support reclaimed' : 'near support demand zone') : (sweptRes ? 'sweep above resistance rejected' : 'near resistance supply zone')}.`); }
    else reasoning.push('Price is mid-range away from major S/R or liquidity sweep.');

    // 3. Entry Trigger (BOS/CHoCH, EMA pullback, or breakout-retest)
    const last = ltfCandles[ltfCandles.length - 1];
    const prev = ltfCandles[ltfCandles.length - 2];
    const bosUp = last.close > Math.max(...ltfCandles.slice(-12, -1).map((b) => b.high));
    const bosDn = last.close < Math.min(...ltfCandles.slice(-12, -1).map((b) => b.low));
    const pullback = Math.abs(last.close - s.ema20) <= atr * 0.85 && (isLong ? last.close >= prev.close : last.close <= prev.close);
    const c3 = isLong ? (bosUp || pullback) : (bosDn || pullback);
    if (c3) { passed++; reasoning.push(`Entry trigger confirmed: ${(isLong ? bosUp : bosDn) ? 'BOS breakout candle close' : 'pullback bounce at EMA20'}.`); }
    else reasoning.push('No confirmed BOS/CHoCH or pullback trigger on current close.');

    // 4. Momentum & Volume (RSI anti-chase + MACD alignment + volume spike)
    const rsiOk = isLong ? (s.rsi >= 30 && s.rsi <= 68) : (s.rsi >= 32 && s.rsi <= 70);
    const macdOk = isLong ? s.macdHist >= 0 : s.macdHist <= 0;
    const volSpike = ta.vol && ta.vol.avgVol > 0 ? (last.volume >= ta.vol.avgVol * 1.1) : false;
    const c4 = rsiOk && (macdOk || volSpike);
    if (c4) { passed++; reasoning.push(`Momentum/Volume aligned: RSI ${s.rsi.toFixed(1)}, MACD hist ${s.macdHist >= 0 ? '+' : ''}${s.macdHist.toFixed(Math.abs(s.macdHist) < 0.01 ? 5 : 2)}${volSpike ? ', volume expansion' : ''}.`); }
    else reasoning.push(`Momentum/Volume caution: RSI ${s.rsi.toFixed(1)}, MACD misaligned or soft volume.`);

    // 5. Volatility & Risk Check (ATR(14) SL buffer + minimum 1:2 R:R to TP2)
    const entryMin = round(price - atr * 0.15);
    const entryMax = round(price + atr * 0.15);
    const entryMid = (entryMin + entryMax) / 2;
    const rawSl = isLong ? Math.min(nearSup - atr * 0.45, entryMid - atr * 1.2) : Math.max(nearRes + atr * 0.45, entryMid + atr * 1.2);
    const stopLoss = round(rawSl);
    const risk = Math.max(price * 0.002, Math.abs(entryMid - stopLoss));
    const tp1 = round(isLong ? entryMid + risk * 1.25 : entryMid - risk * 1.25);
    const tp2 = round(isLong ? entryMid + risk * 2.25 : entryMid - risk * 2.25);
    const tp3 = round(isLong ? entryMid + risk * 3.25 : entryMid - risk * 3.25);
    const rr2 = risk > 0 ? Math.abs(tp2 - entryMid) / risk : 0;
    const c5 = rr2 >= 2.0 && Number.isFinite(risk);
    if (c5) { passed++; reasoning.push(`Risk check passed: ATR(14) buffer ${round(atr)} applied, R:R to TP2 is 1:${rr2.toFixed(1)}.`); }
    else reasoning.push(`Risk check failed: R:R to TP2 (${rr2.toFixed(2)}) below 1:2 minimum.`);

    // 6. Macro / Session Filter (Weekend low-liquidity / metals closed + CPI/FOMC/NFP)
    const nowUtc = new Date();
    const day = nowUtc.getUTCDay();
    const hr = nowUtc.getUTCHours();
    const isWeekend = (day === 5 && hr >= 22) || day === 6 || (day === 0 && hr < 22);
    const isMetal = asset.symbol === 'XAU/USD' || asset.symbol === 'XAG/USD';
    const highNews = (TV.data.market.events || []).filter((ev) => /high/i.test(ev.impact || '') && /(cpi|fomc|nfp|payroll|fed)/i.test(ev.title || ''));
    const c6 = !(isWeekend && isMetal) && !isWeekend && highNews.length === 0;
    if (c6) { passed++; reasoning.push('Macro/Session filter clear: liquid session, no active CPI/FOMC/NFP conflict flagged.'); }
    else if (isWeekend && isMetal) reasoning.push('Session blocked: Precious metals market closed (weekend UTC).');
    else if (isWeekend) reasoning.push('Session caution: Weekend crypto low-liquidity window (wider spread / fakeout risk).');
    else reasoning.push(`Macro caution: High-impact event flagged (${highNews[0].title}).`);

    const metalsClosed = isWeekend && isMetal;
    const qualified = passed >= 4 && rr2 >= 2.0 && !metalsClosed;
    const signal = qualified ? (isLong ? 'BUY' : 'SELL') : 'NO_TRADE';
    const confidence = qualified ? Math.min(88, 50 + (passed - 3) * 11) : Math.max(15, passed * 11);

    return {
      asset: asset.symbol,
      timeframe: tfNorm,
      signal,
      confidence_score: confidence,
      confluence_passed: `${passed}/6`,
      entry_zone: qualified ? { min: entryMin, max: entryMax } : { min: 0, max: 0 },
      stop_loss: qualified ? stopLoss : 0,
      take_profits: qualified ? { tp1, tp2, tp3 } : { tp1: 0, tp2: 0, tp3: 0 },
      risk_reward_to_tp2: qualified ? `1:${rr2.toFixed(1)}` : '1:0.0',
      market_bias: marketBias,
      key_levels: { support: supports, resistance: resistances },
      reasoning: qualified
        ? reasoning
        : [`NO_TRADE enforced (${passed}/6 confluence${metalsClosed ? ', metals market closed' : rr2 < 2.0 ? ', R:R < 1:2' : ''}).`, ...reasoning],
      invalidation_note: qualified
        ? `${isLong ? 'Candle close below' : 'Candle close above'} ${TV.data.formatPrice(stopLoss, dec)} cancels this ${signal} setup.`
        : 'Wait until at least 4/6 confluence checks align with ≥ 1:2 R:R to TP2 in an active session.',
      risk_warning: 'Not financial advice. Trade with proper position sizing.'
    };
  }

  TV.ai = { generateReply, analyzeChartImage, buildSimpleTradeIdea, evaluateConfluenceSignal, resizeImageFile, openAnnotatedAnalysisModal };
})(window.TV = window.TV || {});
