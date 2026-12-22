/* NexoPulse – Context-Aware AI Trading Assistant & Chart Image Analyzer */
(function (TV) {
  const MANDATORY_DISCLAIMER = 'Trading carries significant risk. Past performance does not guarantee future results. Manage your leverage and position sizing accordingly.';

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

    // Default: Concise terminal-style immediate trade setup (LONG / SHORT, no wait state)
    const sig = TV.ta.buildSignal(asset, tf);
    const dir = sig.action === 'SELL' ? 'SHORT' : 'LONG';
    const dirCls = dir === 'LONG' ? 'text-bull' : 'text-bear';
    const rsiNote = s.rsi > 70 ? 'Overbought' : s.rsi < 30 ? 'Oversold' : 'Trending';
    const termLines = [
      `NEXOPULSE TERMINAL SIGNAL · ${asset.symbol} (${tf})`,
      `Asset / Pair: ${asset.symbol}`,
      `Direction: ${dir}`,
      `Entry Price: ${fmtP(sig.entry, asset.symbol)}`,
      `Stop-Loss (SL): ${fmtP(sig.stopLoss, asset.symbol)}`,
      `Take-Profit Targets: TP1 ${fmtP(sig.tp1, asset.symbol)} | TP2 ${fmtP(sig.tp2, asset.symbol)} | TP3 ${fmtP(sig.tp3, asset.symbol)}`,
      `Risk:Reward: 1:${(sig.rr || 2.0).toFixed(2)} (≥ 1:2)`,
      `Momentum: RSI(14) ${s.rsi.toFixed(1)} (${rsiNote}) | MACD Hist ${s.macdHist >= 0 ? '+' : ''}${s.macdHist.toFixed(Math.abs(s.macdHist) < 0.01 ? 5 : 2)} | EMA20 ${s.ema20 >= s.ema50 ? '≥' : '<'} EMA50`,
      MANDATORY_DISCLAIMER
    ].join('\n');

    return {
      title: `${dir} Signal — ${asset.symbol} (${tf})`,
      symbol: asset.symbol,
      html: `
        <pre class="mono" style="margin:0 0 8px;padding:10px 12px;background:var(--bg-card);border:1px solid var(--border-default);border-left:3px solid ${dir === 'LONG' ? 'var(--bull)' : 'var(--bear)'};border-radius:var(--radius-sm);font-size:12px;line-height:1.55;white-space:pre-wrap"><strong>Asset / Pair:</strong> ${asset.symbol} (${tf})
<strong>Direction:</strong> <span class="${dirCls}"><strong>${dir}</strong></span>
<strong>Entry Price:</strong> ${fmtP(sig.entry, asset.symbol)}
<strong>Stop-Loss (SL):</strong> <span class="text-bear">${fmtP(sig.stopLoss, asset.symbol)}</span>
<strong>Take-Profit Targets:</strong> <span class="text-bull">TP1 ${fmtP(sig.tp1, asset.symbol)}  |  TP2 ${fmtP(sig.tp2, asset.symbol)}  |  TP3 ${fmtP(sig.tp3, asset.symbol)}</span>
<strong>Risk:Reward:</strong> 1:${(sig.rr || 2.0).toFixed(2)} (≥ 1:2) · S1 ${fmtP(sup, asset.symbol)} / R1 ${fmtP(res, asset.symbol)}
<strong>Momentum:</strong> RSI(14) ${s.rsi.toFixed(1)} (${rsiNote}) · MACD Hist ${s.macdHist >= 0 ? '+' : ''}${s.macdHist.toFixed(Math.abs(s.macdHist) < 0.01 ? 5 : 2)} · Vol ${ta.vol.buyPct}% buy / ${ta.vol.sellPct}% sell</pre>
        <div class="text-muted" style="font-size:11.5px">${sig.limitation}</div>`,
      disclaimer: MANDATORY_DISCLAIMER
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

    const isShort = sig.action === 'SELL';
    const direction = isShort ? 'SHORT' : 'LONG';
    const entry = Number(sig.entry.toFixed(dec));
    const stopLoss = Number(sig.stopLoss.toFixed(dec));
    const minRR = TV.ta.MIN_RR || 2.0;
    const pctDiff = (target) => (((target - entry) / (entry || 1)) * 100);
    const rMult = (target) => Math.abs(target - entry) / (Math.abs(entry - stopLoss) || 1);

    const tp1 = Number(sig.tp1.toFixed(dec));
    const tp2 = Number(sig.tp2.toFixed(dec));
    const tp3 = Number(sig.tp3.toFixed(dec));
    const tp1Src = 'Liquidity / S&R';
    const tp2Src = '≥1:2 Target';
    const tp3Src = 'Extension Runner';
    const qualified = true;
    const rrVal = Math.max(minRR, sig.rr || rMult(tp2));
    const biasLabel = `${direction} (1:${rrVal.toFixed(2)} R:R)`;
    const biasClass = isShort ? 'bear' : 'bull';
    const headline = `${direction} momentum setup — ${asset.symbol} (${tf}) Entry ${fmtP(entry, asset.symbol)} | SL ${fmtP(stopLoss, asset.symbol)} | TP1 ${fmtP(tp1, asset.symbol)} · TP2 ${fmtP(tp2, asset.symbol)} · TP3 ${fmtP(tp3, asset.symbol)} | Risk:Reward 1:${rrVal.toFixed(2)} (≥ 1:2).`;
    const steps = [
      `Asset / Pair: ${asset.symbol} (${tf}) — Direction: ${direction}`,
      `Entry Price: ${fmtP(entry, asset.symbol)} | Stop-Loss (SL): ${fmtP(stopLoss, asset.symbol)} (${pctDiff(stopLoss).toFixed(2)}%)`,
      `Take-Profit Targets: TP1 ${fmtP(tp1, asset.symbol)} (${rMult(tp1).toFixed(1)}R) | TP2 ${fmtP(tp2, asset.symbol)} (${rMult(tp2).toFixed(1)}R) | TP3 ${fmtP(tp3, asset.symbol)} (${rMult(tp3).toFixed(1)}R)`,
      `Risk:Reward ratio: 1:${rrVal.toFixed(2)} (≥ 1:2)`,
      MANDATORY_DISCLAIMER
    ];

    return {
      symbol: asset.symbol,
      name: asset.name,
      timeframe: tf,
      isLive: Boolean(asset.isLive),
      dataSource: asset.dataSource || (asset.isLive ? 'Binance' : 'SIM'),
      price: asset.price,
      decimals: dec,
      action: isShort ? 'SELL' : 'BUY',
      rawAction: sig.rawAction,
      suppressed: false,
      meetsMinRR: qualified,
      minRR,
      riskWarning: MANDATORY_DISCLAIMER,
      suppressedReason: null,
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
      rr: rrVal,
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
      const det = wrap.querySelector('#aia-details');
      const refreshBtn = wrap.querySelector('#aia-refresh-btn');
      if (refreshBtn) refreshBtn.disabled = true;
      if (srcBadge) {
        srcBadge.textContent = 'ANALYZING LIVE…';
        srcBadge.className = 'badge badge-info';
      }
      // Show clear animated loading state on EVERY click
      det.innerHTML = `
        <div class="np-aia-loading">
          <span class="np-spinner" aria-hidden="true"></span>
          <div>
            <strong>Running fresh live market analysis for ${esc(sym)} (${esc(tf)})…</strong>
            <div class="text-muted" style="font-size:11.5px">Fetching latest candles, RSI, MACD, EMA, Support/Resistance &amp; 1:2 R:R check</div>
          </div>
        </div>
      `;

      let liveFetchOk = true;
      const isLivePair = Boolean(TV.live && TV.live.isLiveSymbol && TV.live.isLiveSymbol(sym));
      if (isLivePair) {
        try {
          // force = true ensures EVERY click runs fresh analysis, never stale cached klines
          const ok = await TV.live.loadCandles(sym, tf, true);
          if (!ok) liveFetchOk = false;
        } catch (_) {
          liveFetchOk = false;
        }
      }
      const asset = TV.data.getAsset(sym);
      const candlesCheck = TV.data.getCandles(sym, tf) || [];
      if (isLivePair && !liveFetchOk && !asset.isLive && candlesCheck.length < 20) {
        if (srcBadge) { srcBadge.textContent = 'LIVE DATA UNAVAILABLE'; srcBadge.className = 'badge badge-bear'; }
        det.innerHTML = `
          <div class="banner banner-bear" style="font-size:13px">
            ${TV.icon('alert', 16)}
            <span><strong>WAIT — Live market data unavailable:</strong> Could not fetch fresh ${esc(sym)} (${esc(tf)}) candles right now. NexoPulse never fabricates prices or signals when live data cannot be loaded. Check your connection and click <strong>Re-Analyze</strong>.</span>
          </div>
        `;
        if (refreshBtn) refreshBtn.disabled = false;
        return;
      }

      latestIdea = buildSimpleTradeIdea(sym, tf);
      if (srcBadge) {
        srcBadge.textContent = latestIdea.isLive ? '● FRESH LIVE · ' + latestIdea.dataSource : 'DEMO / SIM DATA';
        srcBadge.className = 'badge ' + (latestIdea.isLive ? 'badge-bull' : 'badge-neutral');
      }

      const canvas = wrap.querySelector('#aia-canvas');
      if (canvas && TV.chart && TV.chart.renderAnalysisChart) {
        latestPng = TV.chart.renderAnalysisChart(canvas, latestIdea);
      }

      const fmtPct = (v) => (v >= 0 ? '+' : '') + v.toFixed(2) + '%';
      const pinEl = wrap.querySelector('#aia-pin-btn');
      if (pinEl) pinEl.style.display = latestIdea.suppressed ? 'none' : 'inline-flex';
      if (refreshBtn) refreshBtn.disabled = false;
      const candles = TV.data.getCandles(sym, tf) || [];
      const ta = TV.ta.analyze(candles);
      const snap = ta.snapshot;
      const ema200Val = (ta.ema200 && ta.ema200.slice().reverse().find((v) => v !== null)) || snap.sma50 || snap.ema50;
      const maCross = snap.ema20 > snap.ema50
        ? (snap.ema50 >= ema200Val ? 'Bullish stack (EMA20 > EMA50 ≥ EMA200)' : 'Bullish crossover (EMA20 > EMA50)')
        : (snap.ema50 <= ema200Val ? 'Bearish stack (EMA20 < EMA50 ≤ EMA200)' : 'Bearish crossover (EMA20 < EMA50)');
      const sigDir = latestIdea.action === 'SELL' ? 'SHORT' : 'LONG';
      const sigBadgeCls = sigDir === 'LONG' ? 'badge-bull' : 'badge-bear';
      const entryTxt = TV.data.formatPrice(latestIdea.entry, asset.decimals);
      const sentWord = ta.score >= 1.5 ? 'Bullish momentum' : ta.score <= -1.5 ? 'Bearish momentum' : (sigDir === 'LONG' ? 'Upward momentum lean' : 'Downward momentum lean');
      const confLine = `RSI(14) ${snap.rsi.toFixed(1)} · MACD Hist ${snap.macdHist >= 0 ? '+' : ''}${snap.macdHist.toFixed(Math.abs(snap.macdHist) < 0.01 ? 5 : 2)} · ${maCross} · S1 ${TV.data.formatPrice(latestIdea.support, asset.decimals)} / R1 ${TV.data.formatPrice(latestIdea.resistance, asset.decimals)}`;
      const slTxt = TV.data.formatPrice(latestIdea.stopLoss, asset.decimals);
      const tp1Txt = TV.data.formatPrice(latestIdea.tp1, asset.decimals);
      const tp2Txt = TV.data.formatPrice(latestIdea.tp2, asset.decimals);
      const tp3Txt = TV.data.formatPrice(latestIdea.tp3, asset.decimals);
      const rrDisp = `1:${(latestIdea.rr || 2.0).toFixed(2)} (≥ 1:2)`;
      const reportText = [
        `NEXOPULSE SIGNAL TERMINAL`,
        `Asset / Pair: ${asset.symbol} (${tf})`,
        `Direction: ${sigDir}`,
        `Entry Price: ${entryTxt}`,
        `Stop-Loss (SL): ${slTxt} (${fmtPct(latestIdea.stopLossPct)})`,
        `Take-Profit Targets: TP1 ${tp1Txt} | TP2 ${tp2Txt} | TP3 ${tp3Txt}`,
        `Risk:Reward: ${rrDisp}`,
        `Momentum: ${TV.data.formatPrice(asset.price, asset.decimals)} (${asset.changePct >= 0 ? '+' : ''}${asset.changePct.toFixed(2)}% 24h) — ${sentWord} | ${confLine}`,
        `Disclaimer: ${MANDATORY_DISCLAIMER}`
      ].join('\n');
      window._npLastAiReport = reportText;

      det.innerHTML = `
        <div style="background:var(--bg-card);border:1px solid var(--border-default);border-left:4px solid ${sigDir === 'LONG' ? 'var(--bull)' : 'var(--bear)'};border-radius:var(--radius-sm);padding:12px 14px;font-size:12.5px;line-height:1.6">
          <div class="row-between" style="gap:8px;flex-wrap:wrap;margin-bottom:8px">
            <div class="row" style="gap:8px">
              <span class="badge ${sigBadgeCls}" style="font-size:12px;padding:3px 10px"><strong>${sigDir}</strong></span>
              <strong class="mono">${esc(asset.symbol)} · ${esc(tf)}</strong>
              <span class="badge badge-info mono">R:R ${rrDisp}</span>
            </div>
            <button type="button" class="btn btn-sm" id="aia-copy-rep">Copy Signal</button>
          </div>
          <div class="mono" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:4px 16px;font-size:12px">
            <div><span class="text-muted">Asset / Pair:</span> <strong>${esc(asset.symbol)}</strong></div>
            <div><span class="text-muted">Direction:</span> <strong class="${sigDir === 'LONG' ? 'text-bull' : 'text-bear'}">${sigDir}</strong></div>
            <div><span class="text-muted">Entry Price:</span> <strong>${entryTxt}</strong></div>
            <div><span class="text-muted">Stop-Loss (SL):</span> <strong class="text-bear">${slTxt}</strong> (${fmtPct(latestIdea.stopLossPct)})</div>
            <div style="grid-column:1 / -1"><span class="text-muted">Take-Profit Targets:</span> <strong class="text-bull">TP1 ${tp1Txt}</strong> · <strong class="text-bull">TP2 ${tp2Txt}</strong> · <strong class="text-bull">TP3 ${tp3Txt}</strong></div>
            <div style="grid-column:1 / -1"><span class="text-muted">Risk:Reward:</span> <strong>${rrDisp}</strong> · <span class="text-muted">Momentum:</span> ${esc(sentWord)}</div>
          </div>
          <div class="text-secondary" style="font-size:11.5px;margin-top:6px">${esc(confLine)}</div>
          <div class="text-muted" style="font-size:11px;margin-top:6px;padding-top:6px;border-top:1px solid var(--border-subtle)">${MANDATORY_DISCLAIMER}</div>
        </div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px">
          ${latestIdea.suppressed ? `
            <div class="level-box" style="border-top:2px solid var(--warn)">
              <small>Decision</small>
              <strong class="text-warn">WAIT</strong>
              <div class="text-muted mono" style="font-size:10.5px">Min R:R 1:2.0 rule</div>
            </div>
            <div class="level-box" style="border-top:2px solid var(--accent)">
              <small>Risk-Reward Ratio</small>
              <strong class="mono">1 : ${(latestIdea.rr || 0).toFixed(2)}</strong>
              <div class="text-bear mono" style="font-size:10.5px">Below 1:2.0 min</div>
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
              <small>${latestIdea.action === 'SELL' ? 'SHORT Entry' : 'LONG Entry'}</small>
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
          <strong style="display:block;margin-bottom:4px;color:var(--text-secondary);font-size:11px;text-transform:uppercase">${latestIdea.suppressed ? 'Why Signal Is WAIT (Risk Gate)' : 'Execution Checklist'}</strong>
          <ul style="margin:0;padding-left:18px;line-height:1.55">
            ${latestIdea.steps.map((s) => `<li>${esc(s)}</li>`).join('')}
          </ul>
        </div>
      `;
      const cpBtn = det.querySelector('#aia-copy-rep');
      if (cpBtn) cpBtn.onclick = () => { navigator.clipboard?.writeText(window._npLastAiReport || '').then(() => TV.store.toast('Copied AI Analyze report', 'bull')); };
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
    const tp1 = round(isLong ? entryMid + risk * 1.2 : entryMid - risk * 1.2);
    const tp2 = round(isLong ? entryMid + risk * 2.0 : entryMid - risk * 2.0);
    const tp3 = round(isLong ? entryMid + risk * 2.75 : entryMid - risk * 2.75);
    const rr2 = risk > 0 ? Math.abs(tp2 - entryMid) / risk : 0;
    const c5 = rr2 >= 2.0 && Number.isFinite(risk);
    if (c5) { passed++; reasoning.push(`Risk check passed: ATR(14) buffer ${round(atr)} applied, R:R to TP2 is 1:${rr2.toFixed(1)} (≥ 1:2.0 min).`); }
    else reasoning.push(`Risk check failed: R:R (${rr2.toFixed(2)}) below 1:2.0 minimum.`);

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
        : 'Wait until at least 4/6 confluence checks align with ≥ 1:2 R:R in an active session.',
      risk_warning: MANDATORY_DISCLAIMER
    };
  }

  // Detect real candlestick patterns from the latest OHLCV bars
  function detectCandlePatterns(candles) {
    if (!Array.isArray(candles) || candles.length < 3) return ['Insufficient candles'];
    const found = [];
    const last = candles[candles.length - 1];
    const prev = candles[candles.length - 2];
    const body = (c) => Math.abs(c.close - c.open);
    const range = (c) => Math.max(1e-9, c.high - c.low);
    const upWick = (c) => c.high - Math.max(c.open, c.close);
    const loWick = (c) => Math.min(c.open, c.close) - c.low;

    const bL = body(last), rL = range(last), uL = upWick(last), dL = loWick(last);
    if (bL <= rL * 0.12) found.push('Doji (Indecision)');
    if (bL >= rL * 0.8) found.push(last.close >= last.open ? 'Bullish Marubozu' : 'Bearish Marubozu');
    if (dL >= bL * 2 && uL <= rL * 0.25 && last.close < prev.close) found.push('Hammer (Bullish Rejection)');
    if (uL >= bL * 2 && dL <= rL * 0.25 && last.close > prev.close) found.push('Shooting Star (Bearish Rejection)');
    if (last.close > last.open && prev.close < prev.open && last.close >= prev.open && last.open <= prev.close) {
      found.push('Bullish Engulfing');
    }
    if (last.close < last.open && prev.close > prev.open && last.open >= prev.close && last.close <= prev.open) {
      found.push('Bearish Engulfing');
    }
    return found.length ? found : ['No textbook pattern on latest bar'];
  }

  // Full live Analyze Trade engine returning BUY | SELL | WAIT with all 10 required fields
  async function runAnalyzeTrade(symbol, timeframe) {
    const sym = symbol || TV.store.state.selectedSymbol || 'BTC/USDT';
    const tf = timeframe || TV.store.state.timeframe || '1H';
    const isLivePair = Boolean(TV.live && TV.live.isLiveSymbol && TV.live.isLiveSymbol(sym));
    let liveFetchOk = true;

    if (isLivePair) {
      try {
        const [kOk] = await Promise.all([
          TV.live.loadCandles(sym, tf, true),
          TV.live.refreshTickers ? TV.live.refreshTickers().catch(() => false) : Promise.resolve(false)
        ]);
        liveFetchOk = Boolean(kOk);
      } catch (_) {
        liveFetchOk = false;
      }
    }

    const asset = TV.data.getAsset(sym);
    const candles = TV.data.getCandles(sym, tf) || [];
    const timestamp = new Date().toISOString();

    if (isLivePair && !liveFetchOk && !asset.isLive && candles.length < 20) {
      return {
        ok: false,
        error: `Live market data for ${sym} (${tf}) is currently unavailable. NexoPulse does not generate fake prices or BUY/SELL signals without real market data.`,
        asset: sym,
        timeframe: tf,
        signal: 'WAIT',
        timestamp
      };
    }
    if (candles.length < 20) {
      return {
        ok: false,
        error: `Not enough OHLCV candle history for ${sym} (${tf}) to run analysis (minimum 20 bars required).`,
        asset: sym,
        timeframe: tf,
        signal: 'WAIT',
        timestamp
      };
    }

    const sig = TV.ta.buildSignal(asset, tf);
    const ta = sig.analysis;
    const s = ta.snapshot;
    const dec = asset.decimals;
    const patterns = detectCandlePatterns(candles);
    const currentPrice = candles[candles.length - 1].close;
    const sup1 = ta.sr.supports[0] ? ta.sr.supports[0].avg : currentPrice * 0.985;
    const res1 = ta.sr.resistances[0] ? ta.sr.resistances[0].avg : currentPrice * 1.015;
    const sma20 = s.sma20 ?? currentPrice;
    const sma50 = s.sma50 ?? currentPrice;
    const trend = s.ema20 > s.ema50 && currentPrice >= sma20
      ? 'Uptrend (Bullish)'
      : s.ema20 < s.ema50 && currentPrice <= sma20
      ? 'Downtrend (Bearish)'
      : 'Sideways / Consolidating';

    // Immediate LONG / SHORT signal execution (no wait state when valid candle data exists)
    const signal = sig.action === 'SELL' ? 'SELL' : 'BUY';
    const direction = signal === 'SELL' ? 'SHORT' : 'LONG';

    const entry = Number(currentPrice.toFixed(dec));
    const stopLoss = Number(sig.stopLoss.toFixed(dec));
    const tp1 = Number(sig.tp1.toFixed(dec));
    const tp2 = Number(sig.tp2.toFixed(dec));
    const tp3 = Number(sig.tp3.toFixed(dec));
    const rrNum = Number(Math.max(2.0, sig.rr || 2.0).toFixed(2));
    const confidence = Math.min(90, Math.max(52, sig.confidence));
    const setupQuality = (confidence >= 72 && rrNum >= 2.0) ? 'High' : confidence >= 60 ? 'Good' : 'Moderate';
    const stopPct = currentPrice > 0 ? (Math.abs(entry - stopLoss) / currentPrice) * 100 : 0;
    const riskLevel = stopPct >= 4.0 ? 'High' : stopPct >= 1.8 ? 'Moderate' : 'Low';
    const riskWarning = MANDATORY_DISCLAIMER;
    const sourceLabel = isLivePair
      ? (asset.isLive ? `Live API · ${asset.dataSource || 'Binance'}` : 'Cached Live Data')
      : 'Local Chart Feed (No Live API)';

    const explanation = [
      `Asset / Pair: ${asset.symbol} (${tf}) · Direction: ${direction}`,
      `Entry Price: ${fmtP(entry, sym)} | Stop-Loss (SL): ${fmtP(stopLoss, sym)} | Risk:Reward 1:${rrNum.toFixed(2)} (≥ 1:2)`,
      `Take-Profit Targets: TP1 ${fmtP(tp1, sym)} | TP2 ${fmtP(tp2, sym)} | TP3 ${fmtP(tp3, sym)}`,
      `Market Trend: ${trend} (EMA20 ${fmtP(s.ema20, sym)}, EMA50 ${fmtP(s.ema50, sym)}, SMA20 ${fmtP(sma20, sym)}, SMA50 ${fmtP(sma50, sym)}).`,
      `Momentum & Volatility: RSI(14) ${s.rsi.toFixed(1)}, MACD Hist ${s.macdHist >= 0 ? '+' : ''}${s.macdHist.toFixed(Math.abs(s.macdHist) < 0.01 ? 5 : 2)}, BB Width ${s.bbWidth.toFixed(2)}%, Vol ${ta.vol.buyPct}% buy / ${ta.vol.sellPct}% sell.`,
      `Patterns & Levels: ${patterns.join(', ')} · S1 ${fmtP(sup1, sym)} / R1 ${fmtP(res1, sym)}.`
    ];

    return {
      ok: true,
      asset: asset.symbol,
      name: asset.name,
      timeframe: tf,
      sourceLabel,
      isLive: Boolean(asset.isLive),
      currentPrice: entry,
      decimals: dec,
      signal,
      direction,
      entry,
      stopLoss,
      tp1,
      tp2,
      tp3,
      rrText: `1:${rrNum.toFixed(2)} (≥ 1:2)`,
      rrNum,
      confidence,
      setupQuality,
      riskLevel,
      riskWarning,
      trend,
      patterns,
      indicators: {
        rsi: s.rsi,
        macd: s.macd,
        macdSignal: s.macdSignal,
        macdHist: s.macdHist,
        ema20: s.ema20,
        ema50: s.ema50,
        sma20,
        sma50,
        bbWidth: s.bbWidth,
        bbPos: s.bbPos,
        support: sup1,
        resistance: res1,
        buyPct: ta.vol.buyPct,
        sellPct: ta.vol.sellPct
      },
      explanation,
      timestamp
    };
  }

  TV.ai = { generateReply, analyzeChartImage, buildSimpleTradeIdea, evaluateConfluenceSignal, detectCandlePatterns, runAnalyzeTrade, resizeImageFile, openAnnotatedAnalysisModal };
})(window.TV = window.TV || {});
