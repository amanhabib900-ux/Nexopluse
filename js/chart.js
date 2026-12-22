/* NexoPulse – Interactive HTML5 Canvas Financial Chart Engine + Sparklines */
(function (TV) {
  function themeColors() {
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    return isLight ? {
      bg: '#ffffff',
      axisBg: '#f8fafc',
      grid: 'rgba(15, 23, 42, 0.06)',
      axisText: '#334155',
      border: 'rgba(15, 23, 42, 0.14)',
      cross: 'rgba(15, 23, 42, 0.35)',
      crossBg: '#1e293b',
      crossText: '#ffffff',
      bull: '#059669',
      bear: '#dc2626',
      bullSoft: 'rgba(5, 150, 105, 0.28)',
      bearSoft: 'rgba(220, 38, 38, 0.28)',
      line: '#2563eb',
      lineFill: 'rgba(37, 99, 235, 0.12)',
      sma20: '#f59e0b',
      sma50: '#8b5cf6',
      ema20: '#06b6d4',
      ema50: '#ec4899',
      bb: '#6366f1',
      bbFill: 'rgba(99, 102, 241, 0.08)',
      fib: '#d97706',
      sup: '#059669',
      res: '#dc2626',
      trend: '#2563eb',
      volSma: '#64748b',
      rsiLine: '#7c3aed',
      macdLine: '#2563eb',
      macdSig: '#f59e0b',
      drawLine: '#0891b2'
    } : {
      bg: '#0b0f19',
      axisBg: '#0e1424',
      grid: 'rgba(148, 163, 184, 0.07)',
      axisText: '#94a3b8',
      border: 'rgba(148, 163, 184, 0.20)',
      cross: 'rgba(148, 163, 184, 0.45)',
      crossBg: '#334155',
      crossText: '#f8fafc',
      bull: '#10b981',
      bear: '#ef4444',
      bullSoft: 'rgba(16, 185, 129, 0.30)',
      bearSoft: 'rgba(239, 68, 68, 0.30)',
      line: '#3b82f6',
      lineFill: 'rgba(59, 130, 246, 0.16)',
      sma20: '#f59e0b',
      sma50: '#a78bfa',
      ema20: '#22d3ee',
      ema50: '#f472b6',
      bb: '#818cf8',
      bbFill: 'rgba(129, 140, 248, 0.09)',
      fib: '#fbbf24',
      sup: '#10b981',
      res: '#ef4444',
      trend: '#38bdf8',
      volSma: '#94a3b8',
      rsiLine: '#a78bfa',
      macdLine: '#38bdf8',
      macdSig: '#fb923c',
      drawLine: '#22d3ee'
    };
  }

  function fmtTime(ts, tf) {
    const d = new Date(ts);
    if (tf === '1M') {
      return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    }
    if (tf === '1D' || tf === '1W') {
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }
    if (tf === '1m' || tf === '5m' || tf === '10m') {
      return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
    }
    return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
  }

  const IND_STORE_KEY = 'np_chart_indicators_v1';
  const INDICATOR_DEFS = [
    { key: 'ema20', label: 'EMA (20)', color: '#06b6d4', group: 'Trend / Overlays' },
    { key: 'ema50', label: 'EMA (50)', color: '#a78bfa', group: 'Trend / Overlays' },
    { key: 'ema200', label: 'EMA (200)', color: '#f97316', group: 'Trend / Overlays' },
    { key: 'sma20', label: 'SMA (20)', color: '#f59e0b', group: 'Trend / Overlays' },
    { key: 'sma50', label: 'SMA (50)', color: '#ec4899', group: 'Trend / Overlays' },
    { key: 'sma200', label: 'SMA (200)', color: '#e11d48', group: 'Trend / Overlays' },
    { key: 'vwap', label: 'VWAP', color: '#14b8a6', group: 'Trend / Overlays' },
    { key: 'bb', label: 'Bollinger Bands (20,2)', color: '#60a5fa', group: 'Trend / Overlays' },
    { key: 'keltner', label: 'Keltner Channels (20,1.5)', color: '#38bdf8', group: 'Trend / Overlays' },
    { key: 'donchian', label: 'Donchian Channels (20)', color: '#84cc16', group: 'Trend / Overlays' },
    { key: 'supertrend', label: 'Supertrend (10,3)', color: '#22c55e', group: 'Trend / Overlays' },
    { key: 'ichimoku', label: 'Ichimoku Cloud (9,26,52)', color: '#0ea5e9', group: 'Trend / Overlays' },
    { key: 'psar', label: 'Parabolic SAR', color: '#f43f5e', group: 'Trend / Overlays' },
    { key: 'sr', label: 'Support / Resistance', color: '#10b981', group: 'Levels' },
    { key: 'fib', label: 'Fibonacci Retrace', color: '#eab308', group: 'Levels' },
    { key: 'volume', label: 'Volume Bars', color: '#64748b', group: 'Sub-Panels' },
    { key: 'rsi', label: 'RSI (14)', color: '#c084fc', group: 'Sub-Panels' },
    { key: 'macd', label: 'MACD (12,26,9)', color: '#38bdf8', group: 'Sub-Panels' },
    { key: 'stoch', label: 'Stochastic (14,3)', color: '#fb7185', group: 'Sub-Panels' },
    { key: 'atr', label: 'ATR (14)', color: '#fbbf24', group: 'Sub-Panels' },
    { key: 'adx', label: 'ADX (14)', color: '#2dd4bf', group: 'Sub-Panels' },
    { key: 'cci', label: 'CCI (20)', color: '#a3e635', group: 'Sub-Panels' },
    { key: 'obv', label: 'OBV (On-Balance Vol)', color: '#818cf8', group: 'Sub-Panels' },
    { key: 'willr', label: 'Williams %R (14)', color: '#f472b6', group: 'Sub-Panels' }
  ];
  const SUBPANEL_KEYS = ['rsi', 'macd', 'stoch', 'atr', 'adx', 'cci', 'obv', 'willr'];

  function loadSavedOverlays() {
    try {
      const raw = localStorage.getItem(IND_STORE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return {};
  }

  function saveOverlays(ov) {
    try { localStorage.setItem(IND_STORE_KEY, JSON.stringify(ov)); } catch (_) {}
  }

  function createChart(canvas, opts) {
    const savedOv = opts.showIndicatorControls === false ? {} : loadSavedOverlays();
    const state = {
      symbol: opts.symbol || 'BTC/USDT',
      timeframe: opts.timeframe || '1H',
      chartType: opts.chartType || 'candlestick',
      height: opts.height || 380,
      overlays: {
        volume: true,
        sma20: false,
        sma50: false,
        sma200: false,
        ema20: false,
        ema50: false,
        ema200: false,
        vwap: false,
        bb: false,
        keltner: false,
        donchian: false,
        supertrend: false,
        ichimoku: false,
        psar: false,
        fib: false,
        sr: false,
        trendline: false,
        rsi: false,
        macd: false,
        stoch: false,
        atr: false,
        adx: false,
        cci: false,
        obv: false,
        willr: false,
        ...(opts.overlays || {}),
        ...savedOv
      },
      levels: opts.levels || null, // { entry, stopLoss, tp1, tp2, tp3 }
      markers: Array.isArray(opts.markers) ? opts.markers : [], // [{ time, price, side: 'buy'|'sell', exitTime, exitPrice, pnl }]
      onLevelChange: typeof opts.onLevelChange === 'function' ? opts.onLevelChange : null,
      onClosePosition: typeof opts.onClosePosition === 'function' ? opts.onClosePosition : null,
      draggingLevel: null,
      visibleCount: opts.visibleCount || 90,
      rightOffset: -((opts.visibleCount || 90) * 0.5), // Latest candle starts centered at ~50% width
      autoScale: true,
      manualScaleMin: null,
      manualScaleMax: null,
      isScalingPrice: false,
      scaleMode: null,
      scaleStartY: 0,
      scaleStartMin: 0,
      scaleStartMax: 0,
      hoverX: null,
      hoverY: null,
      isDragging: false,
      dragStartX: 0,
      dragStartY: 0,
      dragStartOffset: 0,
      dragStartScaleMin: 0,
      dragStartScaleMax: 0,
      drawMode: false,
      pendingPoint: null,
      selectedDrawIdx: -1,
      draggingDraw: null,
      onHudUpdate: opts.onHudUpdate || null,
      onDrawComplete: opts.onDrawComplete || null
    };

    // 60fps rAF render coalescing & inertia pan physics
    let rafId = null;
    let inertiaRafId = null;
    let jumpRafId = null;
    let panVel = 0; // candles per 16ms frame
    let lastPanX = 0;
    let lastPanTs = 0;
    let pinchDist = null;
    let pinchAnchorX = null;
    let lastTotalBars = null;
    let lastFirstBarTs = null;
    let lastLastBarTs = null;
    let followLive = true;
    let taCacheKey = '';
    let taCacheVal = null;
    let jumpBtnEl = null;

    const TF_SECONDS = { '1m': 60, '5m': 300, '10m': 600, '15m': 900, '1H': 3600, '4H': 14400, '1D': 86400, '1W': 604800, '1M': 2592000 };

    function offsetBounds(total, count) {
      const minOff = -Math.round(count * 0.85); // Generous future whitespace overscroll
      if (total <= 0) return { minOff, maxOff: minOff };
      // Clamp strictly so viewStart >= 0 (earliest loaded candle flush at left edge, zero blank left void!)
      const maxOff = Math.max(minOff, total - count - 0.5);
      return { minOff, maxOff };
    }

    function maybeBackfill(viewStart, total) {
      if (total <= 0 || !TV.live || !TV.live.loadOlderCandles || !TV.live.isLiveSymbol(state.symbol)) return;
      if (viewStart > 40) return;
      if (TV.live.isHistoryExhausted && TV.live.isHistoryExhausted(state.symbol, state.timeframe)) return;
      if (TV.live.isBackfilling && TV.live.isBackfilling(state.symbol, state.timeframe)) return;
      TV.live.loadOlderCandles(state.symbol, state.timeframe).then((res) => {
        if (res && res.loaded > 0) scheduleDraw();
      });
      scheduleDraw();
    }

    function centeredOffset(count) {
      return -Math.round(count * 0.5);
    }

    function formatCountdown(tf) {
      const sec = TF_SECONDS[tf || '1H'] || 3600;
      const nowS = Math.floor(Date.now() / 1000);
      const rem = Math.max(0, sec - (nowS % sec));
      const h = Math.floor(rem / 3600);
      const m = Math.floor((rem % 3600) / 60);
      const s = rem % 60;
      const pad2 = (n) => (n < 10 ? '0' : '') + n;
      return h > 0 ? `${h}:${pad2(m)}:${pad2(s)}` : `${pad2(m)}:${pad2(s)}`;
    }

    function stopInertia() {
      if (inertiaRafId !== null) {
        cancelAnimationFrame(inertiaRafId);
        inertiaRafId = null;
      }
      if (jumpRafId !== null) {
        cancelAnimationFrame(jumpRafId);
        jumpRafId = null;
      }
      panVel = 0;
    }

    function jumpToLatest() {
      stopInertia();
      followLive = true;
      const target = centeredOffset(state.visibleCount);
      const startOff = state.rightOffset;
      const delta = target - startOff;
      if (Math.abs(delta) < 0.25) {
        state.rightOffset = target;
        draw();
        return;
      }
      const startTs = performance.now();
      const dur = 260;
      const step = (ts) => {
        const t = Math.min(1, (ts - startTs) / dur);
        const eased = 1 - Math.pow(1 - t, 3);
        state.rightOffset = startOff + delta * eased;
        draw();
        if (t < 1) jumpRafId = requestAnimationFrame(step);
        else jumpRafId = null;
      };
      jumpRafId = requestAnimationFrame(step);
    }

    function scheduleDraw() {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        draw();
      });
    }

    function startInertia() {
      stopInertiaIfDone();
      if (Math.abs(panVel) < 0.04) { panVel = 0; return; }
      let prevTs = performance.now();
      const step = (ts) => {
        const dt = Math.min(48, Math.max(4, ts - prevTs)) / 16.667;
        prevTs = ts;
        const candles = TV.data.getCandles(state.symbol, state.timeframe);
        const { minOff, maxOff } = offsetBounds(candles.length, Math.max(24, Math.min(candles.length || 90, state.visibleCount)));
        state.rightOffset += panVel * dt;
        if (state.rightOffset <= minOff) { state.rightOffset = minOff; panVel = 0; }
        else if (state.rightOffset >= maxOff) { state.rightOffset = maxOff; panVel = 0; }
        else { panVel *= Math.pow(0.92, dt); }
        draw();
        if (Math.abs(panVel) >= 0.03) {
          inertiaRafId = requestAnimationFrame(step);
        } else {
          inertiaRafId = null;
          panVel = 0;
        }
      };
      inertiaRafId = requestAnimationFrame(step);
    }

    function stopInertiaIfDone() {
      if (inertiaRafId !== null) { cancelAnimationFrame(inertiaRafId); inertiaRafId = null; }
    }

    function getTrendKey() {
      return state.symbol + '__' + state.timeframe;
    }

    function getCustomLines() {
      return TV.store.state.customTrendlines[getTrendKey()] || [];
    }

    // Snap a numeric price strictly to multiples of minTick (e.g. 0.005 for XAG/USD)
    function snapToTick(price, minTick, decimals) {
      if (!isFinite(price)) return price;
      if (minTick && minTick > 0) {
        const snapped = Math.round(price / minTick) * minTick;
        return Number(snapped.toFixed(decimals !== undefined ? decimals : 3));
      }
      return decimals !== undefined ? Number(price.toFixed(decimals)) : price;
    }

    // Step-based nice tick scaling (1 / 2 / 5 × 10^n) with asset-aware decimal precision & minTick alignment
    function computeNiceTicks(pMin, pMax, targetCount, assetDecimals, minTick) {
      const span = Math.max(1e-9, pMax - pMin);
      const count = Math.max(3, targetCount || 6);
      const rawStep = span / count;
      const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
      const norm = rawStep / mag;
      const factor = norm <= 1.25 ? 1 : norm <= 2.5 ? 2 : norm <= 6 ? 5 : 10;
      let step = factor * mag;
      if (minTick && minTick > 0) {
        // Guarantee step is a clean multiple of minTick (e.g. 0.005, 0.010, 0.025, 0.050...)
        step = Math.max(minTick, Math.ceil(step / minTick - 1e-9) * minTick);
      }
      const stepDec = step < 1 ? Math.min(8, Math.ceil(-Math.log10(step) + 1e-9)) : 0;
      const decimals = assetDecimals !== undefined ? assetDecimals : Math.max(2, stepDec);
      const first = Math.ceil(pMin / step) * step;
      const ticks = [];
      for (let v = first; v <= pMax + step * 1e-6; v += step) {
        const val = Math.abs(v) < step * 1e-9 ? 0 : (minTick && minTick > 0 ? snapToTick(v, minTick, decimals) : v);
        ticks.push(val);
        if (ticks.length > 16) break;
      }
      return { ticks, step, decimals };
    }

    function drawAxisBadge(ctx, axisX, padR, y, text, bgColor, textColor, topBound, botBound) {
      const bh = 18;
      const cy = Math.max(topBound + bh / 2, Math.min(botBound - bh / 2, y));
      const bx = axisX + 3;
      const bw = Math.max(44, padR - 6);
      const r = 3;
      ctx.save();
      ctx.fillStyle = bgColor;
      ctx.beginPath();
      ctx.moveTo(bx - 3, cy);
      ctx.lineTo(bx + r, cy - 3);
      ctx.lineTo(bx + r, cy - bh / 2 + r);
      ctx.quadraticCurveTo(bx + r, cy - bh / 2, bx + r + r, cy - bh / 2);
      ctx.lineTo(bx + bw - r, cy - bh / 2);
      ctx.quadraticCurveTo(bx + bw, cy - bh / 2, bx + bw, cy - bh / 2 + r);
      ctx.lineTo(bx + bw, cy + bh / 2 - r);
      ctx.quadraticCurveTo(bx + bw, cy + bh / 2, bx + bw - r, cy + bh / 2);
      ctx.lineTo(bx + r + r, cy + bh / 2);
      ctx.quadraticCurveTo(bx + r, cy + bh / 2, bx + r, cy + bh / 2 - r);
      ctx.lineTo(bx + r, cy + 3);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = textColor || '#ffffff';
      ctx.textAlign = 'left';
      ctx.font = 'bold 10px ' + getComputedStyle(document.documentElement).getPropertyValue('--font-mono');
      ctx.fillText(text, bx + 6, cy + 3.5, bw - 9);
      ctx.restore();
      return cy;
    }

    function layoutMetrics(w, h) {
      const padL = opts.showDrawToolbar !== false ? 46 : 10;
      const padR = 96;
      const padT = 16;
      const padB = 26;
      const innerW = Math.max(100, w - padL - padR);
      const availH = Math.max(140, h - padT - padB);
      const activeSubs = SUBPANEL_KEYS.filter((k) => Boolean(state.overlays[k]));
      const oscCount = activeSubs.length;
      const oscH = oscCount === 0 ? 0 : Math.max(70, Math.min(92, (availH - 220) / oscCount - 8));
      const gap = oscCount > 0 ? 10 : 0;
      const priceTotalH = availH - oscCount * (oscH + gap);
      const volH = state.overlays.volume ? priceTotalH * 0.21 : 0;
      const mainH = Math.max(120, priceTotalH - volH);
      return { padL, padR, padT, padB, innerW, availH, mainH, volH, priceTotalH, oscH, gap, activeSubs };
    }

    function draw() {
      const rect = canvas.parentElement ? canvas.parentElement.getBoundingClientRect() : { width: 800 };
      const w = Math.max(280, Math.floor(rect.width));
      const extraH = SUBPANEL_KEYS.filter((k) => Boolean(state.overlays[k])).length * 92;
      const h = state.height + extraH;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
        canvas.style.width = w + 'px';
        canvas.style.height = h + 'px';
      }

      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const c = themeColors();
      const asset = TV.data.getAsset(state.symbol);
      const candles = TV.data.getCandles(state.symbol, state.timeframe);
      const total = candles.length;
      const firstBarTs = total > 0 ? candles[0].time : null;
      const lastBarObjRef = total > 0 ? candles[total - 1] : null;
      const lastBarTs = lastBarObjRef ? lastBarObjRef.time : null;

      // Fast full-history TA memoization (full lookback for EMA 20 / SMA 50 / BB / Fib / S/R, 60fps panning!)
      let ta = null;
      if (total > 0) {
        const nextKey = `${state.symbol}|${state.timeframe}|${total}|${firstBarTs}|${lastBarTs}|${lastBarObjRef.close}|${lastBarObjRef.high}|${lastBarObjRef.low}|${lastBarObjRef.volume}`;
        if (nextKey !== taCacheKey || !taCacheVal) {
          taCacheVal = TV.ta.analyze(candles);
          taCacheKey = nextKey;
        }
        ta = taCacheVal;
      } else {
        taCacheKey = '';
        taCacheVal = null;
      }

      const maxVisCap = Math.max(90, Math.min(Math.max(240, total), 500));
      const count = Math.max(18, Math.min(maxVisCap, state.visibleCount));

      // Preserve exact visual scroll position across BOTH prepended history & appended live WS candles:
      if (lastTotalBars !== null && total > lastTotalBars) {
        if (lastFirstBarTs !== null && firstBarTs !== null && firstBarTs < lastFirstBarTs) {
          // Older candles prepended on the LEFT: rightOffset is anchored from the newest bar so the view
          // stays pinned to the exact same pixel X automatically! Shift user drawings by +prepended bars.
          let prepended = 0;
          for (let i = 0; i < total; i++) {
            if (candles[i].time < lastFirstBarTs) prepended++;
            else break;
          }
          if (prepended > 0) {
            const lines = getCustomLines();
            if (Array.isArray(lines) && lines.length) {
              const shifted = lines.map((ln) => ({
                ...ln,
                i1: (Number(ln.i1) || 0) + prepended,
                i2: (Number(ln.i2) || 0) + prepended
              }));
              TV.store.saveTrendlines(getTrendKey(), shifted);
            }
          }
        } else if (lastLastBarTs !== null && lastBarTs !== null && lastBarTs > lastLastBarTs && !followLive) {
          // Live WS bar appended on the RIGHT while user is scrolled back: keep historical view locked!
          let appended = 0;
          for (let i = total - 1; i >= 0; i--) {
            if (candles[i].time > lastLastBarTs) appended++;
            else break;
          }
          if (appended > 0) {
            state.rightOffset += appended;
            if (state.isDragging) state.dragStartOffset += appended;
          }
        }
      }
      lastTotalBars = total;
      lastFirstBarTs = firstBarTs;
      lastLastBarTs = lastBarTs;

      const { minOff, maxOff } = offsetBounds(total, count);
      state.rightOffset = Math.max(minOff, Math.min(maxOff, state.rightOffset));

      // Signed logical window: rightOffset = -count*0.5 centers latest candle (total-1) at ~50% canvas width
      const viewEnd = (total - 1) + 0.5 - state.rightOffset;
      const viewStart = viewEnd - count;
      const start = Math.max(0, Math.floor(viewStart));
      const end = Math.max(start, Math.min(total, Math.ceil(viewEnd)));
      const vis = candles.slice(start, end);
      const m = layoutMetrics(w, h);

      // Lazy backfill older historical candles cleanly as user scrolls near the left edge
      maybeBackfill(viewStart, total);

      // Background
      ctx.fillStyle = c.bg;
      ctx.fillRect(0, 0, w, h);

      // Compute Dynamic Price Range (Auto-Scale fits all visible wicks/bodies & overlays with ~12% top/bottom padding)
      let autoMin = Infinity;
      let autoMax = -Infinity;
      for (let i = start; i < end; i++) {
        const cd = candles[i];
        if (!cd) continue;
        if (cd.low < autoMin) autoMin = cd.low;
        if (cd.high > autoMax) autoMax = cd.high;
        if (state.overlays.bb && ta.bb.upper[i] !== null) {
          autoMax = Math.max(autoMax, ta.bb.upper[i]);
          autoMin = Math.min(autoMin, ta.bb.lower[i]);
        }
        if (state.overlays.keltner && ta.keltnerObj && ta.keltnerObj.upper[i] !== null) {
          autoMax = Math.max(autoMax, ta.keltnerObj.upper[i]);
          autoMin = Math.min(autoMin, ta.keltnerObj.lower[i]);
        }
        if (state.overlays.donchian && ta.donchianObj && ta.donchianObj.upper[i] !== null) {
          autoMax = Math.max(autoMax, ta.donchianObj.upper[i]);
          autoMin = Math.min(autoMin, ta.donchianObj.lower[i]);
        }
      }
      if (!isFinite(autoMin) && total > 0) {
        const tail = candles.slice(Math.max(0, total - Math.min(30, total)));
        tail.forEach((cd) => {
          if (cd.low < autoMin) autoMin = cd.low;
          if (cd.high > autoMax) autoMax = cd.high;
        });
      }
      if (state.levels) {
        [state.levels.entry, state.levels.stopLoss, state.levels.tp1, state.levels.tp2, state.levels.tp3].forEach((lv) => {
          if (lv !== null && lv !== undefined && isFinite(lv)) {
            autoMin = Math.min(autoMin, lv);
            autoMax = Math.max(autoMax, lv);
          }
        });
      }
      if (!isFinite(autoMin) || !isFinite(autoMax) || autoMax === autoMin) {
        const assetFallback = asset && isFinite(asset.price) && asset.price > 0 ? asset.price : 1;
        autoMin = assetFallback * 0.99;
        autoMax = assetFallback * 1.01;
      }
      const padP = (autoMax - autoMin) * 0.12;
      autoMin -= padP;
      autoMax += padP;

      let pMin = autoMin;
      let pMax = autoMax;
      if (!state.autoScale && isFinite(state.manualScaleMin) && isFinite(state.manualScaleMax) && state.manualScaleMax > state.manualScaleMin) {
        pMin = state.manualScaleMin;
        pMax = state.manualScaleMax;
      }

      const totalSlots = count;
      const xFor = (globalIdx) => m.padL + ((globalIdx - viewStart + 0.5) / totalSlots) * m.innerW;
      const yFor = (price) => m.padT + (1 - (price - pMin) / (pMax - pMin)) * m.mainH;
      const idxForX = (x) => {
        const raw = Math.floor(((x - m.padL) / m.innerW) * totalSlots + viewStart);
        return Math.max(0, Math.min(Math.max(0, total - 1), raw));
      };
      const priceForY = (y) => {
        const raw = pMax - ((y - m.padT) / m.mainH) * (pMax - pMin);
        return asset && asset.minTick ? snapToTick(raw, asset.minTick, asset.decimals) : raw;
      };

      // Update floating "Jump to Latest" button visibility when latest candle is off-screen
      if (jumpBtnEl && total > 0) {
        const liveX = xFor(total - 1);
        const isOffScreen = liveX < m.padL + 16 || liveX > m.padL + m.innerW - 16;
        jumpBtnEl.style.display = isOffScreen ? 'inline-flex' : 'none';
      }

      // Reset indicator & draggable SL/TP hit boxes at the start of every frame
      state._indHits = [];
      state._levelHits = [];
      state._closePill = null;
      // Store mapping for mouse events
      state._map = { start, end, viewStart, viewEnd, count, totalSlots, rightMarginSlots: 0, m, pMin, pMax, candles, ta, xFor, yFor, idxForX, priceForY, w, h };

      // Grid & Right Price Axis (interactive 1/2/5×10^n step-scaled strip with clear separation)
      const axisX = w - m.padR;
      const onAxisHover = state.hoverX !== null && state.hoverX >= axisX && state.hoverY !== null && state.hoverY >= m.padT && state.hoverY <= m.padT + m.mainH;
      // Distinct right-hand price axis backdrop
      ctx.fillStyle = state.isScalingPrice
        ? 'rgba(59,130,246,0.16)'
        : onAxisHover
          ? 'rgba(148,163,184,0.12)'
          : c.axisBg;
      ctx.fillRect(axisX, m.padT, m.padR, h - m.padT - m.padB);

      const targetTicks = Math.max(4, Math.min(8, Math.floor(m.mainH / 46)));
      const { ticks: priceTicks, decimals: tickDec } = computeNiceTicks(pMin, pMax, targetTicks, asset.decimals, asset.minTick);
      ctx.strokeStyle = c.grid;
      ctx.lineWidth = 1;
      ctx.font = '10.5px ' + getComputedStyle(document.documentElement).getPropertyValue('--font-mono');
      ctx.fillStyle = c.axisText;
      ctx.textAlign = 'left';
      for (let g = 0; g < priceTicks.length; g++) {
        const val = priceTicks[g];
        const gy = yFor(val);
        if (gy < m.padT + 4 || gy > m.padT + m.mainH - 4) continue;
        const py = Math.round(gy) + 0.5;
        ctx.strokeStyle = c.grid;
        ctx.beginPath();
        ctx.moveTo(m.padL, py);
        ctx.lineTo(axisX, py);
        ctx.stroke();
        // Crisp tick notch on side axis border
        ctx.strokeStyle = c.border;
        ctx.beginPath();
        ctx.moveTo(axisX, py);
        ctx.lineTo(axisX + 4, py);
        ctx.stroke();
        ctx.fillText(TV.data.formatPrice(val, tickDec), axisX + 7, gy + 3.5, m.padR - 10);
      }

      // Vertical time grid (includes projected future timestamps when panned past the latest candle)
      const vSteps = Math.max(4, Math.min(7, Math.floor(m.innerW / 120)));
      const tfMs = (TF_SECONDS[state.timeframe] || 3600) * 1000;
      const lastBarObj = candles[total - 1];
      const firstBarObj = candles[0];
      const emptyAnchorTs = Math.floor(Date.now() / tfMs) * tfMs;
      for (let v = 0; v <= vSteps; v++) {
        const idx = Math.round(viewStart + (v / vSteps) * (count - 1));
        const gx = xFor(idx);
        if (gx < m.padL - 2 || gx > w - m.padR + 2) continue;
        ctx.beginPath();
        ctx.moveTo(gx, m.padT);
        ctx.lineTo(gx, h - m.padB);
        ctx.stroke();
        let ts = null;
        if (idx >= 0 && idx < total && candles[idx]) ts = candles[idx].time;
        else if (idx >= total && lastBarObj) ts = lastBarObj.time + (idx - (total - 1)) * tfMs;
        else if (idx < 0 && firstBarObj) ts = firstBarObj.time + idx * tfMs;
        else if (total === 0) ts = emptyAnchorTs + idx * tfMs;
        if (ts !== null) {
          ctx.textAlign = v === 0 ? 'left' : v === vSteps ? 'right' : 'center';
          const labelX = v === 0 ? Math.max(m.padL + 2, gx - 16) : v === vSteps ? Math.min(w - m.padR - 2, gx + 16) : gx;
          ctx.fillText(fmtTime(ts, state.timeframe), labelX, h - 8);
        }
      }

      // Right axis border
      ctx.strokeStyle = c.border;
      ctx.beginPath();
      ctx.moveTo(w - m.padR, m.padT);
      ctx.lineTo(w - m.padR, h - m.padB);
      ctx.stroke();

      // Persistent viewport when 0 bars exist: grid, Y-axis, X-axis, crosshair & drag stay fully active!
      if (total === 0 || !ta) {
        const cx = m.padL + m.innerW / 2;
        const cy = m.padT + m.mainH / 2;
        ctx.save();
        const isUnavail = TV.live && TV.live.getXagStatus && state.symbol === 'XAG/USD' && TV.live.getXagStatus().state === 'reconnecting';
        const statusMsg = isUnavail
          ? `Live ${state.symbol} stream temporarily unavailable — grid & axes active`
          : `Waiting for live ${state.symbol} (${state.timeframe}) feed — grid & axes active`;
        ctx.font = '600 12px Inter, -apple-system, sans-serif';
        const tw = Math.min(m.innerW - 24, ctx.measureText(statusMsg).width + 28);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
        ctx.strokeStyle = isUnavail ? 'rgba(245, 158, 11, 0.55)' : 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(cx - tw / 2, cy - 18, tw, 36, 8);
        else ctx.rect(cx - tw / 2, cy - 18, tw, 36);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = isUnavail ? '#fbbf24' : '#cbd5e1';
        ctx.textAlign = 'center';
        ctx.fillText(statusMsg, cx, cy + 4, tw - 16);
        ctx.restore();
        // Keep interactive crosshair & price-axis tooltip active on the empty persistent grid
        if (state.hoverX !== null && state.hoverY !== null && state.hoverX >= m.padL && state.hoverX <= w - m.padR && state.hoverY >= m.padT && state.hoverY <= m.padT + m.mainH) {
          ctx.save();
          ctx.strokeStyle = c.cross;
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(m.padL, state.hoverY); ctx.lineTo(w - m.padR, state.hoverY);
          ctx.moveTo(state.hoverX, m.padT); ctx.lineTo(state.hoverX, h - m.padB);
          ctx.stroke();
          ctx.setLineDash([]);
          const hp = priceForY(state.hoverY);
          drawAxisBadge(ctx, w - m.padR, m.padR, state.hoverY, TV.data.formatPrice(hp, tickDec), c.crossBg, c.crossText, m.padT, m.padT + m.mainH);
          ctx.restore();
        }
        return;
      }

      // Clip main price region
      ctx.save();
      ctx.beginPath();
      ctx.rect(m.padL, m.padT, m.innerW, m.mainH);
      ctx.clip();

      // Bollinger Bands fill & lines
      if (state.overlays.bb) {
        ctx.beginPath();
        let started = false;
        for (let i = start; i < end; i++) {
          if (ta.bb.upper[i] === null) continue;
          const x = xFor(i), y = yFor(ta.bb.upper[i]);
          if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
        }
        for (let i = end - 1; i >= start; i--) {
          if (ta.bb.lower[i] === null) continue;
          ctx.lineTo(xFor(i), yFor(ta.bb.lower[i]));
        }
        ctx.closePath();
        ctx.fillStyle = c.bbFill;
        ctx.fill();
        drawSeries(ctx, ta.bb.upper, start, end, xFor, yFor, c.bb, 1.1, [3, 3]);
        drawSeries(ctx, ta.bb.lower, start, end, xFor, yFor, c.bb, 1.1, [3, 3]);
        drawSeries(ctx, ta.bb.mid, start, end, xFor, yFor, c.bb, 1, []);
      }

      // Fibonacci Retracement
      if (state.overlays.fib && ta.fib) {
        const isLight = document.documentElement.getAttribute('data-theme') === 'light';
        const pillBg = isLight ? 'rgba(255,255,255,0.88)' : 'rgba(8,11,18,0.82)';
        ctx.font = '10px ' + getComputedStyle(document.documentElement).getPropertyValue('--font-mono');
        ta.fib.levels.forEach((lv) => {
          const fy = yFor(lv.price);
          if (fy < m.padT + 4 || fy > m.padT + m.mainH - 4) return;
          ctx.strokeStyle = c.fib;
          ctx.globalAlpha = lv.ratio === 0.618 || lv.ratio === 0.382 || lv.ratio === 0.5 ? 0.78 : 0.42;
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(m.padL, fy);
          ctx.lineTo(w - m.padR, fy);
          ctx.stroke();
          ctx.setLineDash([]);
          const lbl = `Fib ${lv.label} (${TV.data.formatPrice(lv.price, asset.decimals)})`;
          const tw = ctx.measureText(lbl).width + 8;
          ctx.globalAlpha = 1;
          ctx.fillStyle = pillBg;
          ctx.fillRect(m.padL + 4, fy - 12, tw, 12);
          ctx.fillStyle = c.fib;
          ctx.textAlign = 'left';
          ctx.fillText(lbl, m.padL + 8, fy - 2.5);
        });
        ctx.globalAlpha = 1;
      }

      // Auto Support & Resistance
      if (state.overlays.sr && ta.sr) {
        ta.sr.supports.forEach((s) => drawLevel(ctx, yFor(s.avg), m.padL, w - m.padR, c.sup, `S ${TV.data.formatPrice(s.avg, asset.decimals)} (${s.touches}x)`));
        ta.sr.resistances.forEach((r) => drawLevel(ctx, yFor(r.avg), m.padL, w - m.padR, c.res, `R ${TV.data.formatPrice(r.avg, asset.decimals)} (${r.touches}x)`));
      }

      // Signal / Active Position Entry Tag + Click-to-Add SL/TP Popover + Draggable SL/TP1-TP3 Handles
      state._entryTagHit = null;
      state._levelRemoveHits = [];
      if (state.levels) {
        const lv = state.levels;
        const isShortPos = String(lv.side || '').toUpperCase() === 'SHORT';
        const entryCol = isShortPos ? '#f97316' : '#10b981';
        const liveAssetPx = asset ? asset.price : lv.entry;
        const qtyVal = Number(lv.qty) || 0;
        const livePnl = qtyVal > 0 ? (isShortPos ? (lv.entry - liveAssetPx) * qtyVal : (liveAssetPx - lv.entry) * qtyVal) : null;

        if (lv.entry) {
          const ey = yFor(lv.entry);
          drawLevel(ctx, ey, m.padL, w - m.padR, entryCol, `${isShortPos ? 'SHORT' : 'LONG'} ${TV.data.formatPrice(lv.entry, asset.decimals)}`, true);
          // Compact TradingView-style Entry Price Tag (Side · Qty · Unrealized P&L · + · ×)
          if (state.onClosePosition && ey >= m.padT + 10 && ey <= m.padT + m.mainH - 10) {
            const pnlTxt = livePnl !== null ? ` ${(livePnl >= 0 ? '+' : '')}${TV.data.formatCurrency(livePnl)}` : '';
            const qtyTxt = qtyVal > 0 ? ` ${qtyVal >= 1 ? qtyVal.toFixed(2) : qtyVal.toFixed(4)}` : '';
            const tagTxt = `${isShortPos ? 'SHORT' : 'LONG'}${qtyTxt}${pnlTxt}`;
            ctx.save();
            ctx.font = 'bold 10px Inter, -apple-system, sans-serif';
            const textW = ctx.measureText(tagTxt).width;
            const addW = state.onLevelChange ? 22 : 0;
            const clsW = 22;
            const totalW = textW + 14 + addW + clsW;
            const th = 20;
            const tx = Math.max(m.padL + 8, w - m.padR - totalW - 8);
            const ty = ey - th / 2;
            ctx.fillStyle = 'rgba(11, 15, 25, 0.94)';
            ctx.strokeStyle = entryCol;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            if (ctx.roundRect) ctx.roundRect(tx, ty, totalW, th, 4);
            else ctx.rect(tx, ty, totalW, th);
            ctx.fill(); ctx.stroke();
            ctx.fillStyle = livePnl !== null ? (livePnl >= 0 ? '#6ee7b7' : '#fca5a5') : '#f8fafc';
            ctx.textAlign = 'left';
            ctx.fillText(tagTxt, tx + 7, ty + 13.5);
            if (addW > 0) {
              const ax = tx + textW + 14;
              ctx.fillStyle = '#0ea5e9';
              ctx.fillRect(ax, ty, addW, th);
              ctx.fillStyle = '#ffffff';
              ctx.textAlign = 'center';
              ctx.fillText('+', ax + addW / 2, ty + 13.5);
              state._entryTagHit = { x: tx, y: ty, w: totalW - clsW, h: th, anchorX: ax, anchorY: ty + th + 4 };
            }
            const cx = tx + totalW - clsW;
            ctx.fillStyle = '#dc2626';
            ctx.fillRect(cx, ty, clsW, th);
            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'center';
            ctx.fillText('×', cx + clsW / 2, ty + 13.5);
            ctx.restore();
            state._closePill = { x: cx, y: ty, w: clsW, h: th };
          }
        }

        // Helper to draw draggable SL / TP1-TP3 handles with remove (×) & live drag readout
        const drawHandle = (key, label, priceVal, color) => {
          if (!priceVal || !isFinite(priceVal)) return;
          const hy = yFor(priceVal);
          drawLevel(ctx, hy, m.padL, w - m.padR, color, `${state.onLevelChange ? '⇅ ' : ''}${label} ${TV.data.formatPrice(priceVal, asset.decimals)}`, true);
          if (!state.onLevelChange) return;
          state._levelHits.push({ key, y: hy });
          const clamped = hy >= m.padT + 9 && hy <= m.padT + m.mainH - 9;
          if (!clamped) return;
          const hw = 18, hh = 18;
          const hx = w - m.padR - hw - 6;
          const hyTop = hy - hh / 2;
          ctx.save();
          ctx.fillStyle = color;
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(hx, hyTop, hw, hh, 4);
          else ctx.rect(hx, hyTop, hw, hh);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 10px Inter, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('×', hx + hw / 2, hyTop + 12.5);
          ctx.restore();
          state._levelRemoveHits.push({ key, x: hx, y: hyTop, w: hw, h: hh });

          // Live floating readout while dragging (target price · distance % & $ · est P&L · R:R)
          if (state.draggingLevel === key && lv.entry) {
            const distDollar = priceVal - lv.entry;
            const distPct = (distDollar / lv.entry) * 100;
            const estPnl = qtyVal > 0 ? (isShortPos ? (lv.entry - priceVal) * qtyVal : (priceVal - lv.entry) * qtyVal) : null;
            const slRef = key === 'stopLoss' ? priceVal : lv.stopLoss;
            const tpRef = key === 'stopLoss' ? lv.tp1 : priceVal;
            const rrStr = slRef && tpRef && Math.abs(lv.entry - slRef) > 0
              ? ` · R:R 1:${(Math.abs(tpRef - lv.entry) / Math.abs(lv.entry - slRef)).toFixed(2)}`
              : '';
            const distSign = distDollar >= 0 ? '+' : '-';
            const distStr = `${distSign}$${Math.abs(distDollar).toFixed(asset.decimals)} / ${distPct >= 0 ? '+' : ''}${distPct.toFixed(2)}%`;
            const clampMsg = state._clampWarn ? (isShortPos ? (key === 'stopLoss' ? ' ⚠ SL > entry' : ' ⚠ TP < entry') : (key === 'stopLoss' ? ' ⚠ SL < entry' : ' ⚠ TP > entry')) : '';
            const readout = `${label} ${TV.data.formatPrice(priceVal, asset.decimals)} (${distStr})${estPnl !== null ? ` · Est ${estPnl >= 0 ? '+' : ''}${TV.data.formatCurrency(estPnl)}` : ''}${rrStr}${clampMsg}`;
            ctx.save();
            ctx.font = 'bold 10.5px ui-monospace, SFMono-Regular, monospace';
            const rw = ctx.measureText(readout).width + 16;
            const rx = Math.max(m.padL + 8, hx - rw - 8);
            const ry = Math.max(m.padT + 4, hy - 11);
            ctx.fillStyle = 'rgba(7, 12, 22, 0.96)';
            ctx.strokeStyle = state._clampWarn ? '#f59e0b' : color;
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            if (ctx.roundRect) ctx.roundRect(rx, ry, rw, 22, 5);
            else ctx.rect(rx, ry, rw, 22);
            ctx.fill(); ctx.stroke();
            ctx.fillStyle = state._clampWarn ? '#fbbf24' : '#f8fafc';
            ctx.textAlign = 'left';
            ctx.fillText(readout, rx + 8, ry + 14.5);
            ctx.restore();
          }
        };

        drawHandle('stopLoss', 'SL', lv.stopLoss, c.bear);
        drawHandle('tp1', lv.tp2 || lv.tp3 ? 'TP1' : 'TP', lv.tp1, '#10b981');
        drawHandle('tp2', 'TP2', lv.tp2, '#14b8a6');
        drawHandle('tp3', 'TP3', lv.tp3, '#06b6d4');
      }

      // Persisted Strategy Builder Buy / Sell Trade Entry Markers (timestamp-pinned to exact OHLC bars)
      if (Array.isArray(state.markers) && state.markers.length && candles.length) {
        const findBarIdx = (ts) => {
          if (!isFinite(ts)) return -1;
          let best = -1, bestDiff = Infinity;
          for (let i = 0; i < candles.length; i++) {
            const diff = Math.abs(candles[i].time - ts);
            if (diff < bestDiff) { bestDiff = diff; best = i; }
          }
          return best;
        };
        state.markers.forEach((mk) => {
          const ei = findBarIdx(Number(mk.time));
          if (ei < 0 || ei < start - 2 || ei > end + 2) return;
          const x = xFor(ei);
          const isBuy = String(mk.side || '').toLowerCase() !== 'sell' && String(mk.side || '').toLowerCase() !== 'short';
          const bar = candles[ei];
          const py = isBuy ? Math.min(m.padT + m.mainH - 12, yFor(bar ? bar.low : mk.price) + 12) : Math.max(m.padT + 12, yFor(bar ? bar.high : mk.price) - 12);
          ctx.save();
          ctx.fillStyle = isBuy ? c.bull : c.bear;
          ctx.beginPath();
          if (isBuy) {
            ctx.moveTo(x, py - 8); ctx.lineTo(x - 6, py + 3); ctx.lineTo(x + 6, py + 3);
          } else {
            ctx.moveTo(x, py + 8); ctx.lineTo(x - 6, py - 3); ctx.lineTo(x + 6, py - 3);
          }
          ctx.closePath(); ctx.fill();
          ctx.font = 'bold 9.5px Inter, -apple-system, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(isBuy ? 'BUY' : 'SELL', x, isBuy ? py + 13 : py - 7);
          if (mk.exitTime) {
            const xi = findBarIdx(Number(mk.exitTime));
            if (xi >= 0 && xi >= start - 2 && xi <= end + 2) {
              const ex = xFor(xi);
              const eBar = candles[xi];
              const ey = yFor(mk.exitPrice || (eBar ? eBar.close : mk.price));
              ctx.strokeStyle = Number(mk.pnl || 0) >= 0 ? 'rgba(16,185,129,0.55)' : 'rgba(239,68,68,0.55)';
              ctx.setLineDash([3, 3]); ctx.lineWidth = 1;
              ctx.beginPath(); ctx.moveTo(x, yFor(mk.price || (bar ? bar.close : 0))); ctx.lineTo(ex, ey); ctx.stroke();
              ctx.setLineDash([]);
              ctx.fillStyle = Number(mk.pnl || 0) >= 0 ? c.bull : c.bear;
              ctx.beginPath(); ctx.arc(ex, ey, 3.5, 0, Math.PI * 2); ctx.fill();
            }
          }
          ctx.restore();
        });
      }

      // Auto Trendline & Regression Channel
      if (state.overlays.trendline && ta.trend) {
        const t = ta.trend;
        const x1 = xFor(t.startIdx), x2 = xFor(t.endIdx);
        ctx.strokeStyle = c.trend;
        ctx.lineWidth = 1.6;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(x1, yFor(t.startPrice));
        ctx.lineTo(x2, yFor(t.endPrice));
        ctx.stroke();
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(x1, yFor(t.startPrice + t.upperOffset));
        ctx.lineTo(x2, yFor(t.endPrice + t.upperOffset));
        ctx.moveTo(x1, yFor(t.startPrice + t.lowerOffset));
        ctx.lineTo(x2, yFor(t.endPrice + t.lowerOffset));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }

      // Price Series: Candlestick / Line / Bar
      const stepW = m.innerW / totalSlots;
      const bodyW = Math.max(2, Math.min(16, stepW * 0.64));

      if (state.chartType === 'line') {
        if (vis.length > 0) {
          ctx.beginPath();
          vis.forEach((cd, i) => {
            const x = xFor(start + i);
            const y = yFor(cd.close);
            if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          });
          ctx.strokeStyle = c.line;
          ctx.lineWidth = 2;
          ctx.stroke();
          // Area fill
          ctx.lineTo(xFor(start + vis.length - 1), m.padT + m.mainH);
          ctx.lineTo(xFor(start), m.padT + m.mainH);
          ctx.closePath();
          const grad = ctx.createLinearGradient(0, m.padT, 0, m.padT + m.mainH);
          grad.addColorStop(0, c.lineFill);
          grad.addColorStop(1, 'rgba(59,130,246,0)');
          ctx.fillStyle = grad;
          ctx.fill();
        }
      } else if (state.chartType === 'bar') {
        vis.forEach((cd, i) => {
          const x = xFor(start + i);
          const up = cd.close >= cd.open;
          ctx.strokeStyle = up ? c.bull : c.bear;
          ctx.lineWidth = Math.max(1.2, Math.min(2.2, stepW * 0.22));
          ctx.beginPath();
          ctx.moveTo(x, yFor(cd.high));
          ctx.lineTo(x, yFor(cd.low));
          ctx.moveTo(x - bodyW * 0.45, yFor(cd.open));
          ctx.lineTo(x, yFor(cd.open));
          ctx.moveTo(x, yFor(cd.close));
          ctx.lineTo(x + bodyW * 0.45, yFor(cd.close));
          ctx.stroke();
        });
      } else {
        // Candlestick
        vis.forEach((cd, i) => {
          const x = xFor(start + i);
          const up = cd.close >= cd.open;
          const col = up ? c.bull : c.bear;
          ctx.strokeStyle = col;
          ctx.fillStyle = col;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(x, yFor(cd.high));
          ctx.lineTo(x, yFor(cd.low));
          ctx.stroke();
          const yOpen = yFor(cd.open);
          const yClose = yFor(cd.close);
          const top = Math.min(yOpen, yClose);
          const bh = Math.max(1.5, Math.abs(yClose - yOpen));
          ctx.fillRect(x - bodyW / 2, top, bodyW, bh);
        });
      }

      // Moving Averages & Trend / Volatility Overlays
      if (state.overlays.ichimoku && ta.ichimokuObj) {
        const ic = ta.ichimokuObj;
        for (let i = start + 1; i < end; i++) {
          const a0 = ic.spanA[i - 1], b0 = ic.spanB[i - 1], a1 = ic.spanA[i], b1 = ic.spanB[i];
          if (a0 === null || b0 === null || a1 === null || b1 === null) continue;
          ctx.fillStyle = a1 >= b1 ? 'rgba(16,185,129,0.14)' : 'rgba(239,68,68,0.14)';
          ctx.beginPath();
          ctx.moveTo(xFor(i - 1), yFor(a0)); ctx.lineTo(xFor(i), yFor(a1));
          ctx.lineTo(xFor(i), yFor(b1)); ctx.lineTo(xFor(i - 1), yFor(b0));
          ctx.closePath(); ctx.fill();
        }
        drawSeries(ctx, ic.tenkan, start, end, xFor, yFor, '#0ea5e9', 1.2);
        drawSeries(ctx, ic.kijun, start, end, xFor, yFor, '#ef4444', 1.2);
        drawSeries(ctx, ic.spanA, start, end, xFor, yFor, 'rgba(16,185,129,0.65)', 1, [2, 2]);
        drawSeries(ctx, ic.spanB, start, end, xFor, yFor, 'rgba(239,68,68,0.65)', 1, [2, 2]);
      }
      if (state.overlays.keltner && ta.keltnerObj) {
        drawSeries(ctx, ta.keltnerObj.upper, start, end, xFor, yFor, '#38bdf8', 1.1, [4, 2]);
        drawSeries(ctx, ta.keltnerObj.lower, start, end, xFor, yFor, '#38bdf8', 1.1, [4, 2]);
        drawSeries(ctx, ta.keltnerObj.mid, start, end, xFor, yFor, '#0284c7', 1);
      }
      if (state.overlays.donchian && ta.donchianObj) {
        drawSeries(ctx, ta.donchianObj.upper, start, end, xFor, yFor, '#84cc16', 1.1, [5, 3]);
        drawSeries(ctx, ta.donchianObj.lower, start, end, xFor, yFor, '#84cc16', 1.1, [5, 3]);
        drawSeries(ctx, ta.donchianObj.mid, start, end, xFor, yFor, 'rgba(132,204,22,0.6)', 0.9, [2, 2]);
      }
      if (state.overlays.sma20) drawSeries(ctx, ta.sma20, start, end, xFor, yFor, c.sma20, 1.5);
      if (state.overlays.sma50) drawSeries(ctx, ta.sma50, start, end, xFor, yFor, c.sma50, 1.5);
      if (state.overlays.sma200 && ta.sma200) drawSeries(ctx, ta.sma200, start, end, xFor, yFor, '#e11d48', 1.7);
      if (state.overlays.ema20) drawSeries(ctx, ta.ema20, start, end, xFor, yFor, c.ema20, 1.5);
      if (state.overlays.ema50) drawSeries(ctx, ta.ema50, start, end, xFor, yFor, c.ema50, 1.5);
      if (state.overlays.ema200 && ta.ema200) drawSeries(ctx, ta.ema200, start, end, xFor, yFor, '#f97316', 1.7);
      if (state.overlays.vwap && ta.vwapArr) drawSeries(ctx, ta.vwapArr, start, end, xFor, yFor, '#14b8a6', 1.6, [3, 2]);
      if (state.overlays.supertrend && ta.supertrendObj) {
        const st = ta.supertrendObj;
        ctx.lineWidth = 1.9;
        for (let i = start + 1; i < end; i++) {
          if (st.line[i - 1] === null || st.line[i] === null) continue;
          ctx.strokeStyle = st.dir[i] === 1 ? '#22c55e' : '#ef4444';
          ctx.beginPath(); ctx.moveTo(xFor(i - 1), yFor(st.line[i - 1])); ctx.lineTo(xFor(i), yFor(st.line[i])); ctx.stroke();
        }
      }
      if (state.overlays.psar && ta.psarArr) {
        for (let i = start; i < end; i++) {
          const pv = ta.psarArr[i];
          if (pv === null) continue;
          ctx.fillStyle = pv < candles[i].close ? '#10b981' : '#f43f5e';
          ctx.beginPath(); ctx.arc(xFor(i), yFor(pv), 2.1, 0, Math.PI * 2); ctx.fill();
        }
      }

      // Custom User Drawings: Trendline, H-Line, Ray, Box, Ellipse, Triangle, Fib, Ruler, Text, Icon
      const custom = getCustomLines();
      custom.forEach((ln, idx) => {
        if (ln.hidden) return;
        const tool = ln.tool || 'trendline';
        const isSel = idx === state.selectedDrawIdx;
        const lw = Math.max(1, Math.min(5, Number(ln.lineWidth) || 0));
        ctx.save();
        if (isSel) {
          ctx.shadowColor = '#3b82f6';
          ctx.shadowBlur = 8;
        }
        if (tool === 'hline') {
          const hy = yFor(ln.p1);
          const col = ln.color || '#f59e0b';
          ctx.strokeStyle = col;
          ctx.lineWidth = lw || 1.6;
          ctx.setLineDash([5, 3]);
          ctx.beginPath(); ctx.moveTo(m.padL, hy); ctx.lineTo(w - m.padR, hy); ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = col;
          ctx.font = 'bold 10px ui-monospace, monospace';
          ctx.textAlign = 'left';
          ctx.fillText(TV.data.formatPrice(ln.p1, asset.decimals), m.padL + 6, hy - 3);
        } else if (tool === 'ray') {
          const rx = xFor(ln.i1), ry = yFor(ln.p1);
          const col = ln.color || '#38bdf8';
          ctx.strokeStyle = col;
          ctx.lineWidth = lw || 1.8;
          ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(w - m.padR, ry); ctx.stroke();
          ctx.fillStyle = col;
          ctx.beginPath(); ctx.arc(rx, ry, 3.5, 0, Math.PI * 2); ctx.fill();
        } else if (tool === 'box') {
          const x1 = xFor(ln.i1), y1 = yFor(ln.p1), x2 = xFor(ln.i2), y2 = yFor(ln.p2);
          const col = ln.color || '#3b82f6';
          ctx.fillStyle = col + '28';
          ctx.strokeStyle = col;
          ctx.lineWidth = lw || 1.4;
          ctx.fillRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
          ctx.strokeRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
        } else if (tool === 'ellipse') {
          const x1 = xFor(ln.i1), y1 = yFor(ln.p1), x2 = xFor(ln.i2), y2 = yFor(ln.p2);
          const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
          const rx = Math.max(4, Math.abs(x2 - x1) / 2), ry = Math.max(4, Math.abs(y2 - y1) / 2);
          const col = ln.color || '#a78bfa';
          ctx.fillStyle = col + '28';
          ctx.strokeStyle = col;
          ctx.lineWidth = lw || 1.5;
          ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        } else if (tool === 'triangle') {
          const x1 = xFor(ln.i1), y1 = yFor(ln.p1), x2 = xFor(ln.i2), y2 = yFor(ln.p2);
          const col = ln.color || '#06b6d4';
          ctx.fillStyle = col + '24';
          ctx.strokeStyle = col;
          ctx.lineWidth = lw || 1.5;
          ctx.beginPath();
          ctx.moveTo((x1 + x2) / 2, Math.min(y1, y2));
          ctx.lineTo(x1, Math.max(y1, y2));
          ctx.lineTo(x2, Math.max(y1, y2));
          ctx.closePath();
          ctx.fill(); ctx.stroke();
        } else if (tool === 'ruler') {
          const x1 = xFor(ln.i1), y1 = yFor(ln.p1), x2 = xFor(ln.i2), y2 = yFor(ln.p2);
          const diff = ln.p2 - ln.p1;
          const pct = ln.p1 ? (diff / ln.p1) * 100 : 0;
          const bars = Math.abs(ln.i2 - ln.i1);
          const up = diff >= 0;
          const rc = ln.color || (up ? '#10b981' : '#ef4444');
          ctx.fillStyle = rc + '24';
          ctx.strokeStyle = rc;
          ctx.lineWidth = lw || 1.3;
          ctx.fillRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
          ctx.strokeRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
          const txt = `${up ? '+' : ''}${TV.data.formatPrice(diff, asset.decimals)} (${up ? '+' : ''}${pct.toFixed(2)}%) · ${bars} bars`;
          ctx.font = 'bold 10.5px ui-monospace, monospace';
          const tw = ctx.measureText(txt).width + 12;
          const bx = Math.max(m.padL + 4, Math.min(w - m.padR - tw - 4, (x1 + x2) / 2 - tw / 2));
          const by = Math.max(m.padT + 14, Math.min(y1, y2) - 8);
          ctx.fillStyle = rc;
          ctx.fillRect(bx, by - 14, tw, 18);
          ctx.fillStyle = '#fff';
          ctx.textAlign = 'left';
          ctx.fillText(txt, bx + 6, by - 1.5);
        } else if (tool === 'text') {
          const tx = xFor(ln.i1), ty = yFor(ln.p1);
          const txt = ln.text || 'Note';
          const col = ln.color || '#38bdf8';
          ctx.font = 'bold 11px system-ui, sans-serif';
          const tw = ctx.measureText(txt).width + 12;
          ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
          ctx.strokeStyle = col;
          ctx.lineWidth = isSel ? 2 : 1;
          ctx.fillRect(tx - 4, ty - 14, tw, 20);
          ctx.strokeRect(tx - 4, ty - 14, tw, 20);
          ctx.fillStyle = '#f8fafc';
          ctx.textAlign = 'left';
          ctx.fillText(txt, tx + 2, ty);
        } else if (tool === 'icon') {
          const ix = xFor(ln.i1), iy = yFor(ln.p1);
          if (isSel) {
            ctx.strokeStyle = '#3b82f6';
            ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.arc(ix, iy, 14, 0, Math.PI * 2); ctx.stroke();
          }
          ctx.font = '18px system-ui, "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(ln.icon || '★', ix, iy);
        } else if (tool === 'fib') {
          const xMin = Math.min(xFor(ln.i1), xFor(ln.i2));
          const xMax = Math.max(xFor(ln.i1), xFor(ln.i2), xMin + 60);
          const span = ln.p2 - ln.p1;
          [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1].forEach((r) => {
            const fp = ln.p2 - span * r;
            const fy = yFor(fp);
            const col = ln.color || (r === 0.618 || r === 0.5 ? '#fbbf24' : '#a78bfa');
            ctx.strokeStyle = col;
            ctx.lineWidth = lw || (r === 0.618 ? 1.5 : 1);
            ctx.setLineDash([4, 3]);
            ctx.beginPath(); ctx.moveTo(xMin, fy); ctx.lineTo(xMax, fy); ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = col;
            ctx.font = '10px ui-monospace, monospace';
            ctx.textAlign = 'left';
            ctx.fillText(`${(r * 100).toFixed(1).replace('.0', '')}% (${TV.data.formatPrice(fp, asset.decimals)})`, xMin + 4, fy - 2.5);
          });
        } else {
          const col = ln.color || c.drawLine;
          ctx.strokeStyle = col;
          ctx.lineWidth = lw || 2;
          ctx.beginPath();
          ctx.moveTo(xFor(ln.i1), yFor(ln.p1));
          ctx.lineTo(xFor(ln.i2), yFor(ln.p2));
          ctx.stroke();
          [[ln.i1, ln.p1], [ln.i2, ln.p2]].forEach(([ix, px]) => {
            ctx.fillStyle = col;
            ctx.beginPath(); ctx.arc(xFor(ix), yFor(px), 3.5, 0, Math.PI * 2); ctx.fill();
          });
        }
        // Selection anchor handles for direct canvas resizing / repositioning
        if (isSel) {
          ctx.shadowBlur = 0;
          const pts = (tool === 'hline')
            ? [[m.padL + 24, yFor(ln.p1)]]
            : (tool === 'ray' || tool === 'text' || tool === 'icon')
              ? [[xFor(ln.i1), yFor(ln.p1)]]
              : [[xFor(ln.i1), yFor(ln.p1)], [xFor(ln.i2), yFor(ln.p2)]];
          pts.forEach(([hx, hy]) => {
            ctx.fillStyle = '#ffffff';
            ctx.strokeStyle = '#3b82f6';
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.arc(hx, hy, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          });
        }
        ctx.restore();
      });

      if (state.pendingPoint && state.hoverX !== null && state.hoverY !== null) {
        const dt = state.drawTool || 'trendline';
        const x1 = xFor(state.pendingPoint.i), y1 = yFor(state.pendingPoint.p);
        ctx.save();
        ctx.strokeStyle = dt === 'box' ? '#3b82f6' : dt === 'fib' ? '#fbbf24' : dt === 'ruler' ? '#10b981' : dt === 'ellipse' ? '#a78bfa' : dt === 'triangle' ? '#06b6d4' : c.drawLine;
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.6;
        if (dt === 'box' || dt === 'ruler') {
          ctx.fillStyle = dt === 'ruler' ? 'rgba(16,185,129,0.12)' : 'rgba(59,130,246,0.12)';
          ctx.fillRect(Math.min(x1, state.hoverX), Math.min(y1, state.hoverY), Math.abs(state.hoverX - x1), Math.abs(state.hoverY - y1));
          ctx.strokeRect(Math.min(x1, state.hoverX), Math.min(y1, state.hoverY), Math.abs(state.hoverX - x1), Math.abs(state.hoverY - y1));
          if (dt === 'ruler') {
            const p2 = priceForY(state.hoverY);
            const i2 = idxForX(state.hoverX);
            const diff = p2 - state.pendingPoint.p;
            const pct = state.pendingPoint.p ? (diff / state.pendingPoint.p) * 100 : 0;
            const txt = `${diff >= 0 ? '+' : ''}${TV.data.formatPrice(diff, asset.decimals)} (${pct >= 0 ? '+' : ''}${pct.toFixed(2)}%) · ${Math.abs(i2 - state.pendingPoint.i)} bars`;
            ctx.setLineDash([]);
            ctx.font = 'bold 10.5px ui-monospace, monospace';
            const tw = ctx.measureText(txt).width + 10;
            ctx.fillStyle = diff >= 0 ? '#10b981' : '#ef4444';
            ctx.fillRect(state.hoverX - tw / 2, state.hoverY - 22, tw, 17);
            ctx.fillStyle = '#fff';
            ctx.textAlign = 'left';
            ctx.fillText(txt, state.hoverX - tw / 2 + 5, state.hoverY - 10);
          }
        } else if (dt === 'ellipse') {
          ctx.beginPath();
          ctx.ellipse((x1 + state.hoverX) / 2, (y1 + state.hoverY) / 2, Math.max(4, Math.abs(state.hoverX - x1) / 2), Math.max(4, Math.abs(state.hoverY - y1) / 2), 0, 0, Math.PI * 2);
          ctx.stroke();
        } else if (dt === 'triangle') {
          ctx.beginPath();
          ctx.moveTo((x1 + state.hoverX) / 2, Math.min(y1, state.hoverY));
          ctx.lineTo(x1, Math.max(y1, state.hoverY));
          ctx.lineTo(state.hoverX, Math.max(y1, state.hoverY));
          ctx.closePath();
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(state.hoverX, state.hoverY);
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.restore();
      }

      ctx.restore(); // end main clip

      // Color-coded right-axis readout badges (Entry / SL / TP1–TP3 + Live Last Price) with anti-overlap nudging
      const badgeQueue = [];
      if (state.levels) {
        if (state.levels.entry) badgeQueue.push({ price: state.levels.entry, bg: '#2563eb', txt: 'E ' + TV.data.formatPrice(state.levels.entry, asset.decimals), prio: 2 });
        if (state.levels.stopLoss) badgeQueue.push({ price: state.levels.stopLoss, bg: c.bear, txt: 'SL ' + TV.data.formatPrice(state.levels.stopLoss, asset.decimals), prio: 2 });
        if (state.levels.tp1) badgeQueue.push({ price: state.levels.tp1, bg: c.bull, txt: (state.levels.tp2 || state.levels.tp3 ? 'TP1 ' : 'TP ') + TV.data.formatPrice(state.levels.tp1, asset.decimals), prio: 2 });
        if (state.levels.tp2) badgeQueue.push({ price: state.levels.tp2, bg: c.bull, txt: 'TP2 ' + TV.data.formatPrice(state.levels.tp2, asset.decimals), prio: 1 });
        if (state.levels.tp3) badgeQueue.push({ price: state.levels.tp3, bg: c.bull, txt: 'TP3 ' + TV.data.formatPrice(state.levels.tp3, asset.decimals), prio: 1 });
      }
      const last = candles[total - 1];
      if (last) {
        const ly = Math.max(m.padT + 9, Math.min(m.padT + m.mainH - 9, yFor(last.close)));
        const tagCol = last.close >= last.open ? c.bull : c.bear;
        ctx.strokeStyle = tagCol;
        ctx.setLineDash([2, 3]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(m.padL, ly);
        ctx.lineTo(w - m.padR, ly);
        ctx.stroke();
        ctx.setLineDash([]);
        badgeQueue.push({ price: last.close, bg: tagCol, txt: TV.data.formatPrice(last.close, asset.decimals), prio: 3 });
      }
      // Compute clamped Y and nudge overlapping badges vertically so every badge stays readable
      const placed = badgeQueue
        .map((b) => ({ ...b, y: Math.max(m.padT + 9, Math.min(m.padT + m.mainH - 9, yFor(b.price))) }))
        .sort((a, b) => a.y - b.y);
      for (let i = 1; i < placed.length; i++) {
        if (placed[i].y - placed[i - 1].y < 19) placed[i].y = placed[i - 1].y + 19;
      }
      for (let i = placed.length - 1; i >= 0; i--) {
        if (placed[i].y > m.padT + m.mainH - 9) placed[i].y = m.padT + m.mainH - 9;
        if (i > 0 && placed[i].y - placed[i - 1].y < 19) placed[i - 1].y = Math.max(m.padT + 9, placed[i].y - 19);
      }
      placed.sort((a, b) => a.prio - b.prio).forEach((b) => {
        drawAxisBadge(ctx, w - m.padR, m.padR, b.y, b.txt, b.bg, '#ffffff', m.padT, m.padT + m.mainH);
      });
      // Live candle countdown timer directly beneath live price badge on the right axis
      if (last) {
        const lyLive = Math.max(m.padT + 9, Math.min(m.padT + m.mainH - 27, yFor(last.close)));
        const tagCol = last.close >= last.open ? c.bull : c.bear;
        const cdStr = formatCountdown(state.timeframe);
        ctx.save();
        ctx.fillStyle = tagCol;
        ctx.globalAlpha = 0.85;
        ctx.fillRect(w - m.padR + 3, lyLive + 9, Math.max(44, m.padR - 6), 13);
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'left';
        ctx.font = 'bold 9px ' + getComputedStyle(document.documentElement).getPropertyValue('--font-mono');
        ctx.fillText('⏱ ' + cdStr, w - m.padR + 9, lyLive + 18.5);
        ctx.restore();
      }

      // On-canvas clickable AUTO badge on right axis when manual vertical scale is active
      if (!state.autoScale) {
        const abx = w - m.padR + 6, aby = m.padT + m.mainH - 22, abw = 46, abh = 17;
        ctx.fillStyle = '#0ea5e9';
        ctx.fillRect(abx, aby, abw, abh);
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.font = 'bold 9.5px ' + getComputedStyle(document.documentElement).getPropertyValue('--font-mono');
        ctx.fillText('AUTO', abx + abw / 2, aby + 11.5);
        state._autoPill = { x: abx, y: aby, w: abw, h: abh };
      } else {
        state._autoPill = null;
      }

      // Volume Panel (strictly clipped to drawable plot bounds padL..axisX)
      if (state.overlays.volume) {
        const vTop = m.padT + m.mainH + 4;
        const vH = m.volH - 6;
        let maxV = 1;
        for (let i = start; i < end; i++) maxV = Math.max(maxV, candles[i].volume);
        ctx.save();
        ctx.beginPath();
        ctx.rect(m.padL, vTop - 2, m.innerW, vH + 4);
        ctx.clip();
        vis.forEach((cd, i) => {
          const x = xFor(start + i);
          const bh = (cd.volume / maxV) * vH;
          const isSpike = ta.vol.sma20[start + i] && cd.volume > ta.vol.sma20[start + i] * 1.5;
          ctx.fillStyle = cd.close >= cd.open
            ? (isSpike ? c.bull : c.bullSoft)
            : (isSpike ? c.bear : c.bearSoft);
          ctx.fillRect(x - bodyW / 2, vTop + vH - bh, bodyW, bh);
        });
        // Volume SMA20 line
        ctx.strokeStyle = c.volSma;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        let st = false;
        for (let i = start; i < end; i++) {
          const sv = ta.vol.sma20[i];
          if (sv === null) continue;
          const vx = xFor(i);
          const vy = vTop + vH - (sv / maxV) * vH;
          if (!st) { ctx.moveTo(vx, vy); st = true; } else ctx.lineTo(vx, vy);
        }
        ctx.stroke();
        ctx.restore();
        ctx.fillStyle = c.axisText;
        ctx.textAlign = 'left';
        ctx.font = '10px ' + getComputedStyle(document.documentElement).getPropertyValue('--font-mono');
        ctx.fillText('VOL ' + TV.data.formatCompact(ta.vol.lastVol), m.padL + 6, vTop + 10);
        state._indHits = state._indHits || [];
        state._indHits.push({ key: 'volume', label: 'Volume Bars', col: '#64748b', valText: TV.data.formatCompact(ta.vol.lastVol), x: m.padL + 2, y: vTop, w: 96, h: 16 });
      }

      // Non-blocking historical backfill indicator pill on left edge while fetching older candles
      if (TV.live && TV.live.isBackfilling && TV.live.isBackfilling(state.symbol, state.timeframe)) {
        ctx.save();
        const msg = '← Loading older history…';
        ctx.font = '600 10.5px Inter, -apple-system, sans-serif';
        const bw = ctx.measureText(msg).width + 18;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(m.padL + 8, m.padT + 22, bw, 22, 6);
        else ctx.rect(m.padL + 8, m.padT + 22, bw, 22);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.textAlign = 'left';
        ctx.fillText(msg, m.padL + 17, m.padT + 36.5);
        ctx.restore();
      }

      // Oscillator & Momentum Sub-Panels (dynamic stacked layout)
      let oscY = m.padT + m.priceTotalH + m.gap;
      state._indHits = state._indHits || [];
      const pushOsc = (key, label, col, valText) => {
        state._indHits.push({ key, label, col, valText, x: m.padL + 2, y: oscY, w: 190, h: 18 });
        oscY += m.oscH + m.gap;
      };
      if (state.overlays.rsi) {
        drawRsiPanel(ctx, ta.rsiArr, start, end, xFor, oscY, m.oscH, m.padL, m.innerW, w - m.padR, c);
        const lv = ta.rsiArr[end - 1];
        pushOsc('rsi', 'RSI (14)', c.rsiLine, lv !== null ? lv.toFixed(1) : '—');
      }
      if (state.overlays.macd) {
        drawMacdPanel(ctx, ta.macdObj, start, end, xFor, oscY, m.oscH, m.padL, m.innerW, w - m.padR, bodyW, c);
        const mv = ta.macdObj.line[end - 1];
        pushOsc('macd', 'MACD (12,26,9)', c.macdLine, mv !== null ? mv.toFixed(Math.abs(mv) < 0.01 ? 5 : 2) : '—');
      }
      if (state.overlays.stoch && ta.stochObj) {
        drawOscPanel(ctx, [{ arr: ta.stochObj.k, col: '#fb7185' }, { arr: ta.stochObj.d, col: '#38bdf8' }], start, end, xFor, oscY, m.oscH, m.padL, m.innerW, w - m.padR, c, { label: `STOCH(14,3) %K ${ta.stochObj.k[end - 1]?.toFixed(1) ?? '—'} · %D ${ta.stochObj.d[end - 1]?.toFixed(1) ?? '—'}`, min: 0, max: 100, bands: [20, 80] });
        pushOsc('stoch', 'Stochastic (14,3)', '#fb7185', ta.stochObj.k[end - 1]?.toFixed(1) ?? '—');
      }
      if (state.overlays.atr && ta.atrArr) {
        const av = ta.atrArr[end - 1];
        drawOscPanel(ctx, [{ arr: ta.atrArr, col: '#fbbf24' }], start, end, xFor, oscY, m.oscH, m.padL, m.innerW, w - m.padR, c, { label: `ATR(14) ${av !== null ? TV.data.formatPrice(av, asset.decimals) : '—'}` });
        pushOsc('atr', 'ATR (14)', '#fbbf24', av !== null ? TV.data.formatPrice(av, asset.decimals) : '—');
      }
      if (state.overlays.adx && ta.adxObj) {
        drawOscPanel(ctx, [{ arr: ta.adxObj.adx, col: '#2dd4bf' }, { arr: ta.adxObj.plusDI, col: '#10b981' }, { arr: ta.adxObj.minusDI, col: '#ef4444' }], start, end, xFor, oscY, m.oscH, m.padL, m.innerW, w - m.padR, c, { label: `ADX(14) ${ta.adxObj.adx[end - 1]?.toFixed(1) ?? '—'} · +DI ${ta.adxObj.plusDI[end - 1]?.toFixed(0) ?? '—'} · -DI ${ta.adxObj.minusDI[end - 1]?.toFixed(0) ?? '—'}`, min: 0, max: 60, bands: [25] });
        pushOsc('adx', 'ADX (14)', '#2dd4bf', ta.adxObj.adx[end - 1]?.toFixed(1) ?? '—');
      }
      if (state.overlays.cci && ta.cciArr) {
        drawOscPanel(ctx, [{ arr: ta.cciArr, col: '#a3e635' }], start, end, xFor, oscY, m.oscH, m.padL, m.innerW, w - m.padR, c, { label: `CCI(20) ${ta.cciArr[end - 1]?.toFixed(1) ?? '—'}`, bands: [-100, 100] });
        pushOsc('cci', 'CCI (20)', '#a3e635', ta.cciArr[end - 1]?.toFixed(1) ?? '—');
      }
      if (state.overlays.obv && ta.obvArr) {
        const ov = ta.obvArr[end - 1];
        drawOscPanel(ctx, [{ arr: ta.obvArr, col: '#818cf8' }], start, end, xFor, oscY, m.oscH, m.padL, m.innerW, w - m.padR, c, { label: `OBV ${TV.data.formatCompact(ov || 0)}`, compact: true });
        pushOsc('obv', 'OBV', '#818cf8', TV.data.formatCompact(ov || 0));
      }
      if (state.overlays.willr && ta.willrArr) {
        drawOscPanel(ctx, [{ arr: ta.willrArr, col: '#f472b6' }], start, end, xFor, oscY, m.oscH, m.padL, m.innerW, w - m.padR, c, { label: `W%R(14) ${ta.willrArr[end - 1]?.toFixed(1) ?? '—'}`, min: -100, max: 0, bands: [-20, -80] });
        pushOsc('willr', 'Williams %R (14)', '#f472b6', ta.willrArr[end - 1]?.toFixed(1) ?? '—');
      }

      // Crosshair
      let hoverCandle = last;
      let activeIdx = total - 1;
      if (state.hoverX !== null && state.hoverY !== null && state.hoverX >= m.padL && state.hoverX <= w - m.padR) {
        activeIdx = idxForX(state.hoverX);
        hoverCandle = candles[activeIdx] || last;
        const hx = xFor(activeIdx);
        ctx.strokeStyle = c.cross;
        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(hx, m.padT);
        ctx.lineTo(hx, h - m.padB);
        if (state.hoverY >= m.padT && state.hoverY <= m.padT + m.mainH) {
          ctx.moveTo(m.padL, state.hoverY);
          ctx.lineTo(w - m.padR, state.hoverY);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        if (state.hoverY >= m.padT && state.hoverY <= m.padT + m.mainH) {
          const hp = priceForY(state.hoverY);
          drawAxisBadge(ctx, w - m.padR, m.padR, state.hoverY, TV.data.formatPrice(hp, tickDec), c.crossBg, c.crossText, m.padT, m.padT + m.mainH);
        }
      }

      // Live On-Canvas Technical Indicator Legend (clickable to remove / manage!)
      const legendItems = [];
      if (state.overlays.ema20 && ta.ema20[activeIdx] !== null) legendItems.push({ key: 'ema20', label: 'EMA (20)', txt: `EMA20 ${TV.data.formatPrice(ta.ema20[activeIdx], asset.decimals)}`, col: c.ema20 });
      if (state.overlays.ema50 && ta.ema50[activeIdx] !== null) legendItems.push({ key: 'ema50', label: 'EMA (50)', txt: `EMA50 ${TV.data.formatPrice(ta.ema50[activeIdx], asset.decimals)}`, col: c.ema50 });
      if (state.overlays.ema200 && ta.ema200?.[activeIdx] !== null) legendItems.push({ key: 'ema200', label: 'EMA (200)', txt: `EMA200 ${TV.data.formatPrice(ta.ema200[activeIdx], asset.decimals)}`, col: '#f97316' });
      if (state.overlays.sma20 && ta.sma20[activeIdx] !== null) legendItems.push({ key: 'sma20', label: 'SMA (20)', txt: `SMA20 ${TV.data.formatPrice(ta.sma20[activeIdx], asset.decimals)}`, col: c.sma20 });
      if (state.overlays.sma50 && ta.sma50[activeIdx] !== null) legendItems.push({ key: 'sma50', label: 'SMA (50)', txt: `SMA50 ${TV.data.formatPrice(ta.sma50[activeIdx], asset.decimals)}`, col: c.sma50 });
      if (state.overlays.sma200 && ta.sma200?.[activeIdx] !== null) legendItems.push({ key: 'sma200', label: 'SMA (200)', txt: `SMA200 ${TV.data.formatPrice(ta.sma200[activeIdx], asset.decimals)}`, col: '#e11d48' });
      if (state.overlays.vwap && ta.vwapArr?.[activeIdx] !== null) legendItems.push({ key: 'vwap', label: 'VWAP', txt: `VWAP ${TV.data.formatPrice(ta.vwapArr[activeIdx], asset.decimals)}`, col: '#14b8a6' });
      if (state.overlays.bb && ta.bb.upper[activeIdx] !== null) legendItems.push({ key: 'bb', label: 'Bollinger Bands', txt: `BB ${TV.data.formatPrice(ta.bb.upper[activeIdx], asset.decimals)}/${TV.data.formatPrice(ta.bb.lower[activeIdx], asset.decimals)}`, col: c.bb });
      if (state.overlays.keltner && ta.keltnerObj?.upper[activeIdx] !== null) legendItems.push({ key: 'keltner', label: 'Keltner Channels', txt: `KC ${TV.data.formatPrice(ta.keltnerObj.upper[activeIdx], asset.decimals)}`, col: '#38bdf8' });
      if (state.overlays.donchian && ta.donchianObj?.upper[activeIdx] !== null) legendItems.push({ key: 'donchian', label: 'Donchian Channels', txt: `DC ${TV.data.formatPrice(ta.donchianObj.upper[activeIdx], asset.decimals)}`, col: '#84cc16' });
      if (state.overlays.supertrend && ta.supertrendObj?.line[activeIdx] !== null) legendItems.push({ key: 'supertrend', label: 'Supertrend', txt: `ST ${TV.data.formatPrice(ta.supertrendObj.line[activeIdx], asset.decimals)}`, col: ta.supertrendObj.dir[activeIdx] === 1 ? '#22c55e' : '#ef4444' });
      if (state.overlays.ichimoku && ta.ichimokuObj?.tenkan[activeIdx] !== null) legendItems.push({ key: 'ichimoku', label: 'Ichimoku Cloud', txt: `ICHI ${TV.data.formatPrice(ta.ichimokuObj.tenkan[activeIdx], asset.decimals)}`, col: '#0ea5e9' });
      if (state.overlays.psar && ta.psarArr?.[activeIdx] !== null) legendItems.push({ key: 'psar', label: 'Parabolic SAR', txt: `SAR ${TV.data.formatPrice(ta.psarArr[activeIdx], asset.decimals)}`, col: '#f43f5e' });
      if (state.overlays.rsi && ta.rsiArr[activeIdx] !== null) legendItems.push({ key: 'rsi', label: 'RSI (14)', txt: `RSI(14) ${ta.rsiArr[activeIdx].toFixed(1)}`, col: c.rsiLine });
      if (state.overlays.macd && ta.macdObj.line[activeIdx] !== null) {
        const ml = ta.macdObj.line[activeIdx];
        legendItems.push({ key: 'macd', label: 'MACD (12,26,9)', txt: `MACD ${ml.toFixed(Math.abs(ml) < 0.01 ? 5 : 2)}`, col: c.macdLine });
      }
      if (legendItems.length) {
        ctx.save();
        ctx.font = 'bold 10.5px ' + getComputedStyle(document.documentElement).getPropertyValue('--font-mono');
        const isLightTheme = document.documentElement.getAttribute('data-theme') === 'light';
        let lx = m.padL + 6;
        const ly = m.padT + 14;
        const maxLegendX = w - m.padR - (opts.showIndicatorControls === false ? 10 : 190);
        for (const item of legendItems) {
          const tw = ctx.measureText(item.txt).width + 20;
          if (lx + tw > maxLegendX) break;
          const isHovered = state.hoverX !== null && state.hoverY !== null && state.hoverX >= lx - 2 && state.hoverX <= lx - 2 + tw && state.hoverY >= ly - 10 && state.hoverY <= ly + 5;
          ctx.fillStyle = isHovered
            ? (isLightTheme ? 'rgba(254,226,226,0.95)' : 'rgba(69,10,10,0.88)')
            : (isLightTheme ? 'rgba(255,255,255,0.86)' : 'rgba(8,11,18,0.78)');
          ctx.fillRect(lx - 2, ly - 10, tw, 15);
          if (isHovered) {
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 1;
            ctx.strokeRect(lx - 2, ly - 10, tw, 15);
          }
          ctx.fillStyle = item.col;
          ctx.textAlign = 'left';
          ctx.fillText(item.txt, lx + 3, ly);
          ctx.fillStyle = isHovered ? '#ef4444' : 'rgba(148,163,184,0.7)';
          ctx.fillText('×', lx + tw - 12, ly);
          state._indHits = state._indHits || [];
          state._indHits.push({ key: item.key, label: item.label, col: item.col, valText: item.txt, x: lx - 2, y: ly - 10, w: tw, h: 15 });
          lx += tw + 5;
        }
        ctx.restore();
      }

      if (state.onHudUpdate && hoverCandle) {
        state.onHudUpdate(hoverCandle, asset, ta.snapshot);
      }
      if (typeof syncDrawSelBar === 'function') syncDrawSelBar();
    }

    function drawSeries(ctx, arr, start, end, xFor, yFor, color, lw, dash) {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = lw || 1.4;
      if (dash && dash.length) ctx.setLineDash(dash);
      ctx.beginPath();
      let started = false;
      for (let i = start; i < end; i++) {
        const val = arr[i];
        if (val === null || val === undefined || isNaN(val)) continue;
        const x = xFor(i);
        const y = yFor(val);
        if (!started) { ctx.moveTo(x, y); started = true; } else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
    }

    function drawLevel(ctx, y, x1, x2, color, label, bold) {
      ctx.save();
      const isLight = document.documentElement.getAttribute('data-theme') === 'light';
      ctx.strokeStyle = color;
      ctx.lineWidth = bold ? 1.5 : 1.1;
      ctx.setLineDash(bold ? [5, 3] : [4, 4]);
      ctx.beginPath();
      ctx.moveTo(x1, y);
      ctx.lineTo(x2, y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = (bold ? 'bold ' : '') + '10px ' + getComputedStyle(document.documentElement).getPropertyValue('--font-mono');
      const tw = ctx.measureText(label).width + 8;
      ctx.fillStyle = isLight ? 'rgba(255,255,255,0.9)' : 'rgba(8,11,18,0.84)';
      ctx.fillRect(x2 - tw - 4, y - 13, tw, 13);
      ctx.fillStyle = color;
      ctx.textAlign = 'right';
      ctx.fillText(label, x2 - 8, y - 3);
      ctx.restore();
    }

    function drawRsiPanel(ctx, rsiArr, start, end, xFor, top, height, left, width, axisX, c) {
      ctx.fillStyle = 'rgba(148,163,184,0.03)';
      ctx.fillRect(left, top, width, height);
      ctx.strokeStyle = c.border;
      ctx.strokeRect(left, top, width, height);

      const yR = (v) => top + (1 - v / 100) * (height - 4) + 2;
      ctx.fillStyle = 'rgba(239,68,68,0.08)';
      ctx.fillRect(left, yR(100), width, yR(70) - yR(100));
      ctx.fillStyle = 'rgba(16,185,129,0.08)';
      ctx.fillRect(left, yR(30), width, yR(0) - yR(30));

      [70, 50, 30].forEach((lv) => {
        ctx.strokeStyle = lv === 50 ? c.grid : c.border;
        ctx.setLineDash([2, 3]);
        ctx.beginPath();
        ctx.moveTo(left, yR(lv));
        ctx.lineTo(left + width, yR(lv));
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = c.axisText;
        ctx.textAlign = 'left';
        ctx.font = '10px ' + getComputedStyle(document.documentElement).getPropertyValue('--font-mono');
        ctx.fillText(String(lv), axisX + 6, yR(lv) + 3);
      });

      ctx.save();
      ctx.beginPath();
      ctx.rect(left, top, width, height);
      ctx.clip();
      ctx.strokeStyle = c.rsiLine;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      let st = false;
      for (let i = start; i < end; i++) {
        if (rsiArr[i] === null) continue;
        const x = xFor(i), y = yR(rsiArr[i]);
        if (!st) { ctx.moveTo(x, y); st = true; } else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.restore();
      const latest = rsiArr[end - 1];
      ctx.fillStyle = c.rsiLine;
      ctx.textAlign = 'left';
      ctx.font = 'bold 10.5px ' + getComputedStyle(document.documentElement).getPropertyValue('--font-mono');
      ctx.fillText(`RSI(14) ${latest !== null ? latest.toFixed(1) : '—'}`, left + 6, top + 12);
    }

    function drawMacdPanel(ctx, macdObj, start, end, xFor, top, height, left, width, axisX, bodyW, c) {
      ctx.fillStyle = 'rgba(148,163,184,0.03)';
      ctx.fillRect(left, top, width, height);
      ctx.strokeStyle = c.border;
      ctx.strokeRect(left, top, width, height);
      ctx.save();
      ctx.beginPath();
      ctx.rect(left, top, width, height);
      ctx.clip();

      let maxAbs = 0.0001;
      for (let i = start; i < end; i++) {
        if (macdObj.line[i] !== null) maxAbs = Math.max(maxAbs, Math.abs(macdObj.line[i]));
        if (macdObj.signal[i] !== null) maxAbs = Math.max(maxAbs, Math.abs(macdObj.signal[i]));
        if (macdObj.hist[i] !== null) maxAbs = Math.max(maxAbs, Math.abs(macdObj.hist[i]));
      }
      maxAbs *= 1.15;
      const midY = top + height / 2;
      const yM = (v) => midY - (v / maxAbs) * (height * 0.44);

      ctx.strokeStyle = c.grid;
      ctx.beginPath();
      ctx.moveTo(left, midY);
      ctx.lineTo(left + width, midY);
      ctx.stroke();

      for (let i = start; i < end; i++) {
        const hv = macdObj.hist[i];
        if (hv === null) continue;
        const x = xFor(i);
        const y = yM(hv);
        ctx.fillStyle = hv >= 0 ? c.bullSoft : c.bearSoft;
        ctx.fillRect(x - bodyW / 2, Math.min(midY, y), bodyW, Math.max(1, Math.abs(y - midY)));
      }
      drawSeries(ctx, macdObj.line, start, end, xFor, yM, c.macdLine, 1.3);
      drawSeries(ctx, macdObj.signal, start, end, xFor, yM, c.macdSig, 1.3);
      ctx.restore();

      const ll = macdObj.line[end - 1];
      const ls = macdObj.signal[end - 1];
      const lh = macdObj.hist[end - 1];
      const fmtM = (v) => (v !== null && v !== undefined && isFinite(v)) ? v.toFixed(Math.abs(v) < 0.01 ? 5 : 2) : '—';
      ctx.fillStyle = c.macdLine;
      ctx.textAlign = 'left';
      ctx.font = 'bold 10.5px ' + getComputedStyle(document.documentElement).getPropertyValue('--font-mono');
      ctx.fillText(`MACD(12,26,9) ${fmtM(ll)} · Sig ${fmtM(ls)} · Hist ${fmtM(lh)}`, left + 6, top + 12);
    }

    function drawOscPanel(ctx, seriesList, start, end, xFor, top, height, left, width, axisX, c, opts) {
      ctx.fillStyle = c.bg;
      ctx.fillRect(left, top, width, height);
      ctx.strokeStyle = c.border;
      ctx.lineWidth = 1;
      ctx.strokeRect(left, top, width, height);

      let min = opts.min !== undefined ? opts.min : Infinity;
      let max = opts.max !== undefined ? opts.max : -Infinity;
      if (opts.min === undefined || opts.max === undefined) {
        seriesList.forEach((s) => {
          for (let i = start; i < end; i++) {
            const v = s.arr[i];
            if (v !== null && v !== undefined && isFinite(v)) {
              if (v < min) min = v;
              if (v > max) max = v;
            }
          }
        });
        if (!isFinite(min) || !isFinite(max) || max === min) { min = 0; max = 1; }
        const pad = (max - min) * 0.1;
        min -= pad; max += pad;
      }
      const yO = (v) => top + (1 - (v - min) / Math.max(1e-9, max - min)) * height;

      ctx.font = '9.5px ' + getComputedStyle(document.documentElement).getPropertyValue('--font-mono');
      ctx.textAlign = 'left';
      ctx.fillStyle = c.axisText;
      if (Array.isArray(opts.bands)) {
        opts.bands.forEach((bv) => {
          const by = yO(bv);
          if (by < top + 2 || by > top + height - 2) return;
          ctx.strokeStyle = c.grid;
          ctx.setLineDash([3, 3]);
          ctx.beginPath(); ctx.moveTo(left, by); ctx.lineTo(left + width, by); ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillText(String(bv), axisX + 6, by + 3);
        });
      } else {
        ctx.fillText(opts.compact ? TV.data.formatCompact(max) : max.toFixed(Math.abs(max) < 1 ? 4 : 1), axisX + 6, top + 10);
        ctx.fillText(opts.compact ? TV.data.formatCompact(min) : min.toFixed(Math.abs(min) < 1 ? 4 : 1), axisX + 6, top + height - 3);
      }
      ctx.save();
      ctx.beginPath();
      ctx.rect(left, top, width, height);
      ctx.clip();
      seriesList.forEach((s) => drawSeries(ctx, s.arr, start, end, xFor, yO, s.col, 1.35));
      ctx.restore();
      ctx.fillStyle = seriesList[0] ? seriesList[0].col : c.axisText;
      ctx.font = 'bold 10px ' + getComputedStyle(document.documentElement).getPropertyValue('--font-mono');
      ctx.fillText(opts.label || '', left + 6, top + 12);
    }

    // Event bindings
    function getPos(e) {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }

    function isOnPriceAxis(p) {
      if (!state._map) return false;
      const { w, m } = state._map;
      return p.x >= w - m.padR && p.x <= w && p.y >= m.padT && p.y <= m.padT + m.mainH;
    }

    function resetAutoScale() {
      state.autoScale = true;
      state.manualScaleMin = null;
      state.manualScaleMax = null;
      updateZoomLabel();
      draw();
    }

    function zoomPriceScale(factor, anchorPrice) {
      if (!state._map) return;
      const curMin = state.autoScale ? state._map.pMin : (state.manualScaleMin ?? state._map.pMin);
      const curMax = state.autoScale ? state._map.pMax : (state.manualScaleMax ?? state._map.pMax);
      const span = Math.max(1e-9, curMax - curMin);
      const nextSpan = Math.max(span * 0.05, Math.min(span * 25, span * factor));
      const anchor = isFinite(anchorPrice) ? anchorPrice : (curMin + curMax) / 2;
      const ratio = (anchor - curMin) / span;
      state.autoScale = false;
      state.manualScaleMin = anchor - nextSpan * ratio;
      state.manualScaleMax = anchor + nextSpan * (1 - ratio);
      updateZoomLabel();
      draw();
    }

    function distToSegment(px, py, x1, y1, x2, y2) {
      const dx = x2 - x1, dy = y2 - y1;
      const lenSq = dx * dx + dy * dy;
      if (lenSq === 0) return Math.hypot(px - x1, py - y1);
      const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
      return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
    }

    function hitTestDrawing(p) {
      if (!state._map) return null;
      const { xFor, yFor, m, w } = state._map;
      const list = getCustomLines();
      // Check selected object's handles first for crisp resize/reshape
      if (state.selectedDrawIdx >= 0 && list[state.selectedDrawIdx] && !list[state.selectedDrawIdx].hidden) {
        const ln = list[state.selectedDrawIdx];
        const tool = ln.tool || 'trendline';
        const d1 = Math.hypot(p.x - xFor(ln.i1), p.y - yFor(ln.p1));
        if (tool !== 'hline' && d1 <= 10) return { idx: state.selectedDrawIdx, part: 'p1' };
        if (!['hline', 'ray', 'text', 'icon'].includes(tool)) {
          const d2 = Math.hypot(p.x - xFor(ln.i2), p.y - yFor(ln.p2));
          if (d2 <= 10) return { idx: state.selectedDrawIdx, part: 'p2' };
        }
      }
      for (let idx = list.length - 1; idx >= 0; idx--) {
        const ln = list[idx];
        if (ln.hidden) continue;
        const tool = ln.tool || 'trendline';
        const x1 = xFor(ln.i1), y1 = yFor(ln.p1), x2 = xFor(ln.i2), y2 = yFor(ln.p2);
        if (tool === 'hline' && Math.abs(p.y - y1) <= 7 && p.x >= m.padL && p.x <= w - m.padR) return { idx, part: 'body' };
        if (tool === 'ray' && Math.abs(p.y - y1) <= 7 && p.x >= x1 - 6 && p.x <= w - m.padR) return { idx, part: 'body' };
        if (tool === 'text' && p.x >= x1 - 8 && p.x <= x1 + Math.max(48, (ln.text || 'Note').length * 7 + 16) && p.y >= y1 - 16 && p.y <= y1 + 8) return { idx, part: 'body' };
        if (tool === 'icon' && Math.hypot(p.x - x1, p.y - y1) <= 15) return { idx, part: 'body' };
        if (['box', 'ruler', 'fib', 'ellipse', 'triangle'].includes(tool)) {
          const minX = Math.min(x1, x2) - 6, maxX = Math.max(x1, x2, minX + 40) + 6;
          const minY = Math.min(y1, y2) - 6, maxY = Math.max(y1, y2) + 6;
          if (p.x >= minX && p.x <= maxX && p.y >= minY && p.y <= maxY) return { idx, part: 'body' };
        } else if (distToSegment(p.x, p.y, x1, y1, x2, y2) <= 8) {
          return { idx, part: 'body' };
        }
      }
      return null;
    }

    // Hit-test active indicator legend pills, panel headers, and plotted indicator lines
    function hitTestIndicator(p) {
      const hits = state._indHits || [];
      for (let i = hits.length - 1; i >= 0; i--) {
        const hb = hits[i];
        if (p.x >= hb.x && p.x <= hb.x + hb.w && p.y >= hb.y && p.y <= hb.y + hb.h) {
          return hb;
        }
      }
      if (!state._map) return null;
      const { ta, idxForX, yFor, m, w } = state._map;
      if (p.x < m.padL || p.x > w - m.padR || p.y < m.padT || p.y > m.padT + m.mainH) return null;
      const barIdx = idxForX(p.x);
      const c = themeColors();
      const lineChecks = [
        ['ema20', 'EMA (20)', c.ema20, ta.ema20],
        ['ema50', 'EMA (50)', c.ema50, ta.ema50],
        ['sma20', 'SMA (20)', c.sma20, ta.sma20],
        ['sma50', 'SMA (50)', c.sma50, ta.sma50],
        ['bb', 'Bollinger Bands (Upper)', c.bb, ta.bb.upper],
        ['bb', 'Bollinger Bands (Lower)', c.bb, ta.bb.lower]
      ];
      for (const [key, label, col, arr] of lineChecks) {
        if (!state.overlays[key]) continue;
        const val = arr && arr[barIdx];
        if (val !== null && val !== undefined && Math.abs(p.y - yFor(val)) <= 7) {
          return { key, label, col, valText: TV.data.formatPrice(val, TV.data.getAsset(state.symbol).decimals) };
        }
      }
      return null;
    }

    let indCtxMenu = null;
    function closeIndCtxMenu() {
      if (indCtxMenu && indCtxMenu.parentNode) indCtxMenu.remove();
      indCtxMenu = null;
    }
    function openIndCtxMenu(hit, p) {
      closeIndCtxMenu();
      const parent = canvas.parentElement;
      if (!parent) return;
      if (getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
      const menu = document.createElement('div');
      menu.className = 'ind-ctx-menu';
      menu.setAttribute('role', 'menu');
      const left = Math.max(8, Math.min((parent.clientWidth || 600) - 210, p.x + 8));
      const top = Math.max(8, Math.min((parent.clientHeight || 360) - 140, p.y + 8));
      menu.style.left = left + 'px';
      menu.style.top = top + 'px';
      const esc = TV.store.escapeHtml;
      menu.innerHTML = `
        <div class="ind-ctx-head">
          <span class="row" style="gap:6px"><span class="ci-dot" style="background:${hit.col}"></span>${esc(hit.label)}</span>
          <span class="mono text-muted" style="font-size:10px">${esc(hit.valText || '')}</span>
        </div>
        <button type="button" class="ind-ctx-btn danger" data-icm="remove">🗑 Remove Indicator</button>
        <button type="button" class="ind-ctx-btn" data-icm="remove-all">Hide All Indicators</button>
        <button type="button" class="ind-ctx-btn" data-icm="cancel">Cancel</button>
      `;
      menu.addEventListener('mousedown', (e) => e.stopPropagation());
      menu.querySelector('[data-icm="remove"]').onclick = () => {
        state.overlays[hit.key] = false;
        if (opts.showIndicatorControls !== false) saveOverlays(state.overlays);
        if (typeof syncIndBar === 'function') syncIndBar();
        if (typeof opts.onOverlayChange === 'function') opts.onOverlayChange(hit.key, false);
        closeLevelPopover();
        closeIndCtxMenu();
        if (TV.store && TV.store.toast) TV.store.toast(`Removed ${hit.label} from chart`, 'info');
        draw();
      };
      menu.querySelector('[data-icm="remove-all"]').onclick = () => {
        Object.keys(state.overlays).forEach((k) => {
          state.overlays[k] = false;
          if (typeof opts.onOverlayChange === 'function') opts.onOverlayChange(k, false);
        });
        if (opts.showIndicatorControls !== false) saveOverlays(state.overlays);
        if (typeof syncIndBar === 'function') syncIndBar();
        closeLevelPopover();
        closeIndCtxMenu();
        if (TV.store && TV.store.toast) TV.store.toast('Removed all indicators from chart', 'info');
        draw();
      };
      menu.querySelector('[data-icm="cancel"]').onclick = () => closeIndCtxMenu();
      parent.appendChild(menu);
      indCtxMenu = menu;
    }

    const onContextMenu = (e) => {
      const p = getPos(e);
      const indHit = hitTestIndicator(p);
      if (indHit) {
        e.preventDefault();
        openIndCtxMenu(indHit, p);
        return;
      }
      const drawHit = hitTestDrawing(p);
      if (drawHit) {
        e.preventDefault();
        state.selectedDrawIdx = drawHit.idx;
        if (typeof renderObjMgr === 'function') renderObjMgr();
        draw();
      }
    };

    const onMove = (e) => {
      const p = getPos(e);
      state.hoverX = p.x;
      state.hoverY = p.y;

      // Dragging an active SL / TP line vertically with direction-aware clamping (never crosses entry!)
      if (state.draggingLevel && state._map && state.levels) {
        let nextPrice = state._map.priceForY(p.y);
        const lv = state.levels;
        const assetObj = TV.data.getAsset(state.symbol);
        const step = (assetObj && assetObj.minTick) ? assetObj.minTick : Math.max(0.0001, (lv.entry || 1) * 0.0005);
        const isShortPos = String(lv.side || '').toUpperCase() === 'SHORT';
        state._clampWarn = false;
        if (lv.entry && isFinite(nextPrice) && nextPrice > 0) {
          if (state.draggingLevel === 'stopLoss') {
            if (!isShortPos && nextPrice >= lv.entry - step) { nextPrice = lv.entry - step; state._clampWarn = true; }
            if (isShortPos && nextPrice <= lv.entry + step) { nextPrice = lv.entry + step; state._clampWarn = true; }
          } else {
            if (!isShortPos && nextPrice <= lv.entry + step) { nextPrice = lv.entry + step; state._clampWarn = true; }
            if (isShortPos && nextPrice >= lv.entry - step) { nextPrice = lv.entry - step; state._clampWarn = true; }
          }
          state.levels = { ...state.levels, [state.draggingLevel]: Number(nextPrice.toFixed(assetObj ? assetObj.decimals : 2)) };
          canvas.style.cursor = 'ns-resize';
          scheduleDraw();
          return;
        }
      }

      // Direct canvas drag-to-move or reshape a selected drawing
      if (state.draggingDraw && state._map) {
        const d = state.draggingDraw;
        const lines = getCustomLines().slice();
        const ln = lines[d.idx];
        if (ln) {
          const di = state._map.idxForX(p.x) - state._map.idxForX(d.startX);
          const dp = state._map.priceForY(p.y) - state._map.priceForY(d.startY);
          const updated = { ...ln };
          if (d.part === 'p1') {
            updated.i1 = d.orig.i1 + di;
            updated.p1 = d.orig.p1 + dp;
          } else if (d.part === 'p2') {
            updated.i2 = d.orig.i2 + di;
            updated.p2 = d.orig.p2 + dp;
          } else {
            updated.i1 = d.orig.i1 + di;
            updated.p1 = d.orig.p1 + dp;
            updated.i2 = d.orig.i2 + di;
            updated.p2 = d.orig.p2 + dp;
          }
          lines[d.idx] = updated;
          TV.store.saveTrendlines(getTrendKey(), lines);
          draw();
          return;
        }
      }

      // Update cursor hint when hovering over the vertical price scale, SL/TP line, close pill, indicator, or drawn object
      if (!state.isScalingPrice && !state.isDragging && !state.draggingLevel) {
        const overLevel = (state._levelHits || []).some((lh) => p.x >= (state._map ? state._map.m.padL : 0) && p.x <= (state._map ? state._map.w - state._map.m.padR : 9999) && Math.abs(p.y - lh.y) <= 7);
        const overClose = state._closePill && p.x >= state._closePill.x && p.x <= state._closePill.x + state._closePill.w && p.y >= state._closePill.y && p.y <= state._closePill.y + state._closePill.h;
        if (overClose) canvas.style.cursor = 'pointer';
        else if (overLevel || isOnPriceAxis(p)) canvas.style.cursor = 'ns-resize';
        else if (state.drawMode) canvas.style.cursor = 'cell';
        else if (hitTestIndicator(p)) canvas.style.cursor = 'pointer';
        else if (hitTestDrawing(p)) canvas.style.cursor = 'move';
        else canvas.style.cursor = 'crosshair';
      }

      // Interactive vertical price-axis drag scaling (stretches/compresses candlesticks & wicks proportionally, rAF-throttled)
      if (state.isScalingPrice && state._map) {
        const dy = p.y - state.scaleStartY;
        const startSpan = Math.max(1e-9, state.scaleStartMax - state.scaleStartMin);
        const factor = Math.pow(1.008, dy); // drag up stretches candles taller; drag down compresses
        const nextSpan = Math.max(startSpan * 0.08, Math.min(startSpan * 20, startSpan * factor));
        const mid = (state.scaleStartMin + state.scaleStartMax) / 2;
        state.autoScale = false;
        state.manualScaleMin = mid - nextSpan / 2;
        state.manualScaleMax = mid + nextSpan / 2;
        updateZoomLabel();
        scheduleDraw();
        return;
      }

      if (state.isDragging && state._map && !state.drawMode) {
        const dx = p.x - state.dragStartX;
        const candlesPerPx = (state._map.totalSlots || state._map.count) / Math.max(1, state._map.m.innerW);
        state.rightOffset = state.dragStartOffset + dx * candlesPerPx;
        if (Math.abs(dx) > 3) followLive = false;
        const nowTs = performance.now();
        const dt = Math.max(4, nowTs - lastPanTs);
        const instantVel = ((p.x - lastPanX) * candlesPerPx) * (16.667 / dt);
        panVel = panVel * 0.45 + Math.max(-14, Math.min(14, instantVel)) * 0.55;
        lastPanX = p.x;
        lastPanTs = nowTs;

        // Vertical pan when dragging in manual price-scale mode (or holding Shift)
        if (e.shiftKey || !state.autoScale) {
          const dy = p.y - state.dragStartY;
          const span = Math.max(1e-9, state.dragStartScaleMax - state.dragStartScaleMin);
          const priceShift = (dy / Math.max(1, state._map.m.mainH)) * span;
          if (Math.abs(dy) > 2 || !state.autoScale) {
            state.autoScale = false;
            state.manualScaleMin = state.dragStartScaleMin + priceShift;
            state.manualScaleMax = state.dragStartScaleMax + priceShift;
            updateZoomLabel();
          }
        }
      }
      scheduleDraw();
    };

    const onDown = (e) => {
      const p = getPos(e);
      // Clickable on-chart "×" remove button on an individual SL / TP handle (clears level without closing position)
      const rmHit = (state._levelRemoveHits || []).find((rh) => p.x >= rh.x && p.x <= rh.x + rh.w && p.y >= rh.y && p.y <= rh.y + rh.h);
      if (rmHit && state.onLevelChange) {
        state.levels = { ...state.levels, [rmHit.key]: null };
        state.onLevelChange(rmHit.key, null);
        draw();
        return;
      }
      // Clickable "+" button on the entry tag opens contextual click-to-add SL/TP popover
      if (state._entryTagHit && state.onLevelChange && p.x >= state._entryTagHit.x && p.x <= state._entryTagHit.x + state._entryTagHit.w && p.y >= state._entryTagHit.y && p.y <= state._entryTagHit.y + state._entryTagHit.h) {
        openLevelPopover(state._entryTagHit);
        return;
      }
      // Clickable on-chart "✕ Close Trade" chip liquidates linked active position immediately
      if (state._closePill && state.onClosePosition && p.x >= state._closePill.x && p.x <= state._closePill.x + state._closePill.w && p.y >= state._closePill.y && p.y <= state._closePill.y + state._closePill.h) {
        state.onClosePosition(state.symbol);
        return;
      }
      // Pressing on an active SL / TP line initiates smooth vertical drag-to-modify
      if (state.onLevelChange && state._map && (state._levelHits || []).length && p.x < state._map.w - state._map.m.padR) {
        const nearLvl = state._levelHits.find((lh) => Math.abs(p.y - lh.y) <= 8);
        if (nearLvl) {
          stopInertia();
          state.draggingLevel = nearLvl.key;
          canvas.style.cursor = 'ns-resize';
          if (e.pointerId !== undefined && canvas.setPointerCapture) {
            try { canvas.setPointerCapture(e.pointerId); state._capPtrId = e.pointerId; } catch (_) {}
          }
          return;
        }
      }
      // Clickable on-canvas AUTO reset pill when manual price scale is active
      if (state._autoPill && p.x >= state._autoPill.x && p.x <= state._autoPill.x + state._autoPill.w && p.y >= state._autoPill.y && p.y <= state._autoPill.y + state._autoPill.h) {
        resetAutoScale();
        return;
      }
      // Pressing on the right price axis initiates vertical price-scale zoom with pointer capture
      if (isOnPriceAxis(p) && state._map) {
        state.isScalingPrice = true;
        state.scaleStartY = p.y;
        state.scaleStartMin = state._map.pMin;
        state.scaleStartMax = state._map.pMax;
        canvas.style.cursor = 'ns-resize';
        if (e.pointerId !== undefined && canvas.setPointerCapture) {
          try { canvas.setPointerCapture(e.pointerId); state._capPtrId = e.pointerId; } catch (_) {}
        }
        return;
      }
      const tool = state.drawTool || (state.drawMode ? 'trendline' : 'cursor');
      if (state.drawMode && state._map && tool !== 'cursor') {
        const i = state._map.idxForX(p.x);
        const price = state._map.priceForY(p.y);
        // 1-click tools (Horizontal Level, Ray, Text Annotation, Icon Marker)
        if (tool === 'hline' || tool === 'ray') {
          const lines = getCustomLines().slice();
          lines.push({ tool, i1: i, p1: price, i2: i, p2: price });
          TV.store.saveTrendlines(getTrendKey(), lines);
          state.selectedDrawIdx = lines.length - 1;
          state.pendingPoint = null;
          if (state.onDrawComplete) state.onDrawComplete(lines.length, tool);
          if (typeof renderObjMgr === 'function') renderObjMgr();
          draw();
          return;
        }
        if (tool === 'text') {
          const note = window.prompt('Enter chart annotation text:', 'Key Zone');
          if (note && note.trim()) {
            const lines = getCustomLines().slice();
            lines.push({ tool: 'text', i1: i, p1: price, i2: i, p2: price, text: note.trim().slice(0, 48) });
            TV.store.saveTrendlines(getTrendKey(), lines);
            state.selectedDrawIdx = lines.length - 1;
            if (state.onDrawComplete) state.onDrawComplete(lines.length, tool);
            if (typeof renderObjMgr === 'function') renderObjMgr();
          }
          state.pendingPoint = null;
          draw();
          return;
        }
        if (tool === 'icon') {
          const lines = getCustomLines().slice();
          lines.push({ tool: 'icon', i1: i, p1: price, i2: i, p2: price, icon: state.selectedIcon || '🚀' });
          TV.store.saveTrendlines(getTrendKey(), lines);
          state.selectedDrawIdx = lines.length - 1;
          state.pendingPoint = null;
          if (state.onDrawComplete) state.onDrawComplete(lines.length, tool);
          if (typeof renderObjMgr === 'function') renderObjMgr();
          draw();
          return;
        }
        // 2-click tools (Trendline, Box, Ellipse, Triangle, Fibonacci, Ruler)
        if (!state.pendingPoint) {
          state.pendingPoint = { i, p: price };
        } else {
          const lines = getCustomLines().slice();
          lines.push({ tool, i1: state.pendingPoint.i, p1: state.pendingPoint.p, i2: i, p2: price });
          TV.store.saveTrendlines(getTrendKey(), lines);
          state.selectedDrawIdx = lines.length - 1;
          state.pendingPoint = null;
          if (state.onDrawComplete) state.onDrawComplete(lines.length, tool);
          if (typeof renderObjMgr === 'function') renderObjMgr();
        }
        draw();
        return;
      }

      // Indicator legend pills open Remove menu immediately; plotted indicator lines only open on a short click (<4px)
      // so dragging across EMA/SMA/BB curves always pans the chart smoothly!
      closeLevelPopover();
      closeIndCtxMenu();
      const indHit = hitTestIndicator(p);
      const isLegendPill = indHit && (state._indHits || []).some((hb) => p.x >= hb.x && p.x <= hb.x + hb.w && p.y >= hb.y && p.y <= hb.y + hb.h);
      if (isLegendPill) {
        openIndCtxMenu(indHit, p);
        return;
      }
      state._pendingIndHit = indHit ? { hit: indHit, p } : null;

      // Select / drag an existing drawing object when in cursor mode
      const hit = hitTestDrawing(p);
      if (hit) {
        const lines = getCustomLines();
        state.selectedDrawIdx = hit.idx;
        state.draggingDraw = { idx: hit.idx, part: hit.part, startX: p.x, startY: p.y, orig: { ...lines[hit.idx] } };
        if (typeof renderObjMgr === 'function') renderObjMgr();
        draw();
        return;
      }
      if (state.selectedDrawIdx !== -1) {
        state.selectedDrawIdx = -1;
        if (typeof renderObjMgr === 'function') renderObjMgr();
      }
      stopInertia();
      state.isDragging = true;
      state.dragStartX = p.x;
      state.dragStartY = p.y;
      lastPanX = p.x;
      lastPanTs = performance.now();
      state.dragStartOffset = state.rightOffset;
      if (state._map) {
        state.dragStartScaleMin = state._map.pMin;
        state.dragStartScaleMax = state._map.pMax;
      }
    };

    const onUp = (e) => {
      if (state._capPtrId !== undefined && state._capPtrId !== null && canvas.releasePointerCapture) {
        try { canvas.releasePointerCapture(state._capPtrId); } catch (_) {}
        state._capPtrId = null;
      }
      const wasPanning = state.isDragging && !state.drawMode;
      if (state.draggingLevel) {
        const draggedKey = state.draggingLevel;
        const draggedVal = state.levels ? state.levels[draggedKey] : null;
        state.draggingLevel = null;
        state._clampWarn = false;
        if (state.onLevelChange && draggedVal !== null && isFinite(draggedVal)) {
          state.onLevelChange(draggedKey, draggedVal);
        }
        draw();
        return;
      }
      const movedDist = wasPanning ? Math.hypot((e ? getPos(e).x : lastPanX) - state.dragStartX, (e ? getPos(e).y : state.dragStartY) - state.dragStartY) : 999;
      state.isDragging = false;
      state.isScalingPrice = false;
      if (state._pendingIndHit) {
        const pending = state._pendingIndHit;
        state._pendingIndHit = null;
        if (wasPanning && movedDist < 4) {
          openIndCtxMenu(pending.hit, pending.p);
          panVel = 0;
          return;
        }
      }
      if (state.draggingDraw) {
        state.draggingDraw = null;
        if (typeof renderObjMgr === 'function') renderObjMgr();
      }
      if (wasPanning && Math.abs(panVel) >= 0.12 && (performance.now() - lastPanTs) < 120) {
        startInertia();
      } else {
        panVel = 0;
      }
    };

    const onTouchStart = (e) => {
      if (!e.touches.length) return;
      stopInertia();
      const rect = canvas.getBoundingClientRect();
      if (e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        pinchDist = Math.hypot(dx, dy);
        pinchAnchorX = ((e.touches[0].clientX + e.touches[1].clientX) / 2) - rect.left;
        state.isDragging = false;
        return;
      }
      if (e.touches.length === 1 && !state.drawMode) {
        const tx = e.touches[0].clientX - rect.left;
        const ty = e.touches[0].clientY - rect.top;
        state.isDragging = true;
        state.dragStartX = tx;
        state.dragStartY = ty;
        lastPanX = tx;
        lastPanTs = performance.now();
        state.dragStartOffset = state.rightOffset;
      }
    };

    const onTouchMove = (e) => {
      if (state.draggingLevel) {
        // Suspend chart pan/zoom while actively dragging an SL/TP handle on touch devices
        if (e.cancelable) e.preventDefault();
        return;
      }
      if (!e.touches.length) return;
      const rect = canvas.getBoundingClientRect();
      if (e.touches.length === 2 && pinchDist !== null) {
        e.preventDefault();
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const nextDist = Math.max(10, Math.hypot(dx, dy));
        const factor = pinchDist / nextDist;
        pinchDist = nextDist;
        applySmoothZoom(Math.max(0.85, Math.min(1.18, factor)), pinchAnchorX);
        return;
      }
      if (e.touches.length === 1 && state.isDragging && state._map && !state.drawMode) {
        e.preventDefault();
        const tx = e.touches[0].clientX - rect.left;
        const candlesPerPx = (state._map.totalSlots || state._map.count) / Math.max(1, state._map.m.innerW);
        state.rightOffset = state.dragStartOffset + (tx - state.dragStartX) * candlesPerPx;
        if (Math.abs(tx - state.dragStartX) > 3) followLive = false;
        const nowTs = performance.now();
        const dt = Math.max(4, nowTs - lastPanTs);
        panVel = panVel * 0.45 + Math.max(-14, Math.min(14, ((tx - lastPanX) * candlesPerPx) * (16.667 / dt))) * 0.55;
        lastPanX = tx;
        lastPanTs = nowTs;
        scheduleDraw();
      }
    };

    const onTouchEnd = () => {
      pinchDist = null;
      if (state.isDragging) {
        state.isDragging = false;
        if (Math.abs(panVel) >= 0.12 && (performance.now() - lastPanTs) < 120) startInertia();
        else panVel = 0;
      }
    };
    const onLeave = () => { state.hoverX = null; state.hoverY = null; state.isDragging = false; state.isScalingPrice = false; state.draggingDraw = null; draw(); };
    // Contextual Click-to-Add SL/TP popover anchored to the entry price tag
    let levelPopEl = null;
    function closeLevelPopover() {
      if (levelPopEl && levelPopEl.parentNode) levelPopEl.remove();
      levelPopEl = null;
    }
    function openLevelPopover(anchor) {
      closeLevelPopover();
      const parent = canvas.parentElement;
      if (!parent || !state.levels || !state.levels.entry) return;
      const lv = state.levels;
      const isShort = String(lv.side || '').toUpperCase() === 'SHORT';
      const entry = lv.entry;
      const aObj = TV.data.getAsset(state.symbol);
      const dec = aObj ? aObj.decimals : 2;
      const risk = Math.max((aObj && aObj.minTick) || 0.01, entry * 0.02);
      const pop = document.createElement('div');
      pop.className = 'ind-ctx-menu';
      pop.style.left = Math.max(8, Math.min(parent.clientWidth - 190, anchor.anchorX - 120)) + 'px';
      pop.style.top = Math.max(8, anchor.anchorY) + 'px';
      pop.style.zIndex = '24';
      pop.style.minWidth = '175px';
      const items = [
        { k: 'stopLoss', lbl: 'Add Stop Loss (SL)', val: Number((isShort ? entry + risk : entry - risk).toFixed(dec)), col: '#ef4444', exists: Boolean(lv.stopLoss) },
        { k: 'tp1', lbl: 'Add TP1 (1.5R)', val: Number((isShort ? entry - risk * 1.5 : entry + risk * 1.5).toFixed(dec)), col: '#10b981', exists: Boolean(lv.tp1) },
        { k: 'tp2', lbl: 'Add TP2 (2.5R)', val: Number((isShort ? entry - risk * 2.5 : entry + risk * 2.5).toFixed(dec)), col: '#14b8a6', exists: Boolean(lv.tp2) },
        { k: 'tp3', lbl: 'Add TP3 (3.5R)', val: Number((isShort ? entry - risk * 3.5 : entry + risk * 3.5).toFixed(dec)), col: '#06b6d4', exists: Boolean(lv.tp3) }
      ].filter((it) => !it.exists);
      if (!items.length) {
        pop.innerHTML = `<div class="icm-head">All SL / TP1–TP3 Active</div><div class="text-muted" style="font-size:11px;padding:6px 8px">Drag lines vertically or click × on any handle to clear.</div>`;
      } else {
        pop.innerHTML = `<div class="icm-head">${isShort ? 'SHORT' : 'LONG'} Quick Levels</div>` +
          items.map((it) => `<button type="button" class="icm-btn" data-add-lv="${it.k}" data-add-val="${it.val}" style="color:${it.col}">${it.lbl} <span class="mono" style="margin-left:auto;opacity:.85">${TV.data.formatPrice(it.val, dec)}</span></button>`).join('');
      }
      pop.addEventListener('mousedown', (ev) => ev.stopPropagation());
      pop.querySelectorAll('[data-add-lv]').forEach((b) => {
        b.onclick = () => {
          const k = b.dataset.addLv, val = Number(b.dataset.addVal);
          state.levels = { ...state.levels, [k]: val };
          if (state.onLevelChange) state.onLevelChange(k, val);
          closeLevelPopover();
          draw();
        };
      });
      parent.appendChild(pop);
      levelPopEl = pop;
      const escClose = (ev) => { if (ev.key === 'Escape') { closeLevelPopover(); window.removeEventListener('keydown', escClose); } };
      window.addEventListener('keydown', escClose);
    }

    const onKeyDown = (e) => {
      if ((e.key === 'Delete' || e.key === 'Backspace') && state.selectedDrawIdx >= 0) {
        const tag = (document.activeElement && document.activeElement.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
        e.preventDefault();
        deleteSelectedDrawing();
      }
    };

    function deleteSelectedDrawing() {
      const lines = getCustomLines().slice();
      if (state.selectedDrawIdx < 0 || !lines[state.selectedDrawIdx]) return;
      lines.splice(state.selectedDrawIdx, 1);
      TV.store.saveTrendlines(getTrendKey(), lines);
      state.selectedDrawIdx = -1;
      if (typeof renderObjMgr === 'function') renderObjMgr();
      if (TV.store && TV.store.toast) TV.store.toast('Deleted selected drawing', 'info');
      draw();
    }

    // Floating Selection Toolbar (works on EVERY chart including #technical!)
    let drawSelBar = null;
    const SEL_LABELS = {
      trendline: 'Trend Line', hline: 'H-Level', ray: 'Ray', fib: 'Fibonacci',
      box: 'Rectangle', ellipse: 'Ellipse', triangle: 'Triangle', ruler: 'Ruler',
      text: 'Text Note', icon: 'Icon'
    };
    const SEL_COLORS = {
      trendline: '#22d3ee', hline: '#f59e0b', ray: '#38bdf8', fib: '#fbbf24',
      box: '#3b82f6', ellipse: '#a78bfa', triangle: '#06b6d4', ruler: '#10b981',
      text: '#38bdf8', icon: '#fbbf24'
    };
    function ensureDrawSelBar() {
      const parent = canvas.parentElement;
      if (!parent) return null;
      if (drawSelBar && parent.contains(drawSelBar)) return drawSelBar;
      if (getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
      const old = parent.querySelector('.draw-sel-bar');
      if (old) old.remove();
      const bar = document.createElement('div');
      bar.className = 'draw-sel-bar';
      bar.setAttribute('role', 'toolbar');
      bar.setAttribute('aria-label', 'Selected drawing actions');
      bar.style.display = 'none';
      bar.addEventListener('mousedown', (e) => e.stopPropagation());
      bar.addEventListener('wheel', (e) => e.stopPropagation());
      parent.appendChild(bar);
      drawSelBar = bar;
      return bar;
    }
    function syncDrawSelBar() {
      const bar = ensureDrawSelBar();
      if (!bar || !state._map) return;
      const list = getCustomLines();
      const idx = state.selectedDrawIdx;
      const ln = idx >= 0 ? list[idx] : null;
      if (!ln || ln.hidden) {
        bar.style.display = 'none';
        return;
      }
      const tool = ln.tool || 'trendline';
      const col = ln.color || SEL_COLORS[tool] || '#22d3ee';
      const { xFor, yFor, m, w } = state._map;
      const ax = tool === 'hline' ? m.padL + m.innerW * 0.45 : (['ray', 'text', 'icon'].includes(tool) ? xFor(ln.i1) : (xFor(ln.i1) + xFor(ln.i2)) / 2);
      const ay = tool === 'hline' ? yFor(ln.p1) : (['ray', 'text', 'icon'].includes(tool) ? yFor(ln.p1) : Math.min(yFor(ln.p1), yFor(ln.p2)));
      const leftPx = Math.max(m.padL + 4, Math.min(w - m.padR - 230, ax - 110));
      const topPx = ay > m.padT + 46 ? ay - 42 : Math.min(m.padT + m.mainH - 36, ay + 18);
      bar.style.left = leftPx + 'px';
      bar.style.top = Math.max(8, topPx) + 'px';
      bar.style.display = 'inline-flex';
      const esc = TV.store.escapeHtml;
      if (bar.dataset.selKey !== `${idx}_${tool}_${ln.color || ''}_${ln.lineWidth || ''}_${ln.text || ''}`) {
        bar.dataset.selKey = `${idx}_${tool}_${ln.color || ''}_${ln.lineWidth || ''}_${ln.text || ''}`;
        bar.innerHTML = `
          <span class="dsb-label">${esc(SEL_LABELS[tool] || tool)}</span>
          <input type="color" class="dsb-color" data-dsb="col" value="${col}" title="Change color" />
          ${!['text', 'icon'].includes(tool) ? `<button type="button" class="dsb-btn" data-dsb="lw" title="Cycle line width">${ln.lineWidth || 2}px</button>` : ''}
          ${tool === 'text' ? `<button type="button" class="dsb-btn" data-dsb="edit" title="Edit text">✎ Edit</button>` : ''}
          <button type="button" class="dsb-btn dsb-del" data-dsb="del" title="Delete selected drawing (Delete / Backspace)" aria-label="Delete drawing">${TV.icon('trash', 12)} Delete</button>
          <button type="button" class="dsb-btn" data-dsb="close" title="Deselect" aria-label="Deselect">✕</button>
        `;
        bar.querySelector('[data-dsb="col"]').oninput = (ev) => {
          const lines = getCustomLines().slice();
          if (!lines[idx]) return;
          lines[idx] = { ...lines[idx], color: ev.target.value };
          TV.store.saveTrendlines(getTrendKey(), lines);
          if (typeof renderObjMgr === 'function') renderObjMgr();
          draw();
        };
        const lwBtn = bar.querySelector('[data-dsb="lw"]');
        if (lwBtn) lwBtn.onclick = () => {
          const lines = getCustomLines().slice();
          if (!lines[idx]) return;
          lines[idx] = { ...lines[idx], lineWidth: ((Number(lines[idx].lineWidth) || 2) % 4) + 1 };
          TV.store.saveTrendlines(getTrendKey(), lines);
          if (typeof renderObjMgr === 'function') renderObjMgr();
          draw();
        };
        const editBtn = bar.querySelector('[data-dsb="edit"]');
        if (editBtn) editBtn.onclick = () => {
          const lines = getCustomLines().slice();
          if (!lines[idx]) return;
          const nextTxt = window.prompt('Edit annotation text:', lines[idx].text || '');
          if (nextTxt !== null && nextTxt.trim()) {
            lines[idx] = { ...lines[idx], text: nextTxt.trim().slice(0, 48) };
            TV.store.saveTrendlines(getTrendKey(), lines);
            if (typeof renderObjMgr === 'function') renderObjMgr();
            draw();
          }
        };
        bar.querySelector('[data-dsb="del"]').onclick = () => deleteSelectedDrawing();
        bar.querySelector('[data-dsb="close"]').onclick = () => {
          state.selectedDrawIdx = -1;
          if (typeof renderObjMgr === 'function') renderObjMgr();
          draw();
        };
      }
    }
    const defaultVisible = state.visibleCount;

    function applySmoothZoom(factor, anchorX) {
      const candles = TV.data.getCandles(state.symbol, state.timeframe);
      const total = candles.length || 180;
      const oldCount = state.visibleCount;
      const maxZoomOut = Math.max(120, Math.min(Math.max(240, total), 500));
      const nextCount = Math.max(18, Math.min(maxZoomOut, Math.round(oldCount * factor)));
      if (nextCount === oldCount) return;

      // Lock exact floating bar index under cursor/midpoint so zoom never resets pan offset
      if (state._map && anchorX !== undefined && anchorX !== null) {
        const rel = Math.max(0, Math.min(1, (anchorX - state._map.m.padL) / (state._map.m.innerW || 1)));
        const anchorIdx = state._map.viewStart + rel * oldCount;
        const nextViewStart = anchorIdx - rel * nextCount;
        const nextViewEnd = nextViewStart + nextCount;
        state.rightOffset = (total - 1) + 0.5 - nextViewEnd;
      }
      const { minOff, maxOff } = offsetBounds(total, nextCount);
      state.rightOffset = Math.max(minOff, Math.min(maxOff, state.rightOffset));
      state.visibleCount = nextCount;
      updateZoomLabel();
      draw();
    }

    const onWheel = (e) => {
      e.preventDefault();
      stopInertia();
      const p = getPos(e);
      // Scrolling directly over the right price axis zooms the vertical price scale proportionally
      if (isOnPriceAxis(p) && state._map) {
        const norm = Math.max(-180, Math.min(180, e.deltaY));
        const factor = Math.pow(1.0022, norm);
        const effectiveFactor = factor > 1 ? Math.max(1.08, factor) : Math.min(0.92, factor);
        zoomPriceScale(effectiveFactor, state._map.priceForY(p.y));
        return;
      }
      // Horizontal trackpad scroll pans smoothly across history and future whitespace
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.15 && Math.abs(e.deltaX) > 2) {
        const candles = TV.data.getCandles(state.symbol, state.timeframe);
        const shift = e.deltaX * 0.16;
        if (Math.abs(shift) > 0.05) {
          followLive = false;
          const { minOff, maxOff } = offsetBounds(candles.length, state.visibleCount);
          state.rightOffset = Math.max(minOff, Math.min(maxOff, state.rightOffset - shift));
          draw();
        }
        return;
      }
      // Smooth exponential cursor-anchored vertical wheel zoom (auto-scales candlesticks to visible range when Auto is ON)
      const norm = Math.max(-180, Math.min(180, e.deltaY));
      const factor = Math.pow(1.0018, norm);
      // Avoid tiny no-op rounding on gentle trackpad ticks
      const effectiveFactor = factor > 1 ? Math.max(1.06, factor) : Math.min(0.94, factor);
      applySmoothZoom(effectiveFactor, p.x);
    };

    const onDblClick = (e) => {
      if (e) {
        const p = getPos(e);
        if (isOnPriceAxis(p)) { resetAutoScale(); return; }
        const hit = hitTestDrawing(p);
        if (hit) {
          const lines = getCustomLines().slice();
          const ln = lines[hit.idx];
          if (ln && ln.tool === 'text') {
            const nextTxt = window.prompt('Edit annotation text:', ln.text || '');
            if (nextTxt !== null && nextTxt.trim()) {
              lines[hit.idx] = { ...ln, text: nextTxt.trim().slice(0, 48) };
              TV.store.saveTrendlines(getTrendKey(), lines);
              if (typeof renderObjMgr === 'function') renderObjMgr();
              draw();
            }
            return;
          }
        }
      }
      state.visibleCount = defaultVisible;
      state.rightOffset = centeredOffset(defaultVisible);
      followLive = true;
      state.autoScale = true;
      state.manualScaleMin = null;
      state.manualScaleMax = null;
      updateZoomLabel();
      draw();
    };

    // Inject universal floating Zoom In / Zoom Out / Auto-Scale / Reset toolbar into every chart widget
    let zoomBar = null;
    let zoomPctEl = null;
    let autoBtnEl = null;
    function updateZoomLabel() {
      if (zoomPctEl) {
        const pct = Math.round((defaultVisible / (state.visibleCount || defaultVisible)) * 100);
        zoomPctEl.textContent = pct + '%';
      }
      if (autoBtnEl) {
        autoBtnEl.classList.toggle('active', Boolean(state.autoScale));
        autoBtnEl.title = state.autoScale
          ? 'Auto-Scale ON (candlesticks fit visible range). Drag or scroll price axis to scale manually.'
          : 'Auto-Scale OFF (manual price scale). Click to re-fit candlesticks automatically.';
      }
    }

    if (opts.showZoomControls !== false && canvas.parentElement) {
      const parent = canvas.parentElement;
      if (getComputedStyle(parent).position === 'static') {
        parent.style.position = 'relative';
      }
      // Remove any stale toolbar on re-init
      const oldBar = parent.querySelector('.chart-zoom-bar');
      if (oldBar) oldBar.remove();

      zoomBar = document.createElement('div');
      zoomBar.className = 'chart-zoom-bar';
      zoomBar.setAttribute('role', 'group');
      zoomBar.setAttribute('aria-label', 'Chart zoom controls');
      zoomBar.innerHTML = `
        <button type="button" class="cz-btn" data-cz="out" title="Zoom out (−)" aria-label="Zoom out">−</button>
        <span class="cz-pct mono" title="Current zoom level">100%</span>
        <button type="button" class="cz-btn" data-cz="in" title="Zoom in (+)" aria-label="Zoom in">+</button>
        <button type="button" class="cz-btn cz-auto active" data-cz="auto" title="Auto-scale price axis" aria-label="Toggle auto-scale">Auto</button>
        <button type="button" class="cz-btn cz-reset" data-cz="reset" title="Reset zoom & scale (or double-click chart)" aria-label="Reset zoom">↺</button>
      `;
      zoomPctEl = zoomBar.querySelector('.cz-pct');
      autoBtnEl = zoomBar.querySelector('[data-cz="auto"]');
      zoomBar.addEventListener('mousedown', (e) => e.stopPropagation());
      zoomBar.querySelector('[data-cz="in"]').onclick = (e) => {
        e.stopPropagation();
        applySmoothZoom(0.76, state._map ? state._map.m.padL + state._map.m.innerW * 0.5 : null);
      };
      zoomBar.querySelector('[data-cz="out"]').onclick = (e) => {
        e.stopPropagation();
        applySmoothZoom(1.30, state._map ? state._map.m.padL + state._map.m.innerW * 0.5 : null);
      };
      autoBtnEl.onclick = (e) => {
        e.stopPropagation();
        resetAutoScale();
      };
      zoomBar.querySelector('[data-cz="reset"]').onclick = (e) => {
        e.stopPropagation();
        onDblClick();
      };
      // Inject subtle floating "Jump to Latest" button when the latest candle is panned off-screen
      const oldJump = parent.querySelector('.chart-jump-live');
      if (oldJump) oldJump.remove();
      jumpBtnEl = document.createElement('button');
      jumpBtnEl.type = 'button';
      jumpBtnEl.className = 'chart-jump-live';
      jumpBtnEl.title = 'Re-center latest live candle';
      jumpBtnEl.setAttribute('aria-label', 'Jump to latest live candle');
      jumpBtnEl.textContent = '→ Live';
      jumpBtnEl.style.display = 'none';
      jumpBtnEl.addEventListener('mousedown', (e) => e.stopPropagation());
      jumpBtnEl.onclick = (e) => { e.stopPropagation(); jumpToLatest(); };
      parent.appendChild(jumpBtnEl);

      // Clean 1s live countdown repaint pulse (non-disruptive)
      const countdownTimer = setInterval(() => {
        if (document.body.contains(canvas)) scheduleDraw();
      }, 1000);
      state._countdownTimer = countdownTimer;
      parent.appendChild(zoomBar);
      updateZoomLabel();
    }

    // Embedded Floating Indicator Overlay Bar (EMA / RSI / MACD / fx) on every live chart
    let indBar = null;
    const onDocClickClose = (e) => {
      if (indBar && !indBar.contains(e.target)) {
        const m = indBar.querySelector('.ci-menu');
        if (m) m.style.display = 'none';
      }
      if (indCtxMenu && !indCtxMenu.contains(e.target) && e.target !== canvas) {
        closeLevelPopover();
        closeIndCtxMenu();
      }
    };
    function syncIndBar() {
      if (!indBar) return;
      indBar.querySelector('[data-ci-quick="ema"]').classList.toggle('active', Boolean(state.overlays.ema20 || state.overlays.ema50));
      indBar.querySelector('[data-ci-quick="rsi"]').classList.toggle('active', Boolean(state.overlays.rsi));
      indBar.querySelector('[data-ci-quick="macd"]').classList.toggle('active', Boolean(state.overlays.macd));
      indBar.querySelectorAll('[data-ci-key]').forEach((cb) => {
        cb.checked = Boolean(state.overlays[cb.dataset.ciKey]);
      });
    }
    if (opts.showIndicatorControls !== false && canvas.parentElement) {
      const parent = canvas.parentElement;
      if (getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
      const oldInd = parent.querySelector('.chart-ind-bar');
      if (oldInd) oldInd.remove();

      indBar = document.createElement('div');
      indBar.className = 'chart-ind-bar';
      indBar.setAttribute('role', 'group');
      indBar.setAttribute('aria-label', 'Technical indicator overlays');
      indBar.innerHTML = `
        <button type="button" class="ci-btn" data-ci-quick="ema" title="Toggle EMA (20 & 50)">EMA</button>
        <button type="button" class="ci-btn" data-ci-quick="rsi" title="Toggle RSI (14) sub-panel">RSI</button>
        <button type="button" class="ci-btn" data-ci-quick="macd" title="Toggle MACD (12,26,9) sub-panel">MACD</button>
        <button type="button" class="ci-btn" data-ci-fx="1" title="All indicators"><strong style="font-style:italic;font-family:Georgia,serif">fx</strong></button>
        <div class="ci-menu" style="display:none">
          <div class="row-between" style="font-size:11.5px;font-weight:700;margin-bottom:6px;padding-bottom:5px;border-bottom:1px solid var(--border-subtle)">
            <span>All Indicators (${INDICATOR_DEFS.length})</span>
            <button type="button" class="btn-ghost" data-ci-clear="1" style="font-size:10.5px;padding:1px 6px;cursor:pointer;color:var(--bear)">Clear</button>
          </div>
          <div class="ci-menu-scroll">
            ${['Trend / Overlays', 'Levels', 'Sub-Panels'].map((grp) => `
              <div class="ci-group-lbl">${grp}</div>
              ${INDICATOR_DEFS.filter((d) => d.group === grp).map((d) => `
                <label class="ci-row">
                  <span class="row" style="gap:7px">
                    <span class="ci-dot" style="background:${d.color}"></span>
                    <span>${d.label}</span>
                  </span>
                  <input type="checkbox" data-ci-key="${d.key}" ${state.overlays[d.key] ? 'checked' : ''} />
                </label>
              `).join('')}
            `).join('')}
          </div>
        </div>
      `;
      indBar.addEventListener('mousedown', (e) => e.stopPropagation());
      indBar.addEventListener('wheel', (e) => e.stopPropagation());
      indBar.querySelector('[data-ci-quick="ema"]').onclick = (e) => {
        e.stopPropagation();
        const next = !(state.overlays.ema20 || state.overlays.ema50);
        state.overlays.ema20 = next;
        state.overlays.ema50 = next;
        saveOverlays(state.overlays);
        syncIndBar();
        draw();
      };
      indBar.querySelector('[data-ci-quick="rsi"]').onclick = (e) => {
        e.stopPropagation();
        state.overlays.rsi = !state.overlays.rsi;
        saveOverlays(state.overlays);
        syncIndBar();
        draw();
      };
      indBar.querySelector('[data-ci-quick="macd"]').onclick = (e) => {
        e.stopPropagation();
        state.overlays.macd = !state.overlays.macd;
        saveOverlays(state.overlays);
        syncIndBar();
        draw();
      };
      indBar.querySelector('[data-ci-fx]').onclick = (e) => {
        e.stopPropagation();
        const menu = indBar.querySelector('.ci-menu');
        menu.style.display = menu.style.display === 'none' ? 'block' : 'none';
      };
      indBar.querySelectorAll('[data-ci-key]').forEach((cb) => {
        cb.onchange = () => {
          state.overlays[cb.dataset.ciKey] = cb.checked;
          saveOverlays(state.overlays);
          syncIndBar();
          draw();
        };
      });
      const clrBtn = indBar.querySelector('[data-ci-clear]');
      if (clrBtn) {
        clrBtn.onclick = (e) => {
          e.stopPropagation();
          INDICATOR_DEFS.forEach((d) => { state.overlays[d.key] = false; });
          saveOverlays(state.overlays);
          syncIndBar();
          draw();
        };
      }
      parent.appendChild(indBar);
      document.addEventListener('click', onDocClickClose);
      syncIndBar();
    }

    // Embedded Left Vertical Drawing Toolbar (Trend, H-Line, Ray, Fib, Shapes, Ruler, Text, Icons, Objects Manager)
    let drawBar = null;
    let iconPop = null;
    let objMgr = null;
    const MARKER_ICONS = ['🚀', '▲', '▼', '★', '🎯', '⚠', '💰', '💎'];
    state.selectedIcon = state.selectedIcon || '🚀';
    const TOOL_LABELS = {
      trendline: 'Trend Line', hline: 'H-Level', ray: 'Ray', fib: 'Fibonacci',
      box: 'Rectangle', ellipse: 'Ellipse', triangle: 'Triangle', ruler: 'Ruler',
      text: 'Text Note', icon: 'Icon'
    };
    const DEFAULT_COLORS = {
      trendline: '#22d3ee', hline: '#f59e0b', ray: '#38bdf8', fib: '#fbbf24',
      box: '#3b82f6', ellipse: '#a78bfa', triangle: '#06b6d4', ruler: '#10b981',
      text: '#38bdf8', icon: '#fbbf24'
    };
    function renderObjMgr() {
      if (!drawBar) return;
      const list = getCustomLines();
      const cntEl = drawBar.querySelector('[data-cd-cnt]');
      if (cntEl) {
        cntEl.textContent = list.length ? String(list.length) : '';
        cntEl.title = `Objects Manager (${list.length})`;
      }
      if (!objMgr || objMgr.style.display === 'none') return;
      const asset = TV.data.getAsset(state.symbol);
      const esc = TV.store.escapeHtml;
      objMgr.innerHTML = `
        <div class="cd-obj-head">
          <span>Drawings (${list.length})</span>
          <button type="button" class="cd-obj-btn" data-om-close="1" aria-label="Close">✕</button>
        </div>
        <div class="cd-obj-list">
          ${list.length ? list.map((ln, i) => {
            const t = ln.tool || 'trendline';
            const title = t === 'text' ? `Text: ${ln.text || ''}`
              : t === 'icon' ? `Icon: ${ln.icon || '★'}`
              : t === 'hline' || t === 'ray' ? `${TOOL_LABELS[t]} ${TV.data.formatPrice(ln.p1, asset.decimals)}`
              : TOOL_LABELS[t] || t;
            const col = ln.color || DEFAULT_COLORS[t] || '#22d3ee';
            return `
              <div class="cd-obj-row ${i === state.selectedDrawIdx ? 'selected' : ''} ${ln.hidden ? 'is-hidden' : ''}" data-om-sel="${i}">
                <span class="cd-obj-title">${esc(title)}</span>
                <input type="color" class="cd-obj-color" data-om-col="${i}" value="${col}" title="Change color" />
                ${t === 'text' ? `<button type="button" class="cd-obj-btn" data-om-edit="${i}" title="Edit text">✎</button>` : ''}
                ${t !== 'text' && t !== 'icon' ? `<button type="button" class="cd-obj-btn" data-om-lw="${i}" title="Cycle width">${ln.lineWidth || 2}px</button>` : ''}
                <button type="button" class="cd-obj-btn" data-om-vis="${i}" title="${ln.hidden ? 'Show' : 'Hide'}">${ln.hidden ? '○' : '●'}</button>
                <button type="button" class="cd-obj-btn del" data-om-del="${i}" title="Delete">✕</button>
              </div>
            `;
          }).join('') : '<div class="text-muted" style="padding:12px;text-align:center;font-size:11px">No drawings yet. Pick a tool on the left rail to annotate this chart.</div>'}
        </div>
        ${list.length ? `<div class="cd-obj-foot"><span class="text-muted">Click canvas object to move/resize</span><button type="button" class="cd-obj-btn del" data-om-clear="1">Clear All</button></div>` : ''}
      `;
      objMgr.querySelector('[data-om-close]').onclick = () => { objMgr.style.display = 'none'; };
      const clr = objMgr.querySelector('[data-om-clear]');
      if (clr) clr.onclick = () => {
        TV.store.saveTrendlines(getTrendKey(), []);
        state.selectedDrawIdx = -1;
        renderObjMgr();
        draw();
      };
      objMgr.querySelectorAll('[data-om-sel]').forEach((row) => {
        row.onclick = (e) => {
          if (e.target.closest('input,button')) return;
          state.selectedDrawIdx = Number(row.dataset.omSel);
          renderObjMgr();
          draw();
        };
      });
      objMgr.querySelectorAll('[data-om-col]').forEach((inp) => {
        inp.oninput = () => {
          const lines = getCustomLines().slice();
          const i = Number(inp.dataset.omCol);
          if (!lines[i]) return;
          lines[i] = { ...lines[i], color: inp.value };
          TV.store.saveTrendlines(getTrendKey(), lines);
          draw();
        };
      });
      objMgr.querySelectorAll('[data-om-lw]').forEach((b) => {
        b.onclick = () => {
          const lines = getCustomLines().slice();
          const i = Number(b.dataset.omLw);
          if (!lines[i]) return;
          const nextW = ((Number(lines[i].lineWidth) || 2) % 4) + 1;
          lines[i] = { ...lines[i], lineWidth: nextW };
          TV.store.saveTrendlines(getTrendKey(), lines);
          renderObjMgr();
          draw();
        };
      });
      objMgr.querySelectorAll('[data-om-edit]').forEach((b) => {
        b.onclick = () => {
          const lines = getCustomLines().slice();
          const i = Number(b.dataset.omEdit);
          if (!lines[i]) return;
          const nextTxt = window.prompt('Edit annotation text:', lines[i].text || '');
          if (nextTxt !== null && nextTxt.trim()) {
            lines[i] = { ...lines[i], text: nextTxt.trim().slice(0, 48) };
            TV.store.saveTrendlines(getTrendKey(), lines);
            renderObjMgr();
            draw();
          }
        };
      });
      objMgr.querySelectorAll('[data-om-vis]').forEach((b) => {
        b.onclick = () => {
          const lines = getCustomLines().slice();
          const i = Number(b.dataset.omVis);
          if (!lines[i]) return;
          lines[i] = { ...lines[i], hidden: !lines[i].hidden };
          TV.store.saveTrendlines(getTrendKey(), lines);
          renderObjMgr();
          draw();
        };
      });
      objMgr.querySelectorAll('[data-om-del]').forEach((b) => {
        b.onclick = () => {
          const lines = getCustomLines().slice();
          const i = Number(b.dataset.omDel);
          lines.splice(i, 1);
          if (state.selectedDrawIdx === i) state.selectedDrawIdx = -1;
          else if (state.selectedDrawIdx > i) state.selectedDrawIdx--;
          TV.store.saveTrendlines(getTrendKey(), lines);
          renderObjMgr();
          draw();
        };
      });
    }
    const RAIL_TOOLS = [
      { id: 'cursor', label: 'Crosshair / Pan', glyph: '✛' },
      { id: 'trendline', label: 'Trend Line (2 clicks)', glyph: '╱' },
      { id: 'hline', label: 'Horizontal Level (1 click)', glyph: '―' },
      { id: 'ray', label: 'Horizontal Ray (1 click)', glyph: '→' },
      { id: 'fib', label: 'Fibonacci Retracement (2 clicks)', glyph: '≡' },
      { id: 'box', label: 'Rectangle / Zone (2 clicks)', glyph: '▭' },
      { id: 'ellipse', label: 'Ellipse Shape (2 clicks)', glyph: '◯' },
      { id: 'triangle', label: 'Triangle Shape (2 clicks)', glyph: '△' },
      { id: 'ruler', label: 'Measurement Ruler (2 clicks)', glyph: '📏' },
      { id: 'text', label: 'Text Annotation (1 click)', glyph: 'T' },
      { id: 'icon', label: 'Icon Marker (1 click)', glyph: '★' }
    ];
    function syncDrawBar() {
      if (!drawBar) return;
      const cur = state.drawTool || 'cursor';
      drawBar.querySelectorAll('[data-cd-tool]').forEach((b) => b.classList.toggle('active', b.dataset.cdTool === cur));
    }
    if (opts.showDrawToolbar !== false && canvas.parentElement) {
      const parent = canvas.parentElement;
      if (getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
      const oldDb = parent.querySelector('.chart-draw-bar');
      if (oldDb) oldDb.remove();
      const oldIp = parent.querySelector('.cd-icon-pop');
      if (oldIp) oldIp.remove();

      drawBar = document.createElement('div');
      drawBar.className = 'chart-draw-bar';
      drawBar.setAttribute('role', 'toolbar');
      drawBar.setAttribute('aria-label', 'Chart drawing tools');
      drawBar.innerHTML = `
        ${RAIL_TOOLS.map((t) => `<button type="button" class="cd-btn ${t.id === 'cursor' ? 'active' : ''}" data-cd-tool="${t.id}" title="${t.label}" aria-label="${t.label}">${t.glyph}</button>`).join('')}
        <span class="cd-sep"></span>
        <button type="button" class="cd-btn" data-cd-act="layers" title="Manage drawn objects" aria-label="Manage drawings" style="font-size:10px;font-weight:700">☰<span data-cd-cnt="" style="font-size:8.5px;margin-left:1px"></span></button>
        <button type="button" class="cd-btn" data-cd-act="undo" title="Undo last drawing" aria-label="Undo drawing">↶</button>
        <button type="button" class="cd-btn" data-cd-act="clear" title="Clear all drawings" aria-label="Clear drawings">✕</button>
      `;

      objMgr = document.createElement('div');
      objMgr.className = 'cd-obj-mgr';
      objMgr.style.display = 'none';
      objMgr.addEventListener('mousedown', (e) => e.stopPropagation());
      objMgr.addEventListener('wheel', (e) => e.stopPropagation());

      iconPop = document.createElement('div');
      iconPop.className = 'cd-icon-pop';
      iconPop.style.display = 'none';
      iconPop.innerHTML = MARKER_ICONS.map((ic) => `<button type="button" class="cd-icon-opt ${ic === state.selectedIcon ? 'active' : ''}" data-cd-ic="${ic}">${ic}</button>`).join('');

      drawBar.addEventListener('mousedown', (e) => e.stopPropagation());
      drawBar.addEventListener('wheel', (e) => e.stopPropagation());
      iconPop.addEventListener('mousedown', (e) => e.stopPropagation());

      drawBar.querySelectorAll('[data-cd-tool]').forEach((btn) => {
        btn.onclick = (e) => {
          e.stopPropagation();
          const tool = btn.dataset.cdTool;
          state.drawTool = tool;
          state.drawMode = tool !== 'cursor';
          state.pendingPoint = null;
          canvas.style.cursor = state.drawMode ? 'cell' : 'crosshair';
          if (tool === 'icon') {
            iconPop.style.display = iconPop.style.display === 'none' ? 'grid' : 'none';
          } else {
            iconPop.style.display = 'none';
          }
          syncDrawBar();
          if (TV.store && TV.store.toast && tool !== 'cursor') {
            const label = (RAIL_TOOLS.find((x) => x.id === tool) || {}).label || tool;
            TV.store.toast(`Drawing tool: ${label}`, 'info');
          }
          draw();
        };
      });
      iconPop.querySelectorAll('[data-cd-ic]').forEach((b) => {
        b.onclick = (e) => {
          e.stopPropagation();
          state.selectedIcon = b.dataset.cdIc;
          iconPop.querySelectorAll('[data-cd-ic]').forEach((x) => x.classList.toggle('active', x === b));
          iconPop.style.display = 'none';
        };
      });
      drawBar.querySelector('[data-cd-act="layers"]').onclick = (e) => {
        e.stopPropagation();
        if (!objMgr) return;
        objMgr.style.display = objMgr.style.display === 'none' ? 'flex' : 'none';
        if (objMgr.style.display === 'flex') renderObjMgr();
      };
      drawBar.querySelector('[data-cd-act="undo"]').onclick = (e) => {
        e.stopPropagation();
        const lines = getCustomLines().slice();
        lines.pop();
        if (state.selectedDrawIdx >= lines.length) state.selectedDrawIdx = -1;
        TV.store.saveTrendlines(getTrendKey(), lines);
        renderObjMgr();
        draw();
      };
      drawBar.querySelector('[data-cd-act="clear"]').onclick = (e) => {
        e.stopPropagation();
        TV.store.saveTrendlines(getTrendKey(), []);
        state.pendingPoint = null;
        state.selectedDrawIdx = -1;
        renderObjMgr();
        draw();
      };
      parent.appendChild(drawBar);
      parent.appendChild(iconPop);
      parent.appendChild(objMgr);
      renderObjMgr();
    }

    const onAxisPointerDown = (e) => {
      if (e.pointerType !== 'mouse' && e.button !== 0 && e.button !== undefined) return;
      const p = getPos(e);
      if (state._autoPill && p.x >= state._autoPill.x && p.x <= state._autoPill.x + state._autoPill.w && p.y >= state._autoPill.y && p.y <= state._autoPill.y + state._autoPill.h) {
        resetAutoScale();
        return;
      }
      if (isOnPriceAxis(p) && state._map && canvas.setPointerCapture) {
        try { canvas.setPointerCapture(e.pointerId); state._capPtrId = e.pointerId; } catch (_) {}
      }
    };
    const onAxisPointerMove = (e) => {
      if (state.isScalingPrice) onMove(e);
    };
    const onAxisPointerUp = (e) => {
      if (state._capPtrId !== undefined && state._capPtrId !== null) onUp(e);
    };

    canvas.addEventListener('pointerdown', onAxisPointerDown);
    canvas.addEventListener('pointermove', onAxisPointerMove);
    canvas.addEventListener('pointerup', onAxisPointerUp);
    canvas.addEventListener('pointercancel', onAxisPointerUp);
    canvas.addEventListener('mousemove', onMove);
    canvas.addEventListener('mousedown', onDown);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('keydown', onKeyDown);
    canvas.addEventListener('mouseleave', onLeave);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('touchstart', onTouchStart, { passive: true });
    canvas.addEventListener('touchmove', onTouchMove, { passive: false });
    canvas.addEventListener('touchend', onTouchEnd, { passive: true });
    canvas.addEventListener('dblclick', onDblClick);
    canvas.addEventListener('contextmenu', onContextMenu);

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => scheduleDraw()) : null;
    if (ro && canvas.parentElement) ro.observe(canvas.parentElement);

    draw();

    return {
      state,
      draw,
      scheduleDraw,
      setSymbol(sym) {
        stopInertia();
        state.symbol = sym;
        lastTotalBars = null;
        lastFirstBarTs = null;
        lastLastBarTs = null;
        followLive = true;
        taCacheKey = '';
        taCacheVal = null;
        state.rightOffset = centeredOffset(state.visibleCount);
        state.pendingPoint = null;
        state.selectedDrawIdx = -1;
        if (TV.live && TV.live.setActiveStream) TV.live.setActiveStream(sym, state.timeframe);
        resetAutoScale();
      },
      setTimeframe(tf) {
        stopInertia();
        state.timeframe = tf;
        lastTotalBars = null;
        lastFirstBarTs = null;
        lastLastBarTs = null;
        followLive = true;
        taCacheKey = '';
        taCacheVal = null;
        state.rightOffset = centeredOffset(state.visibleCount);
        state.pendingPoint = null;
        state.selectedDrawIdx = -1;
        if (TV.live && TV.live.setActiveStream) TV.live.setActiveStream(state.symbol, tf);
        resetAutoScale();
      },
      jumpToLatest,
      resetAutoScale,
      zoomPriceScale,
      setType(t) { state.chartType = t; draw(); },
      setLevels(lv) { state.levels = lv; draw(); },
      setMarkers(list) { state.markers = Array.isArray(list) ? list : []; draw(); },
      setCallbacks(cb) {
        if (cb && typeof cb.onLevelChange === 'function') state.onLevelChange = cb.onLevelChange;
        if (cb && typeof cb.onClosePosition === 'function') state.onClosePosition = cb.onClosePosition;
      },
      setOverlay(key, val) {
        state.overlays[key] = val;
        if (opts.showIndicatorControls !== false) saveOverlays(state.overlays);
        syncIndBar();
        draw();
      },
      setDrawMode(on) { state.drawMode = on; state.drawTool = on ? (state.drawTool || 'trendline') : 'cursor'; state.pendingPoint = null; canvas.style.cursor = on ? 'crosshair' : 'crosshair'; draw(); },
      setDrawTool(tool) {
        state.drawTool = tool || 'cursor';
        state.drawMode = state.drawTool !== 'cursor';
        state.pendingPoint = null;
        canvas.style.cursor = state.drawMode ? 'cell' : 'crosshair';
        draw();
      },
      undoTrendline() {
        const lines = getCustomLines().slice();
        lines.pop();
        TV.store.saveTrendlines(getTrendKey(), lines);
        draw();
        return lines.length;
      },
      clearTrendlines() {
        TV.store.saveTrendlines(getTrendKey(), []);
        state.pendingPoint = null;
        draw();
      },
      zoom(delta) {
        const factor = delta < 0 ? 0.78 : 1.28;
        applySmoothZoom(factor, state._map ? state._map.m.padL + state._map.m.innerW * 0.78 : null);
      },
      resetZoom() { onDblClick(); },
      snapshot() { return canvas.toDataURL('image/png'); },
      destroy() {
        stopInertia();
        if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
        if (state._countdownTimer) { clearInterval(state._countdownTimer); state._countdownTimer = null; }
        if (jumpBtnEl && jumpBtnEl.parentNode) jumpBtnEl.remove();
        canvas.removeEventListener('pointerdown', onAxisPointerDown);
        canvas.removeEventListener('pointermove', onAxisPointerMove);
        canvas.removeEventListener('pointerup', onAxisPointerUp);
        canvas.removeEventListener('pointercancel', onAxisPointerUp);
        canvas.removeEventListener('mousemove', onMove);
        canvas.removeEventListener('mousedown', onDown);
        window.removeEventListener('mouseup', onUp);
        window.removeEventListener('keydown', onKeyDown);
        canvas.removeEventListener('mouseleave', onLeave);
        canvas.removeEventListener('wheel', onWheel);
        canvas.removeEventListener('touchstart', onTouchStart);
        canvas.removeEventListener('touchmove', onTouchMove);
        canvas.removeEventListener('touchend', onTouchEnd);
        canvas.removeEventListener('dblclick', onDblClick);
        canvas.removeEventListener('contextmenu', onContextMenu);
        closeLevelPopover();
        closeIndCtxMenu();
        if (zoomBar && zoomBar.parentNode) zoomBar.remove();
        if (indBar && indBar.parentNode) indBar.remove();
        if (drawBar && drawBar.parentNode) drawBar.remove();
        if (iconPop && iconPop.parentNode) iconPop.remove();
        if (objMgr && objMgr.parentNode) objMgr.remove();
        if (drawSelBar && drawSelBar.parentNode) drawSelBar.remove();
        document.removeEventListener('click', onDocClickClose);
        if (ro) ro.disconnect();
      }
    };
  }

  function sparkline(candles, isUp, width, height) {
    const w = width || 56;
    const h = height || 22;
    const closes = candles.slice(-24).map((c) => c.close);
    if (closes.length < 2) return '';
    const min = Math.min(...closes);
    const max = Math.max(...closes);
    const range = max - min || 1;
    const pts = closes.map((v, i) => {
      const x = ((i / (closes.length - 1)) * w).toFixed(1);
      const y = (h - 2 - ((v - min) / range) * (h - 4)).toFixed(1);
      return `${x},${y}`;
    }).join(' ');
    const col = isUp ? '#10b981' : '#ef4444';
    return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline fill="none" stroke="${col}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" points="${pts}"/></svg>`;
  }

  // Professional Dark-Mode Fintech AI Technical Analysis Chart Generator (Entry / SL / TP1 / TP2 / TP3 + EMA + RSI)
  function renderAnalysisChart(canvas, idea) {
    const asset = TV.data.getAsset(idea.symbol);
    const candles = TV.data.getCandles(idea.symbol, idea.timeframe);
    const ta = TV.ta.analyze(candles);
    const visibleCandles = 72;
    const start = Math.max(0, candles.length - visibleCandles);
    const end = candles.length;
    const count = end - start;
    // Extra forward projection slots on the right for clean TP1/TP2/TP3 extension lines & labels
    const projSlots = 22;
    const totalSlots = count + projSlots;

    const w = Math.max(640, canvas.parentElement ? Math.floor(canvas.parentElement.getBoundingClientRect().width) : 980);
    const h = 500;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = '100%';
    canvas.style.height = h + 'px';

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Rich dark-mode fintech background
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, '#070c16');
    bgGrad.addColorStop(1, '#0b1220');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Top Header Bar
    const hdrH = 48;
    ctx.fillStyle = '#0c1424';
    ctx.fillRect(0, 0, w, hdrH);
    ctx.strokeStyle = 'rgba(148,163,184,0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, hdrH); ctx.lineTo(w, hdrH); ctx.stroke();

    // Brand dot + title
    ctx.fillStyle = '#10b981';
    ctx.beginPath(); ctx.arc(20, 24, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 14.5px Inter, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`NexoPulse AI Technical Analysis · ${idea.symbol} (${idea.timeframe})`, 32, 22);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px Inter, -apple-system, sans-serif';
    ctx.fillText(`${idea.isLive ? '● LIVE ' + idea.dataSource : 'Simulated Data'} · Spot ${TV.data.formatPrice(idea.price, asset.decimals)} · Generated ${new Date().toLocaleTimeString()} · Educational Only (No Auto-Trading)`, 32, 38);

    // Bias pill on header right (clearly marks HOLD when R:R < 1:2!)
    const isSuppressed = idea.suppressed === true || !idea.meetsMinRR;
    const pillCol = isSuppressed ? '#f59e0b' : idea.biasClass === 'bull' ? '#10b981' : '#ef4444';
    const pillText = isSuppressed
      ? `WAIT · R:R < 1:2`
      : idea.action === 'BUY'
      ? `LONG / BUY (1:${(idea.rr || 2).toFixed(1)} R:R)`
      : `SHORT / SELL (1:${(idea.rr || 2).toFixed(1)} R:R)`;
    ctx.font = 'bold 11px Inter, -apple-system, sans-serif';
    const pw = ctx.measureText(pillText).width + 22;
    ctx.fillStyle = pillCol + '28';
    ctx.strokeStyle = pillCol;
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(w - pw - 16, 12, pw, 24, 12);
    else ctx.rect(w - pw - 16, 12, pw, 24);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = pillCol;
    ctx.textAlign = 'center';
    ctx.fillText(pillText, w - pw / 2 - 16, 28);

    // Chart metrics
    const padL = 16;
    const padR = 96;
    const padT = hdrH + 18;
    const padB = 26;
    const iw = w - padL - padR;
    const rsiH = 92;
    const gap = 14;
    const mainH = h - padT - padB - rsiH - gap;
    const volH = mainH * 0.16;
    const priceH = mainH - volH;
    const rsiTop = padT + mainH + gap;

    // Price range includes all candles + Entry + SL + TP1 + TP2 + TP3
    let pMin = Infinity, pMax = -Infinity;
    for (let i = start; i < end; i++) {
      if (candles[i].low < pMin) pMin = candles[i].low;
      if (candles[i].high > pMax) pMax = candles[i].high;
    }
    [idea.entry, idea.stopLoss, idea.tp1, idea.tp2, idea.tp3].forEach((lv) => {
      if (lv !== null && lv !== undefined && isFinite(lv)) {
        pMin = Math.min(pMin, lv);
        pMax = Math.max(pMax, lv);
      }
    });
    const padP = (pMax - pMin) * 0.09 || 1;
    pMin -= padP;
    pMax += padP;

    const xFor = (globalIdx) => padL + ((globalIdx - start + 0.5) / totalSlots) * iw;
    const yFor = (price) => padT + (1 - (price - pMin) / (pMax - pMin)) * priceH;
    const entryX = xFor(end - 1);
    const rightEdge = padL + iw;

    // Subtle horizontal price grid & right price scale
    ctx.font = '10.5px ui-monospace, SFMono-Regular, monospace';
    for (let g = 0; g <= 6; g++) {
      const gy = padT + (g / 6) * priceH;
      const gp = pMax - (g / 6) * (pMax - pMin);
      ctx.strokeStyle = 'rgba(148,163,184,0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(padL, gy); ctx.lineTo(rightEdge, gy); ctx.stroke();
      ctx.fillStyle = '#7c8ba1';
      ctx.textAlign = 'left';
      ctx.fillText(TV.data.formatPrice(gp, asset.decimals), rightEdge + 8, gy + 3.5);
    }

    // Time grid labels
    const tSteps = 5;
    for (let ts = 0; ts <= tSteps; ts++) {
      const idx = Math.min(end - 1, start + Math.round((ts / tSteps) * (count - 1)));
      const gx = xFor(idx);
      ctx.strokeStyle = 'rgba(148,163,184,0.05)';
      ctx.beginPath(); ctx.moveTo(gx, padT); ctx.lineTo(gx, padT + mainH); ctx.stroke();
      if (candles[idx]) {
        ctx.fillStyle = '#7c8ba1';
        ctx.textAlign = ts === 0 ? 'left' : 'center';
        ctx.fillText(fmtTime(candles[idx].time, idea.timeframe), gx, h - 8);
      }
    }

    // Shaded Risk/Reward Projection Boxes (ONLY drawn for qualifying ≥1:3 R:R signals!)
    const yEntry = yFor(idea.entry);
    const ySL = yFor(idea.stopLoss);
    const yTP1 = yFor(idea.tp1);
    const yTP2 = yFor(idea.tp2);
    const yTP3 = yFor(idea.tp3);
    const boxW = rightEdge - entryX;

    if (!isSuppressed) {
      // Risk Zone (Entry -> SL)
      ctx.fillStyle = 'rgba(239, 68, 68, 0.14)';
      ctx.fillRect(entryX, Math.min(yEntry, ySL), boxW, Math.max(2, Math.abs(ySL - yEntry)));
      // Progressive Reward Zone (Entry -> TP3)
      const rewGrad = ctx.createLinearGradient(0, yEntry, 0, yTP3);
      rewGrad.addColorStop(0, 'rgba(16, 185, 129, 0.10)');
      rewGrad.addColorStop(1, 'rgba(16, 185, 129, 0.24)');
      ctx.fillStyle = rewGrad;
      ctx.fillRect(entryX, Math.min(yEntry, yTP3), boxW, Math.max(2, Math.abs(yTP3 - yEntry)));
    } else {
      ctx.fillStyle = 'rgba(245, 158, 11, 0.06)';
      ctx.fillRect(entryX, padT, boxW, priceH);
    }

    // Divider line at entry candle
    ctx.strokeStyle = 'rgba(59,130,246,0.45)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.moveTo(entryX, padT); ctx.lineTo(entryX, padT + priceH); ctx.stroke();
    ctx.setLineDash([]);

    // Volume bars
    let maxV = 1;
    for (let i = start; i < end; i++) maxV = Math.max(maxV, candles[i].volume);
    const stepW = iw / totalSlots;
    const bodyW = Math.max(3, Math.min(11, stepW * 0.65));
    for (let i = start; i < end; i++) {
      const cd = candles[i];
      const cx = xFor(i);
      const bh = (cd.volume / maxV) * (volH - 6);
      ctx.fillStyle = cd.close >= cd.open ? 'rgba(16,185,129,0.28)' : 'rgba(239,68,68,0.28)';
      ctx.fillRect(cx - bodyW / 2, padT + mainH - bh, bodyW, bh);
    }

    // Candlesticks
    for (let i = start; i < end; i++) {
      const cd = candles[i];
      const cx = xFor(i);
      const up = cd.close >= cd.open;
      const col = up ? '#10b981' : '#ef4444';
      ctx.strokeStyle = col;
      ctx.fillStyle = col;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(cx, yFor(cd.high));
      ctx.lineTo(cx, yFor(cd.low));
      ctx.stroke();
      const yo = yFor(cd.open), yc = yFor(cd.close);
      ctx.fillRect(cx - bodyW / 2, Math.min(yo, yc), bodyW, Math.max(1.5, Math.abs(yc - yo)));
    }

    // EMA 20 & EMA 50 overlay lines
    const drawMa = (arr, color) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      let st = false;
      for (let i = start; i < end; i++) {
        if (arr[i] === null) continue;
        const x = xFor(i), y = yFor(arr[i]);
        if (!st) { ctx.moveTo(x, y); st = true; } else ctx.lineTo(x, y);
      }
      ctx.stroke();
    };
    drawMa(ta.ema20, '#38bdf8');
    drawMa(ta.ema50, '#a78bfa');

    // Indicator legend top-left inside plot
    ctx.font = 'bold 10.5px ui-monospace, SFMono-Regular, monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#38bdf8'; ctx.fillText('— EMA 20', padL + 8, padT + 14);
    ctx.fillStyle = '#a78bfa'; ctx.fillText('— EMA 50', padL + 82, padT + 14);
    ctx.fillStyle = '#3b82f6'; ctx.fillText('● Entry', padL + 156, padT + 14);
    ctx.fillStyle = '#ef4444'; ctx.fillText('--- Stop Loss', padL + 220, padT + 14);
    ctx.fillStyle = '#10b981'; ctx.fillText('--- TP1 / TP2 / TP3', padL + 318, padT + 14);

    // Percentage formatter for crisp inline annotation pills
    const pctFmt = (v) => (v >= 0 ? '+' : '') + v.toFixed(2) + '%';

    // Draw TP3, TP2, TP1, SL, Entry ONLY for qualifying ≥1:3 signals; otherwise show key S/R + Suppressed notice!
    const setups = isSuppressed
      ? [
          { y: yFor(idea.resistance), price: idea.resistance, color: '#ef4444', label: 'RES', subTag: `${TV.data.formatPrice(idea.resistance, asset.decimals)}`, isEntry: false },
          { y: yFor(idea.support), price: idea.support, color: '#10b981', label: 'SUP', subTag: `${TV.data.formatPrice(idea.support, asset.decimals)}`, isEntry: false }
        ]
      : [
          { y: yTP3, price: idea.tp3, color: '#10b981', label: 'TP3', subTag: `${pctFmt(idea.tp3Pct)} · ${idea.tp3R.toFixed(1)}R (${idea.tp3Src})`, isEntry: false },
          { y: yTP2, price: idea.tp2, color: '#10b981', label: 'TP2', subTag: `${pctFmt(idea.tp2Pct)} · ${idea.tp2R.toFixed(1)}R (${idea.tp2Src})`, isEntry: false },
          { y: yTP1, price: idea.tp1, color: '#34d399', label: 'TP1', subTag: `${pctFmt(idea.tp1Pct)} · ${idea.tp1R.toFixed(1)}R (${idea.tp1Src})`, isEntry: false },
          { y: ySL, price: idea.stopLoss, color: '#ef4444', label: 'SL', subTag: `${pctFmt(idea.stopLossPct)} Risk`, isEntry: false },
          { y: yEntry, price: idea.entry, color: '#3b82f6', label: idea.action === 'SELL' ? 'SHORT ENTRY' : 'LONG ENTRY', subTag: `${TV.data.formatPrice(idea.entry, asset.decimals)}`, isEntry: true }
        ];
    // Compute pill positions sorted top-to-bottom so adjacent pills never touch/overlap
    const sorted = setups.slice().sort((a, b) => a.y - b.y);
    sorted.forEach((s, i) => {
      s.pillY = Math.max(padT + 14, Math.min(padT + priceH - 12, s.y));
      if (i > 0 && s.pillY - sorted[i - 1].pillY < 24) {
        s.pillY = Math.min(padT + priceH - 12, sorted[i - 1].pillY + 24);
      }
    });
    for (let i = sorted.length - 2; i >= 0; i--) {
      if (sorted[i + 1].pillY - sorted[i].pillY < 24) {
        sorted[i].pillY = Math.max(padT + 14, sorted[i + 1].pillY - 24);
      }
    }
    if (isSuppressed) {
      // Place WAIT box cleanly in the largest open vertical gap between RES and SUP pills (zero overlap!)
      const bw = Math.min(boxW - 14, 212);
      const bh = 50;
      const bx = entryX + (boxW - bw) / 2;
      const topPill = sorted[0] ? sorted[0].pillY + 18 : padT + 12;
      const botPill = sorted[sorted.length - 1] ? sorted[sorted.length - 1].pillY - 18 : padT + priceH - 12;
      let by = (topPill + botPill) / 2 - bh / 2;
      if (botPill - topPill < bh + 8) {
        // Not enough room between RES and SUP -> place cleanly below SUP or above RES
        by = (sorted[sorted.length - 1].pillY + 18 + bh < padT + priceH - 4)
          ? sorted[sorted.length - 1].pillY + 18
          : Math.max(padT + 6, sorted[0].pillY - 18 - bh);
      }
      ctx.save();
      ctx.fillStyle = 'rgba(7, 12, 22, 0.94)';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, 8);
      else ctx.rect(bx, by, bw, bh);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 11px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('WAIT · MONITOR LEVELS', bx + bw / 2, by + 20);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '10px Inter, sans-serif';
      ctx.fillText(`R:R 1:${(idea.rr || 0).toFixed(2)} < 1:2.0 min`, bx + bw / 2, by + 37);
      ctx.restore();
    }
    setups.forEach((s) => {
      ctx.save();
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.isEntry ? 2 : 1.5;
      if (!s.isEntry) ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(s.isEntry ? padL : entryX - 24, s.y);
      ctx.lineTo(rightEdge, s.y);
      ctx.stroke();
      ctx.setLineDash([]);

      // Right price-scale solid badge using de-overlapped pillY
      const py = s.pillY;
      ctx.fillStyle = s.color;
      ctx.fillRect(rightEdge + 1, py - 9.5, padR - 4, 19);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10.5px ui-monospace, SFMono-Regular, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(TV.data.formatPrice(s.price, asset.decimals), rightEdge + 6, py + 3.5);

      // De-overlapped inline annotation pill inside the projection zone
      const txt = `${s.label}  ${s.subTag}`;
      ctx.font = 'bold 10.5px Inter, -apple-system, sans-serif';
      const tw = ctx.measureText(txt).width + 14;
      const lx = Math.max(entryX + 8, rightEdge - tw - 8);
      ctx.fillStyle = 'rgba(7, 12, 22, 0.94)';
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(lx, s.pillY - 10, tw, 20, 5);
      else ctx.rect(lx, s.pillY - 10, tw, 20);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = s.color === '#3b82f6' ? '#93c5fd' : s.color === '#ef4444' ? '#fca5a5' : '#6ee7b7';
      ctx.textAlign = 'left';
      ctx.fillText(txt, lx + 7, s.pillY + 3.5);
      ctx.restore();
    });

    // Distinct marker dot & arrow on entry candle
    ctx.fillStyle = '#3b82f6';
    ctx.beginPath(); ctx.arc(entryX, yEntry, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.6; ctx.stroke();

    // Right border line
    ctx.strokeStyle = 'rgba(148,163,184,0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(rightEdge, padT); ctx.lineTo(rightEdge, rsiTop + rsiH); ctx.stroke();

    // RSI (14) Subchart
    ctx.fillStyle = 'rgba(15,23,42,0.55)';
    ctx.fillRect(padL, rsiTop, iw, rsiH);
    ctx.strokeStyle = 'rgba(148,163,184,0.16)';
    ctx.strokeRect(padL, rsiTop, iw, rsiH);

    const yRsi = (v) => rsiTop + (1 - v / 100) * (rsiH - 8) + 4;
    ctx.fillStyle = 'rgba(239,68,68,0.10)';
    ctx.fillRect(padL, yRsi(100), iw, yRsi(70) - yRsi(100));
    ctx.fillStyle = 'rgba(16,185,129,0.10)';
    ctx.fillRect(padL, yRsi(30), iw, yRsi(0) - yRsi(30));

    [70, 50, 30].forEach((lv) => {
      ctx.strokeStyle = lv === 50 ? 'rgba(148,163,184,0.14)' : 'rgba(148,163,184,0.24)';
      ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(padL, yRsi(lv)); ctx.lineTo(rightEdge, yRsi(lv)); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#7c8ba1';
      ctx.font = '10px ui-monospace, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(String(lv), rightEdge + 8, yRsi(lv) + 3);
    });

    ctx.strokeStyle = '#a78bfa';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    let rs = false;
    for (let i = start; i < end; i++) {
      if (ta.rsiArr[i] === null) continue;
      const rx = xFor(i), ry = yRsi(ta.rsiArr[i]);
      if (!rs) { ctx.moveTo(rx, ry); rs = true; } else ctx.lineTo(rx, ry);
    }
    ctx.stroke();

    const lastRsi = ta.rsiArr[end - 1];
    ctx.fillStyle = '#c4b5fd';
    ctx.font = 'bold 10.5px ui-monospace, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`RSI(14)  ${lastRsi !== null ? lastRsi.toFixed(1) : '—'}  ${lastRsi > 70 ? '(Overbought)' : lastRsi < 30 ? '(Oversold)' : '(Neutral/Trending)'}`, padL + 8, rsiTop + 14);

    // Subtle projection label inside RSI box
    ctx.fillStyle = 'rgba(148,163,184,0.5)';
    ctx.textAlign = 'right';
    ctx.font = '10px Inter, -apple-system, sans-serif';
    ctx.fillText('Projection Zone →', rightEdge - 8, rsiTop + rsiH - 8);

    return canvas.toDataURL('image/png');
  }

  TV.chart = { createChart, sparkline, renderAnalysisChart };
})(window.TV = window.TV || {});
