/* NexoPulse – View 18: Natural-Language Strategy Builder (Interactive Candlestick Range, Cancellable Worker, Synced P&L) */
(function (TV) {
  let asset = 'BTC/USDT';
  let timeframe = '1H';
  let promptText = 'Buy BTC when RSI(14) drops below 35 and price is above EMA(200); sell when RSI hits 68 or stop-loss is 3%, take profit 9%.';
  let ast = null;
  let graph = { nodes: [], edges: [] };
  let warnings = [];
  let selectedNodeId = null;
  let undoStack = [];
  let redoStack = [];
  let graphZoom = 1;
  let parseSource = '';
  let drawerOpen = true;
  let tradeFilter = 'all';
  let btResult = null;
  let btCacheHit = false;
  let btError = '';
  let btCfg = { initialCapital: 10000, feesPct: 0.1, slippagePct: 0.05 };
  let autoRun = true;
  let autoRunTimer = null;
  let parsing = false;
  let runningBt = false;
  let btProgress = 0;
  let btDurationMs = null;
  let btWorkerMode = 'web_worker';
  let pvMode = 'pan'; // 'pan' (60fps focal zoom + inertia pan) | 'range' (drag date range)
  let pvViewCount = 120;
  let pvRightOff = 0;
  let pvInertiaRaf = null;
  let pvPanVel = 0;
  let workerInst = null;
  let workerSeq = 0;
  let btCache = new Map(); // hash -> result
  let rangeStart = null;   // bar index (null = full)
  let rangeEnd = null;
  let focusedTradeId = null;
  let syncHoverIdx = -1;
  let previewOv = { ema20: true, ema50: false, bb: false };
  let indMenuOpen = false;
  let indSearch = '';
  // Comprehensive configurable indicator catalog rendered directly onto the Strategy Builder chart
  const SB_INDICATORS = [
    { key: 'ema20', label: 'EMA (Fast)', group: 'Trend / Overlays', color: '#06b6d4', params: [{ k: 'p', lbl: 'Len', def: 20, min: 2, max: 300 }] },
    { key: 'ema50', label: 'EMA (Slow)', group: 'Trend / Overlays', color: '#a78bfa', params: [{ k: 'p', lbl: 'Len', def: 50, min: 2, max: 300 }] },
    { key: 'ema200', label: 'EMA (Long)', group: 'Trend / Overlays', color: '#f97316', params: [{ k: 'p', lbl: 'Len', def: 200, min: 5, max: 400 }] },
    { key: 'sma20', label: 'SMA (Fast)', group: 'Trend / Overlays', color: '#f59e0b', params: [{ k: 'p', lbl: 'Len', def: 20, min: 2, max: 300 }] },
    { key: 'sma50', label: 'SMA (Slow)', group: 'Trend / Overlays', color: '#ec4899', params: [{ k: 'p', lbl: 'Len', def: 50, min: 2, max: 300 }] },
    { key: 'sma200', label: 'SMA (Long)', group: 'Trend / Overlays', color: '#e11d48', params: [{ k: 'p', lbl: 'Len', def: 200, min: 5, max: 400 }] },
    { key: 'vwap', label: 'VWAP', group: 'Trend / Overlays', color: '#14b8a6', params: [] },
    { key: 'bb', label: 'Bollinger Bands', group: 'Trend / Overlays', color: '#60a5fa', params: [{ k: 'p', lbl: 'Len', def: 20, min: 5, max: 120 }, { k: 'm', lbl: 'SD', def: 2, min: 0.5, max: 5, step: 0.1 }] },
    { key: 'keltner', label: 'Keltner Channels', group: 'Trend / Overlays', color: '#38bdf8', params: [{ k: 'p', lbl: 'Len', def: 20, min: 5, max: 120 }, { k: 'm', lbl: 'Mult', def: 1.5, min: 0.5, max: 5, step: 0.1 }] },
    { key: 'donchian', label: 'Donchian Channels', group: 'Trend / Overlays', color: '#84cc16', params: [{ k: 'p', lbl: 'Len', def: 20, min: 5, max: 120 }] },
    { key: 'supertrend', label: 'Supertrend', group: 'Trend / Overlays', color: '#22c55e', params: [{ k: 'p', lbl: 'ATR', def: 10, min: 3, max: 60 }, { k: 'm', lbl: 'Mult', def: 3, min: 0.5, max: 8, step: 0.5 }] },
    { key: 'ichimoku', label: 'Ichimoku Cloud', group: 'Trend / Overlays', color: '#0ea5e9', params: [] },
    { key: 'psar', label: 'Parabolic SAR', group: 'Trend / Overlays', color: '#f43f5e', params: [{ k: 'm', lbl: 'Step', def: 0.02, min: 0.005, max: 0.1, step: 0.005 }] },
    { key: 'sr', label: 'Support / Resistance', group: 'Levels', color: '#10b981', params: [] },
    { key: 'fib', label: 'Fibonacci Retrace', group: 'Levels', color: '#eab308', params: [] },
    { key: 'rsi', label: 'RSI', group: 'Sub-Panels', color: '#c084fc', params: [{ k: 'p', lbl: 'Len', def: 14, min: 2, max: 60 }] },
    { key: 'macd', label: 'MACD', group: 'Sub-Panels', color: '#38bdf8', params: [{ k: 'f', lbl: 'F', def: 12, min: 2, max: 40 }, { k: 's', lbl: 'S', def: 26, min: 5, max: 80 }, { k: 'g', lbl: 'Sig', def: 9, min: 2, max: 30 }] },
    { key: 'stoch', label: 'Stochastic', group: 'Sub-Panels', color: '#fb7185', params: [{ k: 'p', lbl: '%K', def: 14, min: 3, max: 60 }, { k: 's', lbl: '%D', def: 3, min: 2, max: 20 }] },
    { key: 'atr', label: 'ATR', group: 'Sub-Panels', color: '#fbbf24', params: [{ k: 'p', lbl: 'Len', def: 14, min: 2, max: 60 }] },
    { key: 'adx', label: 'ADX (+DI/-DI)', group: 'Sub-Panels', color: '#2dd4bf', params: [{ k: 'p', lbl: 'Len', def: 14, min: 5, max: 60 }] },
    { key: 'cci', label: 'CCI', group: 'Sub-Panels', color: '#a3e635', params: [{ k: 'p', lbl: 'Len', def: 20, min: 5, max: 80 }] },
    { key: 'obv', label: 'OBV', group: 'Sub-Panels', color: '#818cf8', params: [] },
    { key: 'willr', label: 'Williams %R', group: 'Sub-Panels', color: '#f472b6', params: [{ k: 'p', lbl: 'Len', def: 14, min: 3, max: 60 }] }
  ];
  const SB_SUB_KEYS = ['rsi', 'macd', 'stoch', 'atr', 'adx', 'cci', 'obv', 'willr'];
  const indParams = {};
  SB_INDICATORS.forEach((d) => {
    indParams[d.key] = {};
    d.params.forEach((pm) => { indParams[d.key][pm.k] = pm.def; });
  });
  let docIndClose = null;
  const ALL_TFS = ['1m', '5m', '10m', '15m', '1H', '4H', '1D', '1W', '1M'];
  let activeContainer = null;
  let liveSubscribed = false;
  let liveRaf = null;

  const MARKERS_KEY = 'np_strategy_markers_v1';

  function persistStrategyMarkers(sym, tf, trades, strat) {
    try {
      TV.store.state.strategyMarkers = TV.store.state.strategyMarkers || {};
      const markers = (trades || []).slice(-60).map((t) => ({
        id: t.id,
        side: String(t.side || '').toLowerCase() === 'short' ? 'sell' : 'buy',
        time: Number(t.entryTime || t.time || 0),
        price: Number(t.entryPrice || 0),
        exitTime: t.exitTime ? Number(t.exitTime) : null,
        exitPrice: t.exitPrice ? Number(t.exitPrice) : null,
        pnl: Number(t.pnl || 0),
        exitReason: t.exitReason || ''
      })).filter((m) => m.time > 0 && m.price > 0);
      const k = sym + '__' + tf;
      TV.store.state.strategyMarkers[k] = markers;
      const saved = JSON.parse(localStorage.getItem(MARKERS_KEY) || '{}');
      saved[k] = markers;
      localStorage.setItem(MARKERS_KEY, JSON.stringify(saved));

      // Dynamically sync active strategy Entry / SL / TP1-TP3 levels with global viewport state
      const bars = TV.data.getCandles(sym, tf) || [];
      const last = bars[bars.length - 1];
      if (last && strat && strat.exit) {
        const isL = strat.side !== 'short';
        const slPct = Number(strat.exit.stopLossPct) || 3;
        const tp1Pct = Number(strat.exit.takeProfits?.[0]?.pct) || 4;
        const tp2Pct = Number(strat.exit.takeProfits?.[1]?.pct) || tp1Pct * 1.5;
        const tp3Pct = Number(strat.exit.takeProfits?.[2]?.pct) || tp1Pct * 2;
        TV.store.state.strategyLevels = {
          entry: last.close,
          stopLoss: isL ? last.close * (1 - slPct / 100) : last.close * (1 + slPct / 100),
          tp1: isL ? last.close * (1 + tp1Pct / 100) : last.close * (1 - tp1Pct / 100),
          tp2: isL ? last.close * (1 + tp2Pct / 100) : last.close * (1 - tp2Pct / 100),
          tp3: isL ? last.close * (1 + tp3Pct / 100) : last.close * (1 - tp3Pct / 100)
        };
      }
      return markers;
    } catch (_) {
      return [];
    }
  }

  function finalizeSync(res, mode, container) {
    btResult = res;
    btDurationMs = res.durationMs ?? 0;
    btWorkerMode = mode || 'web_worker';
    btProgress = 100;
    runningBt = false;
    drawerOpen = true;
    persistStrategyMarkers(asset, timeframe, res.trades, ast);
    persistBacktestRun(res, btWorkerMode);
    render(container);
  }

  function ensureLiveSub() {
    if (liveSubscribed || !TV.live || !TV.live.onUpdate) return;
    liveSubscribed = true;
    TV.live.onUpdate((type, payload) => {
      if (!activeContainer || !activeContainer.isConnected) return;
      if (type === 'tick' || (type === 'candles' && payload && payload.symbol === asset)) {
        if (liveRaf !== null) return;
        liveRaf = requestAnimationFrame(() => {
          liveRaf = null;
          if (!activeContainer || !activeContainer.isConnected) return;
          const pv = activeContainer.querySelector('#sb-preview-cv');
          if (pv) drawCandlePreview(pv, TV.data.getCandles(asset, timeframe) || [], btResult ? btResult.trades : [], ast);
          const pill = activeContainer.querySelector('#sb-pipe-pill');
          if (pill && TV.live.getPipelineStats) {
            const st = TV.live.getPipelineStats();
            pill.className = 'sb-pipe-pill ' + (st.wsOpen ? 'ok' : st.stale ? 'warn' : '');
            pill.textContent = `${st.wsOpen ? '● MUX WS LIVE' : st.stale ? '● STALE FEED' : '● CACHED REST'} · ${st.cachedSeries || 0} cached`;
          }
          const pxEl = activeContainer.querySelector('#sb-live-px');
          const a = TV.data.getAsset(asset);
          if (pxEl && a) pxEl.textContent = TV.data.formatPrice(a.price, a.decimals);
        });
      }
    });
  }

  const QUICK_ASSETS = [
    ['BTC/USDT', 'BTC'],
    ['ETH/USDT', 'ETH'],
    ['XAU/USD', 'Gold'],
    ['XAG/USD', 'Silver'],
    ['EUR/USD', 'EUR/USD'],
    ['GBP/USD', 'GBP/USD'],
    ['USD/JPY', 'USD/JPY']
  ];

  function hashKey(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return 'h' + (h >>> 0).toString(16);
  }

  function ensureInitialized() {
    if (ast) return;
    const res = TV.strategy.parseLocal(promptText, asset, timeframe);
    ast = res.strategy;
    warnings = res.warnings || [];
    graph = TV.strategy.astToGraph(ast);
    parseSource = 'deterministic-local';
  }

  function pushUndo() {
    undoStack.push(JSON.stringify({ ast, graph, promptText }));
    if (undoStack.length > 30) undoStack.shift();
    redoStack = [];
  }

  function activeBars() {
    const all = TV.data.getCandles(asset, timeframe) || [];
    if (rangeStart !== null && rangeEnd !== null && rangeEnd > rangeStart + 5) {
      return all.slice(Math.max(0, rangeStart), Math.min(all.length, rangeEnd + 1));
    }
    return all;
  }

  function cancelWorker() {
    if (pvInertiaRaf !== null) {
      cancelAnimationFrame(pvInertiaRaf);
      pvInertiaRaf = null;
      pvPanVel = 0;
    }
    if (workerInst) {
      try { workerInst.terminate(); } catch (_) {}
      workerInst = null;
    }
    runningBt = false;
    btProgress = 0;
  }

  function executeBacktest(container, force) {
    const bars = activeBars();
    if (!bars.length) {
      btError = 'No OHLCV bars available for this asset/range.';
      render(container);
      return;
    }
    const key = hashKey(JSON.stringify({ asset, timeframe, len: bars.length, t0: bars[0].time, t1: bars[bars.length - 1].time, ast, btCfg }));
    if (!force && btCache.has(key)) {
      btResult = btCache.get(key);
      btCacheHit = true;
      btError = '';
      btDurationMs = btResult.durationMs ?? 0;
      drawerOpen = true;
      persistStrategyMarkers(asset, timeframe, btResult.trades, ast);
      render(container);
      return;
    }
    cancelWorker();
    btError = '';
    btCacheHit = false;
    runningBt = true;
    btProgress = 5;
    btWorkerMode = 'web_worker';
    const reqId = ++workerSeq;
    render(container);

    const finalize = (res, mode) => {
      btCache.set(key, res);
      finalizeSync(res, mode, container);
    };

    try {
      workerInst = new Worker('js/backtest-worker.js');
      workerInst.onmessage = (evt) => {
        if (!evt.data || evt.data.id !== reqId) return;
        if (evt.data.type === 'PROGRESS') {
          btProgress = Number(evt.data.pct || 0);
          const bar = container.querySelector('#sb-prog-fill');
          const lbl = container.querySelector('#sb-prog-lbl');
          if (bar) bar.style.width = btProgress + '%';
          if (lbl) lbl.textContent = btProgress + '%';
          return;
        }
        if (evt.data.ok) finalize(evt.data.result, 'web_worker');
        else { btError = evt.data.error || 'Worker failed'; runningBt = false; render(container); }
      };
      workerInst.onerror = () => {
        // Fallback cleanly to main thread if Worker fails
        const t0 = performance.now();
        const r = TV.strategy.runBacktest(bars, ast, btCfg);
        let peak = btCfg.initialCapital;
        const dd = r.equityCurve.map((p) => { if (p.equity > peak) peak = p.equity; return { time: p.time, ddPct: peak > 0 ? ((peak - p.equity) / peak) * 100 : 0 }; });
        finalize({ ...r, drawdownCurve: dd, durationMs: Number((performance.now() - t0).toFixed(2)) }, 'main_thread_fallback');
      };
      workerInst.postMessage({ id: reqId, bars, config: btCfg, strategy: ast });
    } catch (_) {
      const t0 = performance.now();
      const r = TV.strategy.runBacktest(bars, ast, btCfg);
      let peak = btCfg.initialCapital;
      const dd = r.equityCurve.map((p) => { if (p.equity > peak) peak = p.equity; return { time: p.time, ddPct: peak > 0 ? ((peak - p.equity) / peak) * 100 : 0 }; });
      finalize({ ...r, drawdownCurve: dd, durationMs: Number((performance.now() - t0).toFixed(2)) }, 'main_thread_fallback');
    }
  }

  function scheduleAutoRun(container) {
    if (!autoRun) return;
    if (autoRunTimer) clearTimeout(autoRunTimer);
    autoRunTimer = setTimeout(() => executeBacktest(container, false), 350);
  }

  async function persistBacktestRun(res, workerMode) {
    if (!TV.supabase || !TV.supabase.isConfigured()) return;
    try {
      const sb = await TV.supabase.getClient();
      const { data: { user } } = sb ? await sb.auth.getUser() : { data: { user: null } };
      if (!sb || !user) return;
      const { data: runRow, error: runErr } = await sb.from('backtest_runs').insert({
        user_id: user.id,
        asset,
        timeframe,
        duration_ms: res.durationMs ?? null,
        worker_mode: workerMode || 'web_worker',
        date_range: { asset, timeframe, rangeStart, rangeEnd },
        initial_capital: btCfg.initialCapital,
        fees_pct: btCfg.feesPct,
        slippage_pct: btCfg.slippagePct,
        metrics_json: res.metrics,
        trades_json: res.trades.slice(0, 100),
        equity_curve_json: res.equityCurve.slice(-180)
      }).select('id').maybeSingle();

      // Batch-insert normalized backtest_trades rows (numeric(36,18)-safe strings)
      if (!runErr && runRow && runRow.id && Array.isArray(res.trades) && res.trades.length) {
        const tradeRows = res.trades.slice(0, 250).map((t, idx) => ({
          run_id: runRow.id,
          user_id: user.id,
          trade_seq: t.tradeSeq || (idx + 1),
          trade_ref: String(t.id || ('T-' + (idx + 1))),
          side: t.side === 'SHORT' ? 'SHORT' : 'LONG',
          entry_index: Math.max(0, Math.floor(t.entryIndex || 0)),
          exit_index: Math.max(Math.floor(t.entryIndex || 0), Math.floor(t.exitIndex || 0)),
          entry_time: new Date(t.entryTime).toISOString(),
          exit_time: new Date(t.exitTime).toISOString(),
          entry_price: Number(t.entryPrice).toFixed(8),
          exit_price: Number(t.exitPrice).toFixed(8),
          size: Math.max(1e-8, Number(t.size)).toFixed(8),
          gross_pnl: Number(t.grossPnl ?? (t.pnl + (t.fees || 0))).toFixed(8),
          fees: Math.max(0, Number(t.fees || 0)).toFixed(8),
          net_pnl: Number(t.pnl).toFixed(8),
          pnl_pct: Number(t.pnlPct || 0).toFixed(6),
          exit_reason: String(t.exitReason || 'EXIT'),
          duration_bars: Math.max(1, Math.floor(t.durationBars || 1))
        }));
        await sb.from('backtest_trades').insert(tradeRows);
      }
    } catch (_) {}
  }

  function nodeColor(type) {
    return type === 'data' ? '#38bdf8' : type === 'indicator' ? '#a78bfa' : type === 'logic' ? '#f59e0b'
      : type === 'entry' ? '#10b981' : type === 'exit' ? '#ef4444' : '#22d3ee';
  }

  function drawCandlePreview(canvas, allBars, trades, strat) {
    if (!canvas || !allBars.length) return;
    const w = Math.max(280, Math.floor(canvas.parentElement.getBoundingClientRect().width));
    const activeSubs = SB_SUB_KEYS.filter((k) => Boolean(previewOv[k]));
    const subH = activeSubs.length ? 64 : 0;
    const subGap = activeSubs.length ? 8 : 0;
    const mainCanvasH = 236;
    const h = mainCanvasH + activeSubs.length * (subH + subGap);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * dpr; canvas.height = h * dpr; canvas.style.height = h + 'px';
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    ctx.fillStyle = isLight ? '#f8fafc' : '#0b101b';
    ctx.fillRect(0, 0, w, h);

    const totalAll = allBars.length;
    const visCount = Math.max(18, Math.min(Math.max(48, totalAll), Math.round(pvViewCount)));
    // Allow generous horizontal panning into both future empty space (-50%) and historical left overscroll
    const minOff = -Math.round(visCount * 0.5);
    const maxOff = Math.max(Math.round(visCount * 0.3), totalAll - Math.max(10, Math.round(visCount * 0.35)));
    pvRightOff = Math.max(minOff, Math.min(maxOff, pvRightOff));
    const visEnd = Math.min(totalAll, Math.max(0, totalAll - Math.round(pvRightOff)));
    const visStart = Math.max(0, Math.min(visEnd, Math.round(totalAll - pvRightOff - visCount)));
    const bars = allBars.slice(visStart, visEnd);
    const pad = { l: 10, r: 72, t: 22, b: 20 };
    const iw = w - pad.l - pad.r, ih = mainCanvasH - pad.t - pad.b;
    const closes = allBars.map((b) => b.close);
    const ta = TV.ta.analyze(allBars);
    const pOf = (key, k, fb) => (indParams[key] && indParams[key][k] !== undefined ? Number(indParams[key][k]) : fb);
    const dynBb = previewOv.bb ? TV.ta.bollinger(closes, pOf('bb', 'p', 20), pOf('bb', 'm', 2)) : null;
    const dynKc = previewOv.keltner ? TV.ta.keltner(allBars, pOf('keltner', 'p', 20), pOf('keltner', 'm', 1.5)) : null;
    const dynDc = previewOv.donchian ? TV.ta.donchian(allBars, pOf('donchian', 'p', 20)) : null;
    let min = Infinity, max = -Infinity;
    bars.forEach((b) => { if (b.low < min) min = b.low; if (b.high > max) max = b.high; });
    for (let i = visStart; i < visEnd; i++) {
      if (dynBb && dynBb.upper[i] !== null) { max = Math.max(max, dynBb.upper[i]); min = Math.min(min, dynBb.lower[i]); }
      if (dynKc && dynKc.upper[i] !== null) { max = Math.max(max, dynKc.upper[i]); min = Math.min(min, dynKc.lower[i]); }
      if (dynDc && dynDc.upper[i] !== null) { max = Math.max(max, dynDc.upper[i]); min = Math.min(min, dynDc.lower[i]); }
    }
    const lastClose = allBars[allBars.length - 1].close;
    const isLong = strat.side !== 'short';
    const slPx = isLong ? lastClose * (1 - strat.exit.stopLossPct / 100) : lastClose * (1 + strat.exit.stopLossPct / 100);
    const tp1Px = isLong ? lastClose * (1 + (strat.exit.takeProfits[0]?.pct || 4) / 100) : lastClose * (1 - (strat.exit.takeProfits[0]?.pct || 4) / 100);
    const tp2Px = isLong ? lastClose * (1 + (strat.exit.takeProfits[1]?.pct || 6.5) / 100) : lastClose * (1 - (strat.exit.takeProfits[1]?.pct || 6.5) / 100);
    const tp3Px = isLong ? lastClose * (1 + (strat.exit.takeProfits[2]?.pct || 9) / 100) : lastClose * (1 - (strat.exit.takeProfits[2]?.pct || 9) / 100);
    min = Math.min(min, slPx, tp3Px); max = Math.max(max, slPx, tp3Px);
    const pPad = (max - min) * 0.08 || 1;
    min -= pPad; max += pPad;

    const totalSlots = bars.length + 6;
    const stepW = iw / totalSlots;
    const xF = (globalIdx) => pad.l + (globalIdx - visStart + 0.5) * stepW;
    const yF = (p) => pad.t + (1 - (p - min) / (max - min)) * ih;

    // Highlight dragged date range
    if (rangeStart !== null && rangeEnd !== null && rangeEnd > rangeStart) {
      const rx1 = Math.max(pad.l, xF(rangeStart));
      const rx2 = Math.min(w - pad.r, xF(rangeEnd));
      if (rx2 > rx1) {
        ctx.fillStyle = 'rgba(56,189,248,0.12)';
        ctx.fillRect(rx1, pad.t, rx2 - rx1, ih);
        ctx.strokeStyle = 'rgba(56,189,248,0.6)';
        ctx.strokeRect(rx1, pad.t, rx2 - rx1, ih);
      }
    }

    // Candlesticks
    const bw = Math.max(1.5, Math.min(11, stepW * 0.65));
    for (let i = visStart; i < visEnd; i++) {
      const b = allBars[i];
      const up = b.close >= b.open;
      const col = up ? '#10b981' : '#ef4444';
      const x = xF(i);
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, yF(b.high)); ctx.lineTo(x, yF(b.low)); ctx.stroke();
      const yt = Math.min(yF(b.open), yF(b.close));
      ctx.fillRect(x - bw / 2, yt, bw, Math.max(1.2, Math.abs(yF(b.close) - yF(b.open))));
    }

    // Configurable indicator overlays (all params live-computed from TV.ta)
    const drawLine = (arr, col, width, dash) => {
      if (!arr) return;
      ctx.save();
      ctx.strokeStyle = col; ctx.lineWidth = width || 1.3;
      if (dash) ctx.setLineDash(dash);
      ctx.beginPath();
      let st = false;
      for (let i = visStart; i < visEnd; i++) {
        const v = arr[i];
        if (v === null || v === undefined || !isFinite(v)) continue;
        if (!st) { ctx.moveTo(xF(i), yF(v)); st = true; } else ctx.lineTo(xF(i), yF(v));
      }
      ctx.stroke();
      ctx.restore();
    };
    ctx.save();
    ctx.beginPath(); ctx.rect(pad.l, pad.t, iw, ih); ctx.clip();
    if (previewOv.ichimoku && ta.ichimokuObj) {
      const ic = ta.ichimokuObj;
      for (let i = visStart + 1; i < visEnd; i++) {
        const a0 = ic.spanA[i - 1], b0 = ic.spanB[i - 1], a1 = ic.spanA[i], b1 = ic.spanB[i];
        if (a0 === null || b0 === null || a1 === null || b1 === null) continue;
        ctx.fillStyle = a1 >= b1 ? 'rgba(16,185,129,0.14)' : 'rgba(239,68,68,0.14)';
        ctx.beginPath();
        ctx.moveTo(xF(i - 1), yF(a0)); ctx.lineTo(xF(i), yF(a1));
        ctx.lineTo(xF(i), yF(b1)); ctx.lineTo(xF(i - 1), yF(b0));
        ctx.closePath(); ctx.fill();
      }
      drawLine(ic.tenkan, '#0ea5e9', 1.1);
      drawLine(ic.kijun, '#ef4444', 1.1);
    }
    if (dynBb) { drawLine(dynBb.upper, '#60a5fa', 1.1, [3, 3]); drawLine(dynBb.lower, '#60a5fa', 1.1, [3, 3]); drawLine(dynBb.mid, '#3b82f6', 0.9); }
    if (dynKc) { drawLine(dynKc.upper, '#38bdf8', 1.1, [4, 2]); drawLine(dynKc.lower, '#38bdf8', 1.1, [4, 2]); }
    if (dynDc) { drawLine(dynDc.upper, '#84cc16', 1.1, [5, 3]); drawLine(dynDc.lower, '#84cc16', 1.1, [5, 3]); }
    if (previewOv.ema20) drawLine(TV.ta.ema(closes, pOf('ema20', 'p', 20)), '#06b6d4', 1.4);
    if (previewOv.ema50) drawLine(TV.ta.ema(closes, pOf('ema50', 'p', 50)), '#a78bfa', 1.4);
    if (previewOv.ema200) drawLine(TV.ta.ema(closes, pOf('ema200', 'p', 200)), '#f97316', 1.6);
    if (previewOv.sma20) drawLine(TV.ta.sma(closes, pOf('sma20', 'p', 20)), '#f59e0b', 1.4);
    if (previewOv.sma50) drawLine(TV.ta.sma(closes, pOf('sma50', 'p', 50)), '#ec4899', 1.4);
    if (previewOv.sma200) drawLine(TV.ta.sma(closes, pOf('sma200', 'p', 200)), '#e11d48', 1.6);
    if (previewOv.vwap) drawLine(TV.ta.vwap(allBars), '#14b8a6', 1.5, [3, 2]);
    if (previewOv.supertrend) {
      const st = TV.ta.supertrend(allBars, pOf('supertrend', 'p', 10), pOf('supertrend', 'm', 3));
      ctx.lineWidth = 1.8;
      for (let i = visStart + 1; i < visEnd; i++) {
        if (st.line[i - 1] === null || st.line[i] === null) continue;
        ctx.strokeStyle = st.dir[i] === 1 ? '#22c55e' : '#ef4444';
        ctx.beginPath(); ctx.moveTo(xF(i - 1), yF(st.line[i - 1])); ctx.lineTo(xF(i), yF(st.line[i])); ctx.stroke();
      }
    }
    if (previewOv.psar) {
      const ps = TV.ta.parabolicSar(allBars, pOf('psar', 'm', 0.02), 0.2);
      for (let i = visStart; i < visEnd; i++) {
        if (ps[i] === null) continue;
        ctx.fillStyle = ps[i] < allBars[i].close ? '#10b981' : '#f43f5e';
        ctx.beginPath(); ctx.arc(xF(i), yF(ps[i]), 2, 0, Math.PI * 2); ctx.fill();
      }
    }
    if (previewOv.sr && ta.sr) {
      ta.sr.supports.slice(0, 2).forEach((s) => drawLine(allBars.map(() => s.avg), 'rgba(16,185,129,0.55)', 1, [4, 4]));
      ta.sr.resistances.slice(0, 2).forEach((r) => drawLine(allBars.map(() => r.avg), 'rgba(239,68,68,0.55)', 1, [4, 4]));
    }
    if (previewOv.fib && ta.fib) {
      ta.fib.levels.forEach((fl) => drawLine(allBars.map(() => fl.price), 'rgba(234,179,8,0.55)', 0.9, [3, 4]));
    }
    ctx.restore();

    // TP1-TP3 / SL level annotations
    const lv = (p, col, lbl) => {
      const y = yF(p);
      ctx.strokeStyle = col; ctx.setLineDash([4, 3]); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(w - pad.r, y); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = col; ctx.font = 'bold 9.5px ui-monospace, monospace'; ctx.textAlign = 'left';
      ctx.fillText(lbl, w - pad.r + 4, y + 3);
    };
    lv(slPx, '#ef4444', 'SL');
    lv(tp1Px, '#34d399', 'TP1');
    lv(tp2Px, '#10b981', 'TP2');
    lv(tp3Px, '#059669', 'TP3');

    // Buy/Sell Entry & Exit Markers + Focused Trade Highlight
    const offset = rangeStart || 0;
    const drawTri = (cx, cy, dir, size, fill, stroke) => {
      ctx.beginPath();
      if (dir === 'up') {
        ctx.moveTo(cx, cy - size);
        ctx.lineTo(cx - size * 0.85, cy + size * 0.75);
        ctx.lineTo(cx + size * 0.85, cy + size * 0.75);
      } else {
        ctx.moveTo(cx, cy + size);
        ctx.lineTo(cx - size * 0.85, cy - size * 0.75);
        ctx.lineTo(cx + size * 0.85, cy - size * 0.75);
      }
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      ctx.stroke();
    };
    const showLabels = (trades || []).length <= 16 || focusedTradeId !== null;
    ctx.save();
    ctx.beginPath(); ctx.rect(pad.l, pad.t, iw, ih); ctx.clip();
    (trades || []).forEach((t) => {
      const isFoc = t.id === focusedTradeId;
      const ex = xF(t.entryIndex + offset), ey = yF(t.entryPrice);
      const xx = xF(t.exitIndex + offset), xy = yF(t.exitPrice);
      const isLongEntry = t.side !== 'SHORT';
      if (isFoc) {
        ctx.fillStyle = 'rgba(251,191,36,0.16)';
        ctx.fillRect(Math.min(ex, xx) - 4, pad.t, Math.abs(xx - ex) + 8, ih);
        ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(xx, xy); ctx.stroke();
      } else {
        ctx.strokeStyle = t.pnl >= 0 ? 'rgba(16,185,129,0.34)' : 'rgba(239,68,68,0.34)';
        ctx.setLineDash([2, 2]); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(xx, xy); ctx.stroke();
        ctx.setLineDash([]);
      }
      // Entry marker: ▲ BUY (green) or ▼ SHORT (red)
      const sz = isFoc ? 7.5 : 5.5;
      drawTri(ex, isLongEntry ? ey + 6 : ey - 6, isLongEntry ? 'up' : 'down', sz, isFoc ? '#fbbf24' : (isLongEntry ? '#10b981' : '#ef4444'), isLight ? '#ffffff' : '#0b101b');
      // Exit marker: opposite triangle colored by win/loss
      const exitCol = t.pnl >= 0 ? '#059669' : '#dc2626';
      drawTri(xx, isLongEntry ? xy - 6 : xy + 6, isLongEntry ? 'down' : 'up', sz, isFoc ? '#fbbf24' : exitCol, isLight ? '#ffffff' : '#0b101b');
      if (showLabels || isFoc) {
        ctx.font = 'bold 8.5px ui-monospace, monospace'; ctx.textAlign = 'center';
        ctx.fillStyle = isLongEntry ? '#10b981' : '#ef4444';
        ctx.fillText(isLongEntry ? 'BUY' : 'SELL', ex, isLongEntry ? ey + 20 : ey - 14);
        ctx.fillStyle = exitCol;
        const exitLbl = String(t.exitReason || 'EXIT').startsWith('TP') ? 'TP' : String(t.exitReason || 'EXIT').startsWith('SL') ? 'SL' : 'EXIT';
        ctx.fillText(exitLbl, xx, isLongEntry ? xy - 14 : xy + 20);
      }
    });
    // Live right-edge price horizontal dashed line
    const liveLy = Math.max(pad.t + 8, Math.min(pad.t + ih - 8, yF(lastClose)));
    const lastCandle = allBars[allBars.length - 1];
    const liveCol = lastCandle && lastCandle.close >= lastCandle.open ? '#10b981' : '#ef4444';
    ctx.strokeStyle = liveCol; ctx.setLineDash([2, 3]); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(pad.l, liveLy); ctx.lineTo(w - pad.r, liveLy); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Right-axis live price pill
    const aMeta = TV.data.getAsset(asset);
    ctx.fillStyle = liveCol;
    ctx.fillRect(w - pad.r + 2, liveLy - 8, pad.r - 4, 16);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 9.5px ui-monospace, monospace'; ctx.textAlign = 'left';
    ctx.fillText(TV.data.formatPrice(lastClose, aMeta ? aMeta.decimals : 2), w - pad.r + 5, liveLy + 3.2, pad.r - 8);

    ctx.fillStyle = isLight ? '#475569' : '#94a3b8';
    ctx.font = '10px ui-monospace, monospace'; ctx.textAlign = 'left';
    ctx.fillText(pvMode === 'pan' ? '60fps Pan (drag) • Focal Zoom (wheel) • Shift+Drag = range' : 'Drag across candles to select backtest date range', pad.l + 4, 13);

    // Dynamic stacked oscillator/momentum sub-panels
    let subY = mainCanvasH + 2;
    const drawSub = (seriesList, optsSub) => {
      ctx.fillStyle = isLight ? '#ffffff' : '#0d1322';
      ctx.fillRect(pad.l, subY, iw, subH);
      ctx.strokeStyle = isLight ? 'rgba(15,23,42,0.12)' : 'rgba(148,163,184,0.16)';
      ctx.lineWidth = 1;
      ctx.strokeRect(pad.l, subY, iw, subH);
      let sMin = optsSub.min !== undefined ? optsSub.min : Infinity;
      let sMax = optsSub.max !== undefined ? optsSub.max : -Infinity;
      if (optsSub.min === undefined || optsSub.max === undefined) {
        seriesList.forEach((s) => {
          for (let i = visStart; i < visEnd; i++) {
            const v = s.arr[i];
            if (v !== null && v !== undefined && isFinite(v)) { if (v < sMin) sMin = v; if (v > sMax) sMax = v; }
          }
        });
        if (!isFinite(sMin) || !isFinite(sMax) || sMax === sMin) { sMin = 0; sMax = 1; }
        const sp = (sMax - sMin) * 0.1; sMin -= sp; sMax += sp;
      }
      const yS = (v) => subY + (1 - (v - sMin) / Math.max(1e-9, sMax - sMin)) * subH;
      if (Array.isArray(optsSub.bands)) {
        optsSub.bands.forEach((bv) => {
          const by = yS(bv);
          if (by < subY + 2 || by > subY + subH - 2) return;
          ctx.strokeStyle = isLight ? 'rgba(15,23,42,0.12)' : 'rgba(148,163,184,0.16)';
          ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(pad.l, by); ctx.lineTo(w - pad.r, by); ctx.stroke(); ctx.setLineDash([]);
          ctx.fillStyle = isLight ? '#64748b' : '#94a3b8'; ctx.font = '8.5px ui-monospace, monospace'; ctx.textAlign = 'left';
          ctx.fillText(String(bv), w - pad.r + 5, by + 3);
        });
      }
      if (optsSub.hist) {
        for (let i = visStart; i < visEnd; i++) {
          const hv = optsSub.hist[i];
          if (hv === null || hv === undefined) continue;
          const zY = yS(0), vY = yS(hv);
          ctx.fillStyle = hv >= 0 ? 'rgba(16,185,129,0.45)' : 'rgba(239,68,68,0.45)';
          ctx.fillRect(xF(i) - bw / 2, Math.min(zY, vY), bw, Math.max(1, Math.abs(vY - zY)));
        }
      }
      seriesList.forEach((s) => {
        ctx.strokeStyle = s.col; ctx.lineWidth = 1.25; ctx.beginPath();
        let st = false;
        for (let i = visStart; i < visEnd; i++) {
          const v = s.arr[i];
          if (v === null || v === undefined || !isFinite(v)) continue;
          if (!st) { ctx.moveTo(xF(i), yS(v)); st = true; } else ctx.lineTo(xF(i), yS(v));
        }
        ctx.stroke();
      });
      ctx.fillStyle = seriesList[0]?.col || '#94a3b8';
      ctx.font = 'bold 9.5px ui-monospace, monospace'; ctx.textAlign = 'left';
      ctx.fillText(optsSub.label, pad.l + 5, subY + 11);
      subY += subH + subGap;
    };
    activeSubs.forEach((key) => {
      if (key === 'rsi') {
        const len = pOf('rsi', 'p', 14), arr = TV.ta.rsi(closes, len);
        drawSub([{ arr, col: '#c084fc' }], { label: `RSI(${len}) ${arr[visEnd - 1]?.toFixed(1) ?? '—'}`, min: 0, max: 100, bands: [30, 70] });
      } else if (key === 'macd') {
        const f = pOf('macd', 'f', 12), s = pOf('macd', 's', 26), g = pOf('macd', 'g', 9), mObj = TV.ta.macd(closes, f, s, g);
        drawSub([{ arr: mObj.line, col: '#38bdf8' }, { arr: mObj.signal, col: '#f59e0b' }], { label: `MACD(${f},${s},${g}) ${mObj.line[visEnd - 1]?.toFixed(2) ?? '—'}`, hist: mObj.hist, bands: [0] });
      } else if (key === 'stoch') {
        const kp = pOf('stoch', 'p', 14), dp = pOf('stoch', 's', 3), so = TV.ta.stochastic(allBars, kp, dp);
        drawSub([{ arr: so.k, col: '#fb7185' }, { arr: so.d, col: '#38bdf8' }], { label: `STOCH(${kp},${dp}) %K ${so.k[visEnd - 1]?.toFixed(1) ?? '—'}`, min: 0, max: 100, bands: [20, 80] });
      } else if (key === 'atr') {
        const len = pOf('atr', 'p', 14), arr = TV.ta.atr(allBars, len);
        drawSub([{ arr, col: '#fbbf24' }], { label: `ATR(${len}) ${arr[visEnd - 1]?.toFixed(2) ?? '—'}` });
      } else if (key === 'adx') {
        const len = pOf('adx', 'p', 14), ao = TV.ta.adx(allBars, len);
        drawSub([{ arr: ao.adx, col: '#2dd4bf' }, { arr: ao.plusDI, col: '#10b981' }, { arr: ao.minusDI, col: '#ef4444' }], { label: `ADX(${len}) ${ao.adx[visEnd - 1]?.toFixed(1) ?? '—'}`, min: 0, max: 60, bands: [25] });
      } else if (key === 'cci') {
        const len = pOf('cci', 'p', 20), arr = TV.ta.cci(allBars, len);
        drawSub([{ arr, col: '#a3e635' }], { label: `CCI(${len}) ${arr[visEnd - 1]?.toFixed(1) ?? '—'}`, bands: [-100, 100] });
      } else if (key === 'obv') {
        const arr = TV.ta.obv(allBars);
        drawSub([{ arr, col: '#818cf8' }], { label: `OBV ${TV.data.formatCompact(arr[visEnd - 1] || 0)}` });
      } else if (key === 'willr') {
        const len = pOf('willr', 'p', 14), arr = TV.ta.williamsR(allBars, len);
        drawSub([{ arr, col: '#f472b6' }], { label: `W%R(${len}) ${arr[visEnd - 1]?.toFixed(1) ?? '—'}`, min: -100, max: 0, bands: [-20, -80] });
      }
    });

    canvas._meta = { pad, iw, stepW, count: allBars.length, visStart, visCount, totalSlots };
  }

  function drawSyncedCurves(eqCv, ddCv, pnlCv, res) {
    if (!res || !res.equityCurve || res.equityCurve.length < 2) return;
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    const bg = isLight ? '#f8fafc' : '#0b101b';

    // Equity Curve vs Buy & Hold
    if (eqCv) {
      const w = Math.max(240, Math.floor(eqCv.parentElement.getBoundingClientRect().width));
      const h = 165, dpr = Math.min(window.devicePixelRatio || 1, 2);
      eqCv.width = w * dpr; eqCv.height = h * dpr; eqCv.style.height = h + 'px';
      const ctx = eqCv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
      const curve = res.equityCurve;
      const vals = curve.flatMap((c) => [c.equity, c.buyHold]);
      let min = Math.min(...vals), max = Math.max(...vals);
      if (max === min) { min *= 0.98; max *= 1.02; }
      const pad = { l: 50, r: 10, t: 18, b: 16 };
      const iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
      const xF = (i) => pad.l + (i / (curve.length - 1)) * iw;
      const yF = (v) => pad.t + (1 - (v - min) / (max - min)) * ih;
      ctx.strokeStyle = '#94a3b8'; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.2; ctx.beginPath();
      curve.forEach((p, i) => { if (i === 0) ctx.moveTo(xF(i), yF(p.buyHold)); else ctx.lineTo(xF(i), yF(p.buyHold)); });
      ctx.stroke(); ctx.setLineDash([]);
      const up = curve[curve.length - 1].equity >= curve[0].equity;
      ctx.strokeStyle = up ? '#10b981' : '#ef4444'; ctx.lineWidth = 2; ctx.beginPath();
      curve.forEach((p, i) => { if (i === 0) ctx.moveTo(xF(i), yF(p.equity)); else ctx.lineTo(xF(i), yF(p.equity)); });
      ctx.stroke();
      if (syncHoverIdx >= 0 && syncHoverIdx < curve.length) {
        const hx = xF(syncHoverIdx);
        ctx.strokeStyle = 'rgba(148,163,184,0.6)'; ctx.setLineDash([2, 2]);
        ctx.beginPath(); ctx.moveTo(hx, pad.t); ctx.lineTo(hx, pad.t + ih); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = isLight ? '#0f172a' : '#f8fafc'; ctx.font = 'bold 10px ui-monospace, monospace'; ctx.textAlign = 'right';
        ctx.fillText(`Eq $${Math.round(curve[syncHoverIdx].equity)} | B&H $${Math.round(curve[syncHoverIdx].buyHold)}`, w - pad.r, 12);
      }
      ctx.textAlign = 'left'; ctx.font = '10px ui-monospace, monospace';
      ctx.fillStyle = up ? '#10b981' : '#ef4444'; ctx.fillText('● Equity', pad.l, 12);
      ctx.fillStyle = '#94a3b8'; ctx.fillText('--- B&H', pad.l + 58, 12);
      eqCv._xMeta = { pad, iw, len: curve.length };
    }

    // Drawdown Sub-Chart (synced crosshair!)
    if (ddCv) {
      const w = Math.max(240, Math.floor(ddCv.parentElement.getBoundingClientRect().width));
      const h = 110, dpr = Math.min(window.devicePixelRatio || 1, 2);
      ddCv.width = w * dpr; ddCv.height = h * dpr; ddCv.style.height = h + 'px';
      const ctx = ddCv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
      const dd = res.drawdownCurve || [];
      const maxDd = Math.max(1, ...dd.map((d) => d.ddPct));
      const pad = { l: 50, r: 10, t: 16, b: 14 };
      const iw = w - pad.l - pad.r, ih = h - pad.t - pad.b;
      const xF = (i) => pad.l + (i / Math.max(1, dd.length - 1)) * iw;
      ctx.beginPath(); ctx.moveTo(pad.l, pad.t);
      dd.forEach((d, i) => ctx.lineTo(xF(i), pad.t + (d.ddPct / maxDd) * ih));
      ctx.lineTo(pad.l + iw, pad.t); ctx.closePath();
      ctx.fillStyle = 'rgba(239,68,68,0.28)'; ctx.fill();
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 1.4; ctx.stroke();
      if (syncHoverIdx >= 0 && syncHoverIdx < dd.length) {
        const hx = xF(syncHoverIdx);
        ctx.strokeStyle = 'rgba(148,163,184,0.6)'; ctx.setLineDash([2, 2]);
        ctx.beginPath(); ctx.moveTo(hx, pad.t); ctx.lineTo(hx, pad.t + ih); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#ef4444'; ctx.font = 'bold 10px ui-monospace, monospace'; ctx.textAlign = 'right';
        ctx.fillText(`-${dd[syncHoverIdx].ddPct.toFixed(2)}%`, w - pad.r, 11);
      }
      ctx.fillStyle = '#94a3b8'; ctx.font = '10px ui-monospace, monospace'; ctx.textAlign = 'left';
      ctx.fillText('Drawdown % (Synced)', pad.l, 11);
      ddCv._xMeta = { pad, iw, len: dd.length };
    }

    // Per-Trade P&L Bars
    if (pnlCv) {
      const w = Math.max(240, Math.floor(pnlCv.parentElement.getBoundingClientRect().width));
      const h = 110, dpr = Math.min(window.devicePixelRatio || 1, 2);
      pnlCv.width = w * dpr; pnlCv.height = h * dpr; pnlCv.style.height = h + 'px';
      const ctx = pnlCv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
      const ts = res.trades || [];
      ctx.fillStyle = '#94a3b8'; ctx.font = '10px ui-monospace, monospace'; ctx.textAlign = 'left';
      ctx.fillText(`Per-Trade P&L (${ts.length})`, 10, 12);
      if (!ts.length) return;
      const maxAbs = Math.max(1, ...ts.map((t) => Math.abs(t.pnl)));
      const midY = 62, padL = 12, iw = w - 24;
      const bw = Math.max(4, Math.min(24, iw / ts.length - 3));
      ctx.strokeStyle = 'rgba(148,163,184,0.28)'; ctx.beginPath(); ctx.moveTo(padL, midY); ctx.lineTo(w - 12, midY); ctx.stroke();
      ts.forEach((t, i) => {
        const x = padL + (i / ts.length) * iw + 2;
        const bh = (Math.abs(t.pnl) / maxAbs) * 38;
        ctx.fillStyle = t.id === focusedTradeId ? '#fbbf24' : (t.pnl >= 0 ? '#10b981' : '#ef4444');
        ctx.fillRect(x, t.pnl >= 0 ? midY - bh : midY, bw, Math.max(2, bh));
      });
    }
  }

  function exportTradesCsv(trades) {
    const rows = [['ID', 'Side', 'EntryTime', 'ExitTime', 'EntryPrice', 'ExitPrice', 'Size', 'PnL', 'PnLPct', 'Fees', 'ExitReason', 'DurationBars']];
    trades.forEach((t) => rows.push([t.id, t.side, new Date(t.entryTime).toISOString(), new Date(t.exitTime).toISOString(), t.entryPrice.toFixed(4), t.exitPrice.toFixed(4), t.size.toFixed(6), t.pnl.toFixed(2), t.pnlPct.toFixed(2), t.fees.toFixed(2), t.exitReason, t.durationBars]));
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    a.download = `nexopulse-backtest-${asset.replace('/', '')}.csv`;
    a.click();
    TV.store.toast('Exported backtest trade log CSV', 'bull');
  }

  function render(container) {
    activeContainer = container;
    ensureLiveSub();
    ensureInitialized();
    const esc = TV.store.escapeHtml;
    const saved = TV.strategy.loadSaved();
    const selNode = graph.nodes.find((n) => n.id === selectedNodeId) || null;
    const allBars = TV.data.getCandles(asset, timeframe) || [];
    const filteredTrades = btResult ? btResult.trades.filter((t) => {
      if (tradeFilter === 'wins') return t.pnl > 0;
      if (tradeFilter === 'losses') return t.pnl <= 0;
      if (tradeFilter === 'sl') return String(t.exitReason).startsWith('SL') || t.exitReason === 'TRAILING_SL';
      if (tradeFilter === 'tp') return String(t.exitReason).startsWith('TP');
      return true;
    }) : [];

    const pStats = TV.live && TV.live.getPipelineStats ? TV.live.getPipelineStats() : { wsOpen: false, cachedSeries: 0, stale: false };
    const starred = TV.store.isStarred ? TV.store.isStarred(asset) : TV.store.state.watchlist.includes(asset);

    container.innerHTML = `
      <div class="stack sb-wrap">
        <!-- Header Toolbar (Zero confirmation dialogs: 1-click Backtest Now!) -->
        <section class="panel">
          <div class="panel-header" style="flex-wrap:wrap;gap:8px">
            <div>
              <h2 class="panel-title">${TV.icon('sparkle', 16)} Strategy Builder</h2>
              <div class="row" style="gap:6px;flex-wrap:wrap;margin-top:2px">
                <span id="sb-pipe-pill" class="sb-pipe-pill ${pStats.wsOpen ? 'ok' : pStats.stale ? 'warn' : ''}">${pStats.wsOpen ? '● MUX WS LIVE' : pStats.stale ? '● STALE FEED' : '● CACHED REST'} · ${pStats.cachedSeries || 0} cached</span>
                <span class="mono" id="sb-live-px" style="font-size:11.5px;font-weight:700">${TV.data.formatPrice(TV.data.getAsset(asset).price, TV.data.getAsset(asset).decimals)}</span>
                <span class="panel-subtitle">Crypto, Gold, Silver &amp; FX • Real-Time Chart • Worker Backtest</span>
              </div>
            </div>
            <div class="row" style="gap:6px;flex-wrap:wrap">
              <label class="row" style="font-size:11.5px;gap:5px;cursor:pointer"><input type="checkbox" id="sb-autorun" ${autoRun ? 'checked' : ''} /> Auto-Run</label>
              <button type="button" class="btn btn-sm" id="sb-auto-layout">Auto-Layout</button>
              <button type="button" class="btn btn-sm" id="sb-undo" ${undoStack.length ? '' : 'disabled'}>Undo</button>
              <button type="button" class="btn btn-sm" id="sb-redo" ${redoStack.length ? '' : 'disabled'}>Redo</button>
              <button type="button" class="btn btn-sm" id="sb-save">${TV.icon('bookmark', 12)} Save</button>
              <button type="button" class="btn btn-sm" id="sb-send-charts">${TV.icon('candles', 12)} Charts</button>
              ${runningBt
                ? `<button type="button" class="btn btn-bear" id="sb-cancel-bt">Cancel (${btProgress}%)</button>`
                : `<button type="button" class="btn btn-bull" id="sb-run-bt">${TV.icon('signal', 13)} Backtest</button>`}
            </div>
          </div>
          ${runningBt ? `<div class="sb-prog-track"><div id="sb-prog-fill" class="sb-prog-fill" style="width:${btProgress}%"></div><span id="sb-prog-lbl" class="sb-prog-lbl">${btProgress}%</span></div>` : ''}
        </section>

        <!-- Primary Side-by-Side Split-Pane Workspace -->
        <div class="sb-split">
          <aside class="panel">
            <div class="panel-body stack" style="gap:10px">
              <div class="field">
                <label for="sb-prompt"><strong>Plain-English Rules</strong></label>
                <textarea id="sb-prompt" class="input" rows="3" style="font-size:12px">${esc(promptText)}</textarea>
                <button type="button" class="btn btn-primary" id="sb-parse" ${parsing ? 'disabled' : ''}>${TV.icon('bot', 13)} ${parsing ? 'Parsing…' : 'Parse Rules → Graph'}</button>
              </div>
              ${warnings.length ? `<div class="banner banner-warn" style="font-size:11px;flex-direction:column;align-items:flex-start;gap:2px">${warnings.map((w) => `<span>• ${esc(w)}</span>`).join('')}</div>` : ''}
              <div class="row" style="gap:4px;flex-wrap:wrap">${TV.strategy.EXAMPLES.map((ex, i) => `<button type="button" class="chip" style="font-size:10.5px;padding:2px 7px" data-sb-ex="${i}">${esc(ex.label)}</button>`).join('')}</div>
              <div class="grid-3" style="gap:6px">
                <div class="field"><label style="font-size:10px">Capital ($)</label><input id="sb-cap" class="input mono" type="number" min="100" value="${btCfg.initialCapital}" style="padding:4px 6px;font-size:11.5px" /></div>
                <div class="field"><label style="font-size:10px">Fees (%)</label><input id="sb-fee" class="input mono" type="number" step="0.01" value="${btCfg.feesPct}" style="padding:4px 6px;font-size:11.5px" /></div>
                <div class="field"><label style="font-size:10px">Slip (%)</label><input id="sb-slip" class="input mono" type="number" step="0.01" value="${btCfg.slippagePct}" style="padding:4px 6px;font-size:11.5px" /></div>
              </div>
              <div style="background:var(--bg-card);border:1px solid var(--border-subtle);border-radius:var(--radius-sm);padding:8px;font-size:11px"><strong>Synced Summary:</strong> ${esc(TV.strategy.astToSummary(ast))}</div>
              ${saved.length ? `<div class="stack" style="gap:3px;max-height:90px;overflow-y:auto">${saved.slice(0, 4).map((s, idx) => `<button type="button" class="btn btn-sm" style="justify-content:space-between;font-size:10.5px" data-sb-load="${idx}"><span>${esc(s.name)}</span><span class="text-muted">${esc(s.timeframe)}</span></button>`).join('')}</div>` : ''}
            </div>
          </aside>

          <div class="stack" style="gap:12px;min-width:0">
            <!-- 60fps Interactive Candlestick Preview (Focal Zoom + Inertia Pan + Quick Asset/TF Pills + Watchlist Star) -->
            <section class="panel">
              <div class="panel-header" style="flex-wrap:wrap;gap:6px">
                <div class="row" style="gap:4px;flex-wrap:wrap">
                  ${QUICK_ASSETS.map(([sym, lbl]) => `<button type="button" class="chip ${asset === sym ? 'active' : ''}" data-sb-qa="${sym}">${lbl}</button>`).join('')}
                  <button type="button" class="btn-icon sb-star-btn ${starred ? 'starred' : ''}" id="sb-star-btn" title="${starred ? 'Remove from watchlist stars' : 'Star asset in watchlist'}" aria-label="Toggle watchlist star">${starred ? '★' : '☆'}</button>
                  <select id="sb-asset" class="select" style="width:auto;padding:4px 8px;font-size:11.5px">
                    ${TV.data.market.assets.map((a) => `<option value="${a.symbol}" ${a.symbol === asset ? 'selected' : ''}>${a.symbol}</option>`).join('')}
                  </select>
                </div>
                <div class="row" style="gap:3px;flex-wrap:wrap">
                  ${ALL_TFS.map((t) => `<button type="button" class="seg-btn ${t === timeframe ? 'active' : ''}" style="padding:2px 6px;font-size:10.5px" data-sb-tfbtn="${t}">${t}</button>`).join('')}
                </div>
              </div>
              <div class="row-between" style="padding:4px 12px;border-bottom:1px solid var(--border-subtle);flex-wrap:wrap;gap:6px;font-size:11px">
                <div class="row" style="gap:8px">
                  <div class="seg-group">
                    <button type="button" class="seg-btn ${pvMode === 'pan' ? 'active' : ''}" style="padding:2px 7px;font-size:10.5px" data-pv-mode="pan">Pan / Zoom</button>
                    <button type="button" class="seg-btn ${pvMode === 'range' ? 'active' : ''}" style="padding:2px 7px;font-size:10.5px" data-pv-mode="range">Select Range</button>
                  </div>
                  <div class="seg-group" aria-label="Chart navigation controls">
                    <button type="button" class="seg-btn" id="sb-pv-zout" title="Zoom out" style="padding:2px 7px;font-size:11px">−</button>
                    <button type="button" class="seg-btn" id="sb-pv-zin" title="Zoom in" style="padding:2px 7px;font-size:11px">+</button>
                    <button type="button" class="seg-btn" id="sb-pv-left" title="Pan left (older bars)" style="padding:2px 6px;font-size:10.5px">◀</button>
                    <button type="button" class="seg-btn" id="sb-pv-right" title="Pan right (newer bars)" style="padding:2px 6px;font-size:10.5px">▶</button>
                    <button type="button" class="seg-btn" id="sb-pv-live" title="Reset view to latest live candle" style="padding:2px 6px;font-size:10.5px">Live</button>
                  </div>
                  <div class="sb-ind-wrap" id="sb-ind-wrap">
                    <button type="button" class="btn btn-sm ${indMenuOpen ? 'btn-primary' : ''}" id="sb-ind-btn" aria-haspopup="menu" aria-expanded="${indMenuOpen ? 'true' : 'false'}" aria-controls="sb-ind-menu">
                      <strong style="font-style:italic;font-family:Georgia,serif">fx</strong> Indicators (${SB_INDICATORS.filter((d) => previewOv[d.key]).length}) ▾
                    </button>
                    <div class="sb-ind-menu" id="sb-ind-menu" role="menu" style="display:${indMenuOpen ? 'block' : 'none'}">
                      <div class="row-between" style="gap:6px;padding:0 2px 6px;border-bottom:1px solid var(--border-subtle);margin-bottom:5px">
                        <input type="search" id="sb-ind-search" class="input" value="${esc(indSearch)}" placeholder="Search indicators…" aria-label="Search technical indicators" style="padding:4px 7px;font-size:11px;flex:1" />
                        <button type="button" class="btn-ghost" id="sb-ind-clear" style="font-size:10.5px;color:var(--bear);cursor:pointer;padding:2px 5px">Clear</button>
                      </div>
                      <div class="sb-ind-scroll">
                        ${['Trend / Overlays', 'Levels', 'Sub-Panels'].map((grp) => {
                          const q = indSearch.trim().toLowerCase();
                          const rows = SB_INDICATORS.filter((d) => d.group === grp && (!q || d.label.toLowerCase().includes(q) || d.key.toLowerCase().includes(q)));
                          if (!rows.length) return '';
                          return `<div class="ci-group-lbl">${grp}</div>` + rows.map((d) => {
                            const on = Boolean(previewOv[d.key]);
                            return `
                              <div class="sb-ind-item ${on ? 'active' : ''}" role="menuitemcheckbox" aria-checked="${on ? 'true' : 'false'}">
                                <label class="row" style="gap:7px;flex:1;cursor:pointer;font-size:11.5px">
                                  <input type="checkbox" data-sb-ind="${d.key}" ${on ? 'checked' : ''} />
                                  <span class="ci-dot" style="background:${d.color}"></span>
                                  <span>${d.label}</span>
                                </label>
                                ${on && d.params.length ? `
                                  <div class="sb-ind-params">
                                    ${d.params.map((pm) => `
                                      <label class="sb-ind-pf"><span>${pm.lbl}</span><input type="number" data-ind-pk="${d.key}" data-ind-pn="${pm.k}" value="${indParams[d.key][pm.k]}" min="${pm.min}" max="${pm.max}" step="${pm.step || 1}" aria-label="${d.label} ${pm.lbl}" /></label>
                                    `).join('')}
                                  </div>
                                ` : ''}
                              </div>
                            `;
                          }).join('');
                        }).join('')}
                      </div>
                    </div>
                  </div>
                </div>
                <div class="row" style="gap:8px;flex-wrap:wrap">
                  <span class="text-bull" style="font-weight:700">▲ BUY</span>
                  <span class="text-bear" style="font-weight:700">▼ SELL / Exit</span>
                  ${btResult ? `<span class="badge ${btResult.metrics.winRatePct >= 50 ? 'badge-bull' : 'badge-bear'}" style="font-size:9.5px">WR ${btResult.metrics.totalTrades ? btResult.metrics.winRatePct.toFixed(1) + '%' : '--%'} · ${btResult.metrics.totalTrades} trades</span>` : ''}
                  ${rangeStart !== null ? `<button type="button" class="chip active" id="sb-reset-range">Range: ${rangeEnd - rangeStart + 1} bars ✕</button>` : '<span class="text-muted">Full range</span>'}
                </div>
              </div>
              <div class="row" style="gap:5px;padding:3px 12px;flex-wrap:wrap;min-height:22px" id="sb-active-inds">
                ${SB_INDICATORS.filter((d) => previewOv[d.key]).map((d) => `
                  <span class="sb-ind-chip" style="border-color:${d.color}55"><span class="ci-dot" style="background:${d.color}"></span>${d.label}${d.params.length ? ' (' + d.params.map((pm) => indParams[d.key][pm.k]).join(',') + ')' : ''}<button type="button" data-sb-ind-rm="${d.key}" aria-label="Remove ${d.label}">×</button></span>
                `).join('')}
              </div>
              <div class="chart-stage" style="border:none;border-radius:0"><canvas id="sb-preview-cv" style="cursor:${pvMode === 'pan' ? 'grab' : 'crosshair'}"></canvas></div>
            </section>

            <section class="panel sb-canvas-panel">
            <div class="panel-header" style="padding:8px 12px">
              <div class="row" style="gap:6px"><strong style="font-size:12.5px">Visual Node Graph</strong><span class="badge badge-info">${graph.nodes.length} nodes</span></div>
              <div class="row" style="gap:5px">
                <button type="button" class="btn btn-sm" id="sb-add-cond">+ Condition</button>
                <button type="button" class="btn btn-sm" id="sb-zm-out">−</button>
                <span class="mono text-muted" style="font-size:10.5px">${Math.round(graphZoom * 100)}%</span>
                <button type="button" class="btn btn-sm" id="sb-zm-in">+</button>
              </div>
            </div>
            <div class="sb-graph-area" style="min-height:310px">
              <div class="sb-graph-stage" style="transform:scale(${graphZoom});transform-origin:0 0">
                <svg class="sb-edges-svg" width="1020" height="400">
                  <defs><marker id="sb-arr" markerWidth="8" markerHeight="8" refX="7" refY="3.5" orient="auto"><polygon points="0 0, 8 3.5, 0 7" fill="#64748b" /></marker></defs>
                  ${graph.edges.map((ed) => {
                    const a = graph.nodes.find((n) => n.id === ed.from), b = graph.nodes.find((n) => n.id === ed.to);
                    if (!a || !b) return '';
                    const x1 = a.x + 158, y1 = a.y + 32, x2 = b.x, y2 = b.y + 32, mx = (x1 + x2) / 2;
                    return `<path d="M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}" fill="none" stroke="#64748b" stroke-width="2" marker-end="url(#sb-arr)" />`;
                  }).join('')}
                </svg>
                ${graph.nodes.map((n) => `
                  <div class="sb-node ${n.id === selectedNodeId ? 'selected' : ''}" data-sb-node="${n.id}" style="left:${n.x}px;top:${n.y}px;border-top:3px solid ${nodeColor(n.type)}">
                    <div class="sb-node-type" style="color:${nodeColor(n.type)}">${esc(n.type)}</div>
                    <div class="sb-node-title">${esc(n.title)}</div>
                    <div class="sb-node-sub">${esc(n.sub)}</div>
                  </div>
                `).join('')}
              </div>
              ${selNode ? `<div class="sb-inspector"><div class="row-between"><strong style="font-size:12px">Edit ${esc(selNode.title)}</strong><button type="button" class="btn-icon" id="sb-insp-close">✕</button></div>${renderInspectorFields(selNode, ast)}</div>` : ''}
            </div>
          </section>
          </div>
        </div>

        <!-- Integrated P&L Display & Sticky Summary Banner -->
        ${btResult ? `
          <div class="sb-sticky-pnl" role="status">
            <div class="row" style="gap:10px;flex-wrap:wrap">
              <strong style="font-size:14px">Net P&amp;L: <span class="mono ${btResult.metrics.netProfitUsd >= 0 ? 'text-bull' : 'text-bear'}">${TV.data.formatCurrency(btResult.metrics.netProfitUsd)} (${btResult.metrics.totalReturnPct >= 0 ? '+' : ''}${btResult.metrics.totalReturnPct.toFixed(2)}%)</span></strong>
              <span class="text-muted mono" style="font-size:12px">vs Buy &amp; Hold ${btResult.metrics.buyHoldReturnPct.toFixed(2)}%</span>
              ${btCacheHit ? '<span class="badge badge-bull" style="font-size:9.5px">HASH CACHED</span>' : `<span class="badge badge-info" style="font-size:9.5px">${btWorkerMode === 'web_worker' ? 'WORKER' : 'FALLBACK'}${btDurationMs !== null ? ' · ' + btDurationMs.toFixed(1) + 'ms' : ''}</span>`}
            </div>
            <div class="row" style="gap:6px">
              <button type="button" class="btn btn-sm btn-primary" id="sb-send-chat">${TV.icon('send', 12)} Send Results to Chat</button>
              <button type="button" class="btn btn-sm" id="sb-export-csv">${TV.icon('download', 12)} CSV</button>
            </div>
          </div>
        ` : ''}

        ${btError ? `<div class="banner banner-bear">${TV.icon('alert', 15)}<span>${esc(btError)}</span></div>` : ''}

        <section class="panel">
          <div class="panel-header" style="cursor:pointer" id="sb-drawer-toggle">
            <h3 class="panel-title">Backtest Analytics &amp; Trade Log</h3>
            <span class="text-muted" style="font-size:11.5px">${drawerOpen ? 'Hide ▲' : 'Show ▼'}</span>
          </div>
          ${drawerOpen ? (() => {
            const m = btResult ? btResult.metrics : null;
            const tradesList = btResult ? (btResult.trades || []) : [];
            const winsCnt = tradesList.filter((t) => t.pnl > 0).length;
            const lossesCnt = tradesList.filter((t) => t.pnl <= 0).length;
            const totalCnt = m ? m.totalTrades : 0;
            const hasWr = m !== null && totalCnt > 0;
            const wrTone = !hasWr ? 'idle' : m.winRatePct >= 50 ? 'good' : 'low';
            const wrText = hasWr ? m.winRatePct.toFixed(1) + '%' : '--%';
            const wrTip = !m
              ? 'Run a backtest to calculate Win Rate across Crypto, Gold, or Silver'
              : totalCnt === 0
                ? '0 Wins out of 0 Trades (no signals triggered)'
                : `${winsCnt} ${winsCnt === 1 ? 'Win' : 'Wins'} out of ${totalCnt} ${totalCnt === 1 ? 'Trade' : 'Trades'} (${lossesCnt} ${lossesCnt === 1 ? 'Loss' : 'Losses'})`;
            return `
            <div class="panel-body stack">
              <!-- Prominent Win Rate Hero Summary Grid (Always visible; '--%' before run) -->
              <div class="sb-wr-grid" data-testid="backtest-summary-grid">
                <div class="sb-wr-hero ${wrTone}" tabindex="0" aria-label="Win Rate: ${wrText}. ${wrTip}" data-testid="win-rate-hero">
                  <div class="sb-wr-tooltip" role="tooltip">${esc(wrTip)}</div>
                  <div class="row-between" style="gap:6px">
                    <span class="stat-label" style="margin:0">Win Rate</span>
                    <span class="badge ${wrTone === 'good' ? 'badge-bull' : wrTone === 'low' ? 'badge-bear' : 'badge-neutral'}" style="font-size:9.5px">${wrTone === 'good' ? '≥ 50% EDGE' : wrTone === 'low' ? '< 50% RISK' : 'AWAITING RUN'}</span>
                  </div>
                  <div class="sb-wr-value mono">${wrText}</div>
                  <div class="sb-wr-sub">${hasWr ? `<strong>${winsCnt} W</strong> / ${lossesCnt} L · ${totalCnt} trades` : 'Hover for Wins / Total breakdown'}</div>
                  <div class="sb-wr-bar"><span style="width:${hasWr ? Math.max(0, Math.min(100, m.winRatePct)).toFixed(1) : 0}%"></span></div>
                </div>

                <div class="sb-wr-metrics">
                  <div class="stat-card">
                    <div class="stat-label">Net P&amp;L</div>
                    <div class="stat-value mono ${m ? (m.netProfitUsd >= 0 ? 'text-bull' : 'text-bear') : 'text-muted'}">${m ? TV.data.formatCurrency(m.netProfitUsd) : '--'}</div>
                    <div class="text-muted mono" style="font-size:10.5px;margin-top:2px">${m ? `${m.totalReturnPct >= 0 ? '+' : ''}${m.totalReturnPct.toFixed(2)}%` : '--%'}</div>
                  </div>
                  <div class="stat-card">
                    <div class="stat-label">Total Trades</div>
                    <div class="stat-value mono">${m ? totalCnt : '--'}</div>
                    <div class="text-muted mono" style="font-size:10.5px;margin-top:2px">${m ? `<span class="text-bull">${winsCnt}W</span> · <span class="text-bear">${lossesCnt}L</span>` : '-- W · -- L'}</div>
                  </div>
                  <div class="stat-card">
                    <div class="stat-label">Profit Factor</div>
                    <div class="stat-value mono ${m ? (m.profitFactor >= 1.5 ? 'text-bull' : m.profitFactor < 1 ? 'text-bear' : '') : 'text-muted'}">${m ? (m.profitFactor >= 99 ? '∞' : m.profitFactor.toFixed(2)) : '--'}</div>
                    <div class="text-muted mono" style="font-size:10.5px;margin-top:2px">Sharpe ${m ? m.sharpeRatio.toFixed(2) : '--'}</div>
                  </div>
                  <div class="stat-card">
                    <div class="stat-label">Max Drawdown</div>
                    <div class="stat-value mono ${m ? 'text-bear' : 'text-muted'}">${m ? `−${m.maxDrawdownPct.toFixed(2)}%` : '--%'}</div>
                    <div class="text-muted mono" style="font-size:10.5px;margin-top:2px">Avg ${m ? m.avgTradeDurationBars.toFixed(1) + ' bars' : '--'}</div>
                  </div>
                </div>
              </div>

              ${!btResult ? '<div class="empty-state" style="padding:18px">Click <strong>Backtest</strong> (or switch Crypto, Gold, or Silver with Auto-Run ON) to plot Buy/Sell markers and populate Win Rate, equity curves, and trade history.</div>' : `
                <div class="chart-stage" style="padding:3px"><canvas id="sb-eq-canvas"></canvas></div>
                <div class="grid-2" style="gap:10px">
                  <div class="chart-stage" style="padding:3px"><canvas id="sb-dd-canvas"></canvas></div>
                  <div class="chart-stage" style="padding:3px"><canvas id="sb-pnl-canvas"></canvas></div>
                </div>
                <div class="row-between" style="flex-wrap:wrap;gap:6px">
                  <strong style="font-size:12.5px">Click any trade to highlight on candlestick chart (${filteredTrades.length})</strong>
                  <div class="seg-group">${[['all', 'All'], ['wins', 'Wins'], ['losses', 'Losses'], ['sl', 'SL'], ['tp', 'TP']].map(([k, l]) => `<button type="button" class="seg-btn ${tradeFilter === k ? 'active' : ''}" data-sb-tf="${k}">${l}</button>`).join('')}</div>
                </div>
                <div class="table-wrap">
                  <table class="data-table">
                    <thead><tr><th>ID</th><th>Side</th><th class="text-right">Entry</th><th class="text-right">Exit</th><th class="text-right">P&amp;L</th><th>Reason</th></tr></thead>
                    <tbody>
                      ${filteredTrades.length ? filteredTrades.map((t) => `
                        <tr data-foc-trade="${t.id}" style="cursor:pointer;${t.id === focusedTradeId ? 'background:rgba(251,191,36,0.14)' : ''}">
                          <td class="mono"><strong>${t.id}</strong></td>
                          <td><span class="badge ${t.side === 'LONG' ? 'badge-bull' : 'badge-bear'}">${t.side}</span></td>
                          <td class="text-right mono">${TV.data.formatPrice(t.entryPrice, TV.data.getAsset(asset).decimals)}</td>
                          <td class="text-right mono">${TV.data.formatPrice(t.exitPrice, TV.data.getAsset(asset).decimals)}</td>
                          <td class="text-right mono ${t.pnl >= 0 ? 'text-bull' : 'text-bear'}"><strong>${TV.data.formatCurrency(t.pnl)}</strong></td>
                          <td><span class="badge badge-neutral">${t.exitReason}</span></td>
                        </tr>
                      `).join('') : '<tr><td colspan="6" class="empty-state">No trades match filter.</td></tr>'}
                    </tbody>
                  </table>
                </div>
              `}
            </div>
          `; })() : ''}
        </section>
      </div>
    `;

    // Render Candlestick Preview + 60fps Focal Wheel Zoom + Inertia Pan + Drag Range Selection
    const pvCv = container.querySelector('#sb-preview-cv');
    drawCandlePreview(pvCv, allBars, btResult ? btResult.trades : [], ast);
    if (pvCv && pvCv._meta) {
      let dragStartIdx = null;
      let isPanning = false;
      let panStartX = 0, panStartOff = 0, lastX = 0, lastT = 0;
      const stopPvInertia = () => {
        if (pvInertiaRaf !== null) { cancelAnimationFrame(pvInertiaRaf); pvInertiaRaf = null; }
        pvPanVel = 0;
      };
      const idxAt = (clientX) => {
        const r = pvCv.getBoundingClientRect();
        const m = pvCv._meta;
        return Math.max(0, Math.min(allBars.length - 1, Math.floor((clientX - r.left - m.pad.l) / m.stepW) + m.visStart));
      };
      pvCv.onwheel = (e) => {
        e.preventDefault();
        stopPvInertia();
        const r = pvCv.getBoundingClientRect();
        const m = pvCv._meta;
        const rel = Math.max(0, Math.min(1, (e.clientX - r.left - m.pad.l) / Math.max(1, m.iw)));
        const factor = e.deltaY > 0 ? 1.12 : 0.89;
        const oldVis = pvViewCount;
        pvViewCount = Math.max(18, Math.min(Math.max(120, allBars.length), oldVis * factor));
        pvRightOff = pvRightOff + (oldVis - pvViewCount) * (1 - rel);
        drawCandlePreview(pvCv, allBars, btResult ? btResult.trades : [], ast);
      };
      pvCv.onmousedown = (e) => {
        stopPvInertia();
        if (pvMode === 'range' || e.shiftKey) {
          dragStartIdx = idxAt(e.clientX);
          return;
        }
        isPanning = true;
        panStartX = e.clientX;
        lastX = e.clientX;
        lastT = performance.now();
        panStartOff = pvRightOff;
        pvCv.style.cursor = 'grabbing';
      };
      pvCv.onmousemove = (e) => {
        if (dragStartIdx !== null) {
          const idx = idxAt(e.clientX);
          rangeStart = Math.min(dragStartIdx, idx);
          rangeEnd = Math.max(dragStartIdx, idx);
          drawCandlePreview(pvCv, allBars, btResult ? btResult.trades : [], ast);
          return;
        }
        if (isPanning && pvCv._meta) {
          const m = pvCv._meta;
          const cpp = m.totalSlots / Math.max(1, m.iw);
          pvRightOff = panStartOff + (e.clientX - panStartX) * cpp;
          const now = performance.now();
          const dt = Math.max(4, now - lastT);
          pvPanVel = pvPanVel * 0.45 + Math.max(-12, Math.min(12, ((e.clientX - lastX) * cpp) * (16.667 / dt))) * 0.55;
          lastX = e.clientX; lastT = now;
          drawCandlePreview(pvCv, allBars, btResult ? btResult.trades : [], ast);
        }
      };
      pvCv.onmouseup = () => {
        if (dragStartIdx !== null && rangeEnd !== null && rangeEnd - rangeStart > 5) {
          dragStartIdx = null;
          if (autoRun) executeBacktest(container, false);
          else render(container);
          return;
        }
        dragStartIdx = null;
        if (isPanning) {
          isPanning = false;
          pvCv.style.cursor = pvMode === 'pan' ? 'grab' : 'crosshair';
          if (Math.abs(pvPanVel) >= 0.12 && (performance.now() - lastT) < 120) {
            let prev = performance.now();
            const tick = (ts) => {
              const dt = Math.min(48, Math.max(4, ts - prev)) / 16.667;
              prev = ts;
              pvRightOff += pvPanVel * dt;
              const minOff = -Math.round(pvViewCount * 0.5);
              const maxOff = Math.max(Math.round(pvViewCount * 0.3), allBars.length - Math.max(10, Math.round(pvViewCount * 0.35)));
              if (pvRightOff <= minOff) { pvRightOff = minOff; pvPanVel = 0; }
              else if (pvRightOff >= maxOff) { pvRightOff = maxOff; pvPanVel = 0; }
              else { pvPanVel *= Math.pow(0.91, dt); }
              drawCandlePreview(pvCv, allBars, btResult ? btResult.trades : [], ast);
              if (Math.abs(pvPanVel) >= 0.03) pvInertiaRaf = requestAnimationFrame(tick);
              else { pvInertiaRaf = null; pvPanVel = 0; }
            };
            pvInertiaRaf = requestAnimationFrame(tick);
          }
        }
      };
      pvCv.onmouseleave = () => { dragStartIdx = null; isPanning = false; };
      // Smooth touch swipe horizontal pan support
      pvCv.ontouchstart = (e) => {
        if (e.touches.length !== 1 || pvMode !== 'pan') return;
        stopPvInertia();
        isPanning = true;
        panStartX = e.touches[0].clientX;
        lastX = panStartX;
        lastT = performance.now();
        panStartOff = pvRightOff;
      };
      pvCv.ontouchmove = (e) => {
        if (!isPanning || e.touches.length !== 1 || !pvCv._meta) return;
        e.preventDefault();
        const tx = e.touches[0].clientX;
        const m = pvCv._meta;
        const cpp = m.totalSlots / Math.max(1, m.iw);
        pvRightOff = panStartOff + (tx - panStartX) * cpp;
        drawCandlePreview(pvCv, allBars, btResult ? btResult.trades : [], ast);
      };
      pvCv.ontouchend = () => { isPanning = false; };
    }

    // Explicit Strategy Builder navigation buttons (Zoom In / Zoom Out / Pan Left / Pan Right / Reset to Live)
    const pvZin = container.querySelector('#sb-pv-zin');
    const pvZout = container.querySelector('#sb-pv-zout');
    const pvLeft = container.querySelector('#sb-pv-left');
    const pvRight = container.querySelector('#sb-pv-right');
    const pvLive = container.querySelector('#sb-pv-live');
    if (pvZin) pvZin.onclick = () => { pvViewCount = Math.max(18, pvViewCount * 0.78); drawCandlePreview(pvCv, allBars, btResult ? btResult.trades : [], ast); };
    if (pvZout) pvZout.onclick = () => { pvViewCount = Math.min(Math.max(120, allBars.length), pvViewCount * 1.28); drawCandlePreview(pvCv, allBars, btResult ? btResult.trades : [], ast); };
    if (pvLeft) pvLeft.onclick = () => { pvRightOff += Math.max(8, Math.round(pvViewCount * 0.2)); drawCandlePreview(pvCv, allBars, btResult ? btResult.trades : [], ast); };
    if (pvRight) pvRight.onclick = () => { pvRightOff -= Math.max(8, Math.round(pvViewCount * 0.2)); drawCandlePreview(pvCv, allBars, btResult ? btResult.trades : [], ast); };
    if (pvLive) pvLive.onclick = () => { pvRightOff = -Math.round(pvViewCount * 0.12); pvViewCount = Math.min(120, Math.max(48, allBars.length)); drawCandlePreview(pvCv, allBars, btResult ? btResult.trades : [], ast); };

    // Synced Equity & Drawdown crosshair
    const eqCv = container.querySelector('#sb-eq-canvas');
    const ddCv = container.querySelector('#sb-dd-canvas');
    const pnlCv = container.querySelector('#sb-pnl-canvas');
    if (drawerOpen && btResult) {
      drawSyncedCurves(eqCv, ddCv, pnlCv, btResult);
      const bindSync = (cv) => {
        if (!cv) return;
        cv.onmousemove = (e) => {
          if (!cv._xMeta) return;
          const r = cv.getBoundingClientRect();
          const rel = (e.clientX - r.left - cv._xMeta.pad.l) / cv._xMeta.iw;
          syncHoverIdx = Math.max(0, Math.min(cv._xMeta.len - 1, Math.round(rel * (cv._xMeta.len - 1))));
          drawSyncedCurves(eqCv, ddCv, pnlCv, btResult);
        };
        cv.onmouseleave = () => { syncHoverIdx = -1; drawSyncedCurves(eqCv, ddCv, pnlCv, btResult); };
      };
      bindSync(eqCv); bindSync(ddCv);
    }

    // Controls
    const setAssetAndRun = (nextSym) => {
      asset = nextSym; ast.asset = nextSym; rangeStart = null; rangeEnd = null; focusedTradeId = null; pvRightOff = 0;
      graph = TV.strategy.astToGraph(ast);
      if (TV.live) {
        if (TV.live.isLiveSymbol(asset)) TV.live.loadCandles(asset, timeframe);
        if (TV.live.setActiveStream) TV.live.setActiveStream(asset, timeframe);
      }
      render(container);
      scheduleAutoRun(container);
    };
    const setTfAndRun = (nextTf) => {
      timeframe = nextTf; ast.timeframe = nextTf; rangeStart = null; rangeEnd = null; pvRightOff = 0;
      graph = TV.strategy.astToGraph(ast);
      if (TV.live) {
        if (TV.live.isLiveSymbol(asset)) TV.live.loadCandles(asset, timeframe);
        if (TV.live.setActiveStream) TV.live.setActiveStream(asset, timeframe);
      }
      render(container);
      scheduleAutoRun(container);
    };
    container.querySelectorAll('[data-sb-qa]').forEach((b) => { b.onclick = () => setAssetAndRun(b.dataset.sbQa); });
    container.querySelector('#sb-asset').onchange = (e) => setAssetAndRun(e.target.value);
    container.querySelectorAll('[data-sb-tfbtn]').forEach((b) => { b.onclick = () => setTfAndRun(b.dataset.sbTfbtn); });
    container.querySelectorAll('[data-pv-mode]').forEach((b) => { b.onclick = () => { pvMode = b.dataset.pvMode; render(container); }; });
    const starBtn = container.querySelector('#sb-star-btn');
    if (starBtn) starBtn.onclick = () => { TV.store.toggleWatchlist(asset); render(container); };
    // Accessible scrollable Indicators dropdown + live configurable params
    const indWrap = container.querySelector('#sb-ind-wrap');
    const indBtn = container.querySelector('#sb-ind-btn');
    const indMenu = container.querySelector('#sb-ind-menu');
    const indSrch = container.querySelector('#sb-ind-search');
    const redrawPreview = () => {
      const liveCv = container.querySelector('#sb-preview-cv');
      if (liveCv) drawCandlePreview(liveCv, TV.data.getCandles(asset, timeframe) || [], btResult ? btResult.trades : [], ast);
    };
    const refreshIndChips = () => {
      const holder = container.querySelector('#sb-active-inds');
      if (holder) {
        holder.innerHTML = SB_INDICATORS.filter((d) => previewOv[d.key]).map((d) => `
          <span class="sb-ind-chip" style="border-color:${d.color}55"><span class="ci-dot" style="background:${d.color}"></span>${d.label}${d.params.length ? ' (' + d.params.map((pm) => indParams[d.key][pm.k]).join(',') + ')' : ''}<button type="button" data-sb-ind-rm="${d.key}" aria-label="Remove ${d.label}">×</button></span>
        `).join('');
        holder.querySelectorAll('[data-sb-ind-rm]').forEach((b) => {
          b.onclick = () => { previewOv[b.dataset.sbIndRm] = false; render(container); };
        });
      }
      if (indBtn) indBtn.innerHTML = `<strong style="font-style:italic;font-family:Georgia,serif">fx</strong> Indicators (${SB_INDICATORS.filter((d) => previewOv[d.key]).length}) ▾`;
    };
    if (indBtn && indMenu) {
      indBtn.onclick = (e) => {
        e.stopPropagation();
        indMenuOpen = !indMenuOpen;
        indMenu.style.display = indMenuOpen ? 'block' : 'none';
        indBtn.setAttribute('aria-expanded', String(indMenuOpen));
        indBtn.classList.toggle('btn-primary', indMenuOpen);
        if (indMenuOpen && indSrch) setTimeout(() => indSrch.focus(), 10);
      };
      indMenu.addEventListener('click', (e) => e.stopPropagation());
      indMenu.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
          indMenuOpen = false;
          indMenu.style.display = 'none';
          indBtn.setAttribute('aria-expanded', 'false');
          indBtn.classList.remove('btn-primary');
          indBtn.focus();
        }
      });
    }
    if (docIndClose) document.removeEventListener('click', docIndClose);
    docIndClose = (e) => {
      if (indMenuOpen && indWrap && !indWrap.contains(e.target)) {
        indMenuOpen = false;
        if (indMenu) indMenu.style.display = 'none';
        if (indBtn) { indBtn.setAttribute('aria-expanded', 'false'); indBtn.classList.remove('btn-primary'); }
      }
    };
    document.addEventListener('click', docIndClose);
    if (indSrch) {
      indSrch.oninput = (e) => { indSearch = e.target.value; render(container); const nextS = container.querySelector('#sb-ind-search'); if (nextS) { nextS.focus(); nextS.setSelectionRange(indSearch.length, indSearch.length); } };
    }
    const indClr = container.querySelector('#sb-ind-clear');
    if (indClr) indClr.onclick = () => { SB_INDICATORS.forEach((d) => { previewOv[d.key] = false; }); indMenuOpen = true; render(container); };
    container.querySelectorAll('[data-sb-ind]').forEach((cb) => {
      cb.onchange = () => { previewOv[cb.dataset.sbInd] = cb.checked; indMenuOpen = true; render(container); };
    });
    container.querySelectorAll('[data-ind-pk]').forEach((inp) => {
      inp.oninput = () => {
        const key = inp.dataset.indPk, pk = inp.dataset.indPn;
        const val = Number(inp.value);
        if (isFinite(val) && val >= Number(inp.min || 0)) {
          indParams[key][pk] = val;
          refreshIndChips();
          redrawPreview();
        }
      };
    });
    container.querySelectorAll('[data-sb-ind-rm]').forEach((b) => {
      b.onclick = () => { previewOv[b.dataset.sbIndRm] = false; render(container); };
    });
    const rr = container.querySelector('#sb-reset-range');
    if (rr) rr.onclick = () => { rangeStart = null; rangeEnd = null; render(container); scheduleAutoRun(container); };
    container.querySelector('#sb-autorun').onchange = (e) => { autoRun = e.target.checked; };
    container.querySelector('#sb-prompt').oninput = (e) => { promptText = e.target.value; };
    ['#sb-cap', '#sb-fee', '#sb-slip'].forEach((id) => {
      container.querySelector(id).onchange = () => {
        btCfg.initialCapital = Number(container.querySelector('#sb-cap').value) || 10000;
        btCfg.feesPct = Number(container.querySelector('#sb-fee').value) || 0;
        btCfg.slippagePct = Number(container.querySelector('#sb-slip').value) || 0;
        scheduleAutoRun(container);
      };
    });
    container.querySelectorAll('[data-sb-ex]').forEach((b) => {
      b.onclick = () => {
        const ex = TV.strategy.EXAMPLES[Number(b.dataset.sbEx)];
        pushUndo(); asset = ex.asset; timeframe = ex.timeframe; promptText = ex.prompt;
        const r = TV.strategy.parseLocal(promptText, asset, timeframe);
        ast = r.strategy; warnings = r.warnings || []; graph = TV.strategy.astToGraph(ast);
        render(container); scheduleAutoRun(container);
      };
    });
    container.querySelector('#sb-parse').onclick = async () => {
      parsing = true; render(container); pushUndo();
      const res = await TV.strategy.parsePrompt(promptText, asset, timeframe);
      parsing = false;
      if (res.strategy) { ast = res.strategy; warnings = res.warnings || []; parseSource = res.source; graph = TV.strategy.astToGraph(ast); TV.store.toast('Rules parsed!', 'bull'); scheduleAutoRun(container); }
      else warnings = res.warnings || ['Could not parse rule'];
      render(container);
    };
    const runBtn = container.querySelector('#sb-run-bt');
    if (runBtn) runBtn.onclick = () => executeBacktest(container, true);
    const cnlBtn = container.querySelector('#sb-cancel-bt');
    if (cnlBtn) cnlBtn.onclick = () => { cancelWorker(); TV.store.toast('Backtest cancelled', 'info'); render(container); };
    container.querySelector('#sb-auto-layout').onclick = () => { pushUndo(); graph = TV.strategy.astToGraph(ast); render(container); };
    container.querySelector('#sb-undo').onclick = () => { if (!undoStack.length) return; redoStack.push(JSON.stringify({ ast, graph, promptText })); const p = JSON.parse(undoStack.pop()); ast = p.ast; graph = p.graph; promptText = p.promptText; render(container); };
    container.querySelector('#sb-redo').onclick = () => { if (!redoStack.length) return; undoStack.push(JSON.stringify({ ast, graph, promptText })); const p = JSON.parse(redoStack.pop()); ast = p.ast; graph = p.graph; promptText = p.promptText; render(container); };
    container.querySelector('#sb-zm-in').onclick = () => { graphZoom = Math.min(1.5, graphZoom + 0.1); render(container); };
    container.querySelector('#sb-zm-out').onclick = () => { graphZoom = Math.max(0.6, graphZoom - 0.1); render(container); };
    container.querySelector('#sb-add-cond').onclick = () => { pushUndo(); ast.entry.conditions.push({ indicator: 'RSI', period: 14, operator: '<', compareTo: 'value', value: 45 }); graph = TV.strategy.astToGraph(ast); promptText = TV.strategy.astToSummary(ast); render(container); scheduleAutoRun(container); };
    container.querySelector('#sb-save').onclick = async () => { const r = await TV.strategy.saveStrategy({ name: ast.name, prompt: promptText, asset, timeframe, strategy: ast, graph }); TV.store.toast(r.remote ? 'Saved to Supabase!' : 'Saved locally', 'bull'); render(container); };
    container.querySelector('#sb-send-charts').onclick = () => {
      TV.store.state.selectedSymbol = asset; TV.store.state.timeframe = timeframe;
      const markers = persistStrategyMarkers(asset, timeframe, btResult ? btResult.trades : [], ast);
      TV.store.toast(`Synced ${markers.length} trade markers & levels to ${asset} (${timeframe})`, 'bull');
      TV.app.navigate('charts');
    };
    const sendChat = container.querySelector('#sb-send-chat');
    if (sendChat && btResult) sendChat.onclick = () => {
      const m = btResult.metrics;
      const q = `Refine my ${asset} (${timeframe}) strategy: "${TV.strategy.astToSummary(ast)}" — Backtest gave Return ${m.totalReturnPct.toFixed(2)}% (vs B&H ${m.buyHoldReturnPct.toFixed(2)}%), Win Rate ${m.winRatePct.toFixed(1)}%, Max DD -${m.maxDrawdownPct.toFixed(2)}%, Sharpe ${m.sharpeRatio.toFixed(2)}, PF ${m.profitFactor.toFixed(2)}.`;
      TV.store.state.aiMessages.push({ role: 'user', text: q });
      TV.store.state.aiMessages.push({ role: 'ai', ...TV.ai.generateReply(q, asset, timeframe) });
      TV.app.navigate('assistant');
    };
    const expBtn = container.querySelector('#sb-export-csv');
    if (expBtn && btResult) expBtn.onclick = () => exportTradesCsv(btResult.trades);
    container.querySelector('#sb-drawer-toggle').onclick = () => { drawerOpen = !drawerOpen; render(container); };
    container.querySelectorAll('[data-sb-tf]').forEach((b) => { b.onclick = () => { tradeFilter = b.dataset.sbTf; render(container); }; });
    container.querySelectorAll('[data-foc-trade]').forEach((tr) => { tr.onclick = () => { focusedTradeId = tr.dataset.focTrade; render(container); container.querySelector('#sb-preview-cv')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }; });
    container.querySelectorAll('[data-sb-load]').forEach((b) => { b.onclick = () => { const s = saved[Number(b.dataset.sbLoad)]; if (!s) return; asset = s.asset; timeframe = s.timeframe; promptText = s.prompt || ''; ast = s.strategy; graph = s.graph || TV.strategy.astToGraph(ast); render(container); scheduleAutoRun(container); }; });

    // Drag & select nodes
    container.querySelectorAll('[data-sb-node]').forEach((el) => {
      el.onmousedown = (e) => {
        if (e.button !== 0) return;
        const node = graph.nodes.find((n) => n.id === el.dataset.sbNode); if (!node) return;
        const sx = e.clientX, sy = e.clientY, ox = node.x, oy = node.y; let moved = false;
        const om = (ev) => { const dx = (ev.clientX - sx) / graphZoom, dy = (ev.clientY - sy) / graphZoom; if (Math.abs(dx) > 3 || Math.abs(dy) > 3) moved = true; node.x = Math.max(8, ox + dx); node.y = Math.max(8, oy + dy); el.style.left = node.x + 'px'; el.style.top = node.y + 'px'; };
        const ou = () => { window.removeEventListener('mousemove', om); window.removeEventListener('mouseup', ou); if (!moved) selectedNodeId = node.id; render(container); };
        window.addEventListener('mousemove', om); window.addEventListener('mouseup', ou);
      };
    });
    if (selNode) wireInspector(container, selNode);
  }

  function renderInspectorFields(node, strat) {
    if (node.type === 'indicator') {
      const c = strat.entry.conditions[node.data.condIndex]; if (!c) return '';
      return `<div class="field"><label>Indicator</label><select id="in-ind" class="select">${['RSI', 'EMA', 'SMA', 'MACD', 'VOLUME', 'PRICE'].map((k) => `<option ${c.indicator === k ? 'selected' : ''}>${k}</option>`).join('')}</select></div>
        <div class="field"><label>Period</label><input id="in-per" class="input mono" type="number" value="${c.period}" /></div>
        <div class="field"><label>Operator</label><select id="in-op" class="select">${['<', '<=', '>', '>=', 'crosses_above', 'crosses_below'].map((o) => `<option ${c.operator === o ? 'selected' : ''}>${o}</option>`).join('')}</select></div>
        <div class="field"><label>Value</label><input id="in-val" class="input mono" type="number" step="any" value="${c.value}" /></div>
        <div class="row" style="gap:5px"><button type="button" class="btn btn-sm btn-primary" id="in-apply" style="flex:1">Apply</button><button type="button" class="btn btn-sm text-bear" id="in-del">Del</button></div>`;
    }
    if (node.type === 'logic') return `<div class="field"><label>Gate</label><select id="in-logic" class="select"><option ${strat.entry.logic === 'AND' ? 'selected' : ''}>AND</option><option ${strat.entry.logic === 'OR' ? 'selected' : ''}>OR</option></select></div><button type="button" class="btn btn-sm btn-primary" id="in-apply">Apply</button>`;
    if (node.type === 'entry') return `<div class="field"><label>Side</label><select id="in-side" class="select"><option value="long" ${strat.side === 'long' ? 'selected' : ''}>Long</option><option value="short" ${strat.side === 'short' ? 'selected' : ''}>Short</option></select></div><div class="field"><label>Alloc %</label><input id="in-alloc" class="input mono" type="number" value="${strat.positionSizing.allocationPct}" /></div><button type="button" class="btn btn-sm btn-primary" id="in-apply">Apply</button>`;
    if (node.type === 'exit') return `<div class="field"><label>SL %</label><input id="in-sl" class="input mono" type="number" step="0.1" value="${strat.exit.stopLossPct}" /></div><div class="field"><label>TP1 %</label><input id="in-tp1" class="input mono" type="number" step="0.1" value="${strat.exit.takeProfits[0]?.pct || 4}" /></div><div class="field"><label>TP3 %</label><input id="in-tp3" class="input mono" type="number" step="0.1" value="${strat.exit.takeProfits[2]?.pct || 9}" /></div><div class="field"><label>Trail %</label><input id="in-tr" class="input mono" type="number" step="0.1" value="${strat.exit.trailingStopPct || ''}" /></div><button type="button" class="btn btn-sm btn-primary" id="in-apply">Apply</button>`;
    return `<div class="text-muted" style="font-size:11px">${TV.store.escapeHtml(strat.asset)} · ${TV.store.escapeHtml(strat.timeframe)}</div>`;
  }

  function wireInspector(container, node) {
    const cl = container.querySelector('#sb-insp-close'); if (cl) cl.onclick = () => { selectedNodeId = null; render(container); };
    const dl = container.querySelector('#in-del'); if (dl) dl.onclick = () => { pushUndo(); ast.entry.conditions.splice(node.data.condIndex, 1); graph = TV.strategy.astToGraph(ast); promptText = TV.strategy.astToSummary(ast); selectedNodeId = null; render(container); scheduleAutoRun(container); };
    const ap = container.querySelector('#in-apply'); if (!ap) return;
    ap.onclick = () => {
      pushUndo();
      if (node.type === 'indicator') { const c = ast.entry.conditions[node.data.condIndex]; if (c) { c.indicator = container.querySelector('#in-ind').value; c.period = Number(container.querySelector('#in-per').value) || 14; c.operator = container.querySelector('#in-op').value; c.value = Number(container.querySelector('#in-val').value) || 0; } }
      else if (node.type === 'logic') ast.entry.logic = container.querySelector('#in-logic').value;
      else if (node.type === 'entry') { ast.side = container.querySelector('#in-side').value; ast.positionSizing.allocationPct = Math.max(1, Math.min(100, Number(container.querySelector('#in-alloc').value) || 25)); }
      else if (node.type === 'exit') {
        ast.exit.stopLossPct = Math.max(0.2, Number(container.querySelector('#in-sl').value) || 3);
        const tp1 = Math.max(0.2, Number(container.querySelector('#in-tp1').value) || 4);
        const tp3 = Math.max(tp1, Number(container.querySelector('#in-tp3').value) || 9);
        ast.exit.takeProfits = [{ pct: tp1, allocPct: 33 }, { pct: Number(((tp1 + tp3) / 2).toFixed(1)), allocPct: 33 }, { pct: tp3, allocPct: 34 }];
        const trv = container.querySelector('#in-tr').value;
        ast.exit.trailingStopPct = trv ? Math.max(0.2, Number(trv)) : null;
      }
      graph = TV.strategy.astToGraph(ast); promptText = TV.strategy.astToSummary(ast);
      render(container); scheduleAutoRun(container);
    };
  }

  TV.views = TV.views || {};
  TV.views.strategy = { render, destroy() { if (docIndClose) { document.removeEventListener('click', docIndClose); docIndClose = null; } indMenuOpen = false; if (liveRaf !== null) { cancelAnimationFrame(liveRaf); liveRaf = null; } activeContainer = null; cancelWorker(); } };
})(window.TV = window.TV || {});
