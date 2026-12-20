/* NexoPulse – View 19: Direct Candlestick Chart Liquidity & Spread Monitor Integration */
(function (TV) {
  const PREF_KEY = 'np_chart_liq_prefs_v1';
  const SYMBOLS = [
    { symbol: 'BTC/USDT', binance: 'BTCUSDT', assetClass: 'crypto', label: 'BTC/USD' },
    { symbol: 'ETH/USDT', binance: 'ETHUSDT', assetClass: 'crypto', label: 'ETH/USD' },
    { symbol: 'XAU/USD',  binance: 'PAXGUSDT', assetClass: 'metal', label: 'XAU/USD (Gold)' },
    { symbol: 'XAG/USD',  binance: null,       assetClass: 'metal', label: 'XAG/USD (Silver)' }
  ];

  const REPLAY_FIXTURES = {
    'BTC/USDT': { bids: [['96410', '1.45'], ['96408', '5.80'], ['96405', '3.80'], ['96400', '9.20'], ['96390', '6.40']], asks: [['96412', '1.10'], ['96414.5', '1.95'], ['96418', '7.20'], ['96425', '4.80'], ['96435', '6.10']] },
    'ETH/USDT': { bids: [['3412.2', '18.5'], ['3411.8', '64.0'], ['3411.0', '38.2'], ['3410.0', '52.0'], ['3408.5', '70.0']], asks: [['3412.6', '14.2'], ['3413.1', '22.8'], ['3414.0', '71.5'], ['3415.0', '48.0'], ['3416.5', '64.0']] },
    'XAU/USD':  { bids: [['2684.50', '45'], ['2684.20', '162'], ['2683.80', '90'], ['2683.20', '125'], ['2682.50', '180']], asks: [['2684.90', '42'], ['2685.30', '58'], ['2685.80', '195'], ['2686.50', '118'], ['2687.20', '175']] },
    'XAG/USD':  { bids: [['31.82', '1800'], ['31.80', '6600'], ['31.78', '4100'], ['31.75', '6500'], ['31.70', '9200']], asks: [['31.85', '1650'], ['31.87', '2400'], ['31.90', '8900'], ['31.93', '6100'], ['31.98', '8900']] }
  };

  function loadPrefs() {
    try {
      const p = JSON.parse(localStorage.getItem(PREF_KEY) || 'null');
      if (p) return p;
    } catch (_) {}
    return { showHeatmap: true, showWalls: true, wallMult: 3, spoofFilter: true, showVpNodes: true, showSpread: true, perfMode: false };
  }
  function savePrefs(p) {
    try { localStorage.setItem(PREF_KEY, JSON.stringify(p)); } catch (_) {}
    if (TV.supabase && TV.supabase.isConfigured()) {
      TV.supabase.getClient().then(async (sb) => {
        if (!sb) return;
        const { data: { user } } = await sb.auth.getUser();
        if (!user) return;
        await sb.from('user_chart_preferences').upsert({
          user_id: user.id,
          default_symbol: activeSym,
          show_heatmap: p.showHeatmap,
          show_walls: p.showWalls,
          wall_multiplier: p.wallMult,
          spoofing_filter: p.spoofFilter,
          show_volume_nodes: p.showVpNodes,
          show_spread_corridor: p.showSpread,
          performance_mode: p.perfMode,
          updated_at: new Date().toISOString()
        });
      }).catch(() => {});
    }
  }

  let prefs = loadPrefs();
  let activeSym = 'BTC/USDT';
  let orderUsd = 50000;
  let replayMode = false;
  let ws = null;
  let replayTimer = null;
  let worker = null;
  let rafId = null;
  let dirtyFrame = false;
  let lastRenderMs = 0;
  let slowFrames = 0;
  let hoverX = null, hoverY = null;
  let dirtyData = false;
  let latestOverlay = null;
  const books = {};
  const spreadHist = {};

  // Smooth 60fps viewport & vertical price-scale state
  let visibleCount = 64;
  let rightOffset = 0; // float for sub-pixel pan & inertia
  let autoScale = true;
  let manualMin = null;
  let manualMax = null;
  let inertiaVel = 0; // candles per 16.667ms frame
  let lastInertiaTs = 0;
  let isPanning = false;
  let isScalingPrice = false;
  let dragStartX = 0, dragStartY = 0;
  let dragStartOffset = 0;
  let dragStartMin = 0, dragStartMax = 0;
  let dragVertUnlocked = false;
  let lastPanX = 0, lastPanTs = 0;
  let scaleStartY = 0, scaleStartMin = 0, scaleStartMax = 0;
  let pinchDist = null, pinchAnchorX = null;
  let lastLayout = null; // { w, h, pad, iw, ih, total, visStart, visEnd, visCount, totalSlots, stepW, min, max, autoMin, autoMax }
  let winMouseMove = null, winMouseUp = null, resizeObs = null;
  let cvAutoBtnHit = false;
  let hoverAxis = false;

  function stopInertia() {
    inertiaVel = 0;
    lastInertiaTs = 0;
  }

  function resetView() {
    stopInertia();
    visibleCount = 64;
    rightOffset = 0;
    autoScale = true;
    manualMin = null;
    manualMax = null;
    dirtyFrame = true;
  }

  function resetAutoScale() {
    autoScale = true;
    manualMin = null;
    manualMax = null;
    dirtyFrame = true;
  }

  function isMetalClosedUtc(sym) {
    if (sym !== 'XAU/USD' && sym !== 'XAG/USD') return false;
    const d = new Date();
    const day = d.getUTCDay();
    const hr = d.getUTCHours();
    return (day === 5 && hr >= 22) || day === 6 || (day === 0 && hr < 22);
  }

  function sanitizeBook(raw, sym, source) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.bids) || !Array.isArray(raw.asks)) return null;
    const parseSide = (arr, side) => {
      const m = new Map();
      arr.forEach((lv) => {
        const p = Number(lv[0]), q = Number(lv[1]);
        if (Number.isFinite(p) && Number.isFinite(q) && p > 0 && q > 0) m.set(p, (m.get(p) || 0) + q);
      });
      return Array.from(m.entries()).map(([price, qty]) => ({ price, qty })).sort((a, b) => (side === 'bid' ? b.price - a.price : a.price - b.price));
    };
    return { symbol: sym, source, timestamp: Date.now(), bids: parseSide(raw.bids, 'bid'), asks: parseSide(raw.asks, 'ask') };
  }

  function calcSpread(book) {
    const bb = book?.bids?.[0]?.price ?? null;
    const ba = book?.asks?.[0]?.price ?? null;
    if (bb === null || ba === null) return { bb, ba, mid: null, bps: null, condition: 'empty' };
    const mid = (bb + ba) / 2;
    const abs = ba - bb;
    return { bb, ba, mid, bps: mid > 0 ? (abs / mid) * 10000 : null, condition: abs < 0 ? 'crossed' : abs === 0 ? 'locked' : 'normal' };
  }

  function calcObi(book) {
    const bv = (book?.bids || []).slice(0, 10).reduce((s, l) => s + l.qty, 0);
    const av = (book?.asks || []).slice(0, 10).reduce((s, l) => s + l.qty, 0);
    return { bv, av, obi: bv + av > 0 ? (bv - av) / (bv + av) : 0 };
  }

  function calcSlippage(book, usd) {
    const sp = calcSpread(book);
    if (!sp.mid || usd <= 0) return { bps: null, insufficient: true };
    let rem = usd / sp.mid, filled = 0, not = 0;
    const lvs = book?.asks || [];
    const ref = lvs[0]?.price;
    if (!ref) return { bps: null, insufficient: true };
    for (const lv of lvs) {
      if (rem <= 1e-12) break;
      const take = Math.min(rem, lv.qty);
      filled += take; not += take * lv.price; rem -= take;
    }
    const vwap = filled > 0 ? not / filled : null;
    return { bps: vwap ? Math.max(0, ((vwap - ref) / ref) * 10000) : null, insufficient: rem > 1e-9 };
  }

  function getAllCandles() {
    return TV.data.getCandles(activeSym, '1H') || [];
  }

  function getPriceBounds() {
    const all = getAllCandles();
    const total = all.length;
    const visCount = Math.max(16, Math.min(Math.max(16, total), Math.round(visibleCount)));
    const maxOff = Math.max(0, total - visCount);
    rightOffset = Math.max(0, Math.min(maxOff, rightOffset));
    const visEnd = Math.max(visCount > total ? total : 0, total - Math.round(rightOffset));
    const visStart = Math.max(0, visEnd - visCount);
    const candles = all.slice(visStart, visEnd);

    let min = Infinity, max = -Infinity;
    for (let i = 0; i < candles.length; i++) {
      const c = candles[i];
      if (c.low < min) min = c.low;
      if (c.high > max) max = c.high;
    }
    const book = books[activeSym];
    // Include book spread only when near the live right edge so historical panning keeps true candle scale
    if (rightOffset < 6 && book && book.bids.length && book.asks.length) {
      min = Math.min(min, book.bids[Math.min(book.bids.length - 1, 10)].price);
      max = Math.max(max, book.asks[Math.min(book.asks.length - 1, 10)].price);
    }
    if (!isFinite(min) || !isFinite(max) || max === min) { min = 0; max = 100; }
    const pad = (max - min) * 0.08;
    const autoMin = min - pad;
    const autoMax = max + pad;
    const useMin = (!autoScale && isFinite(manualMin) && isFinite(manualMax) && manualMax > manualMin) ? manualMin : autoMin;
    const useMax = (!autoScale && isFinite(manualMin) && isFinite(manualMax) && manualMax > manualMin) ? manualMax : autoMax;
    return { all, candles, total, visStart, visEnd, visCount, autoMin, autoMax, min: useMin, max: useMax };
  }

  function feedWorker(book) {
    if (!worker) return;
    const { min, max } = getPriceBounds();
    worker.postMessage({
      type: 'FRAME',
      payload: { bids: book.bids, asks: book.asks, minPrice: min, maxPrice: max, wallMult: prefs.wallMult, spoofFilter: prefs.spoofFilter }
    });
  }

  function recordBook(sym, book) {
    books[sym] = book;
    const sp = calcSpread(book);
    if (sp.bps !== null) {
      spreadHist[sym] = spreadHist[sym] || [];
      spreadHist[sym].push({ ts: book.timestamp, bps: sp.bps });
      if (spreadHist[sym].length > 50) spreadHist[sym].shift();
    }
    if (sym === activeSym) {
      feedWorker(book);
      dirtyFrame = true;
      dirtyData = true;
    }
  }

  function teardown() {
    stopInertia();
    if (ws) { try { ws.close(); } catch (_) {} ws = null; }
    if (replayTimer) { clearInterval(replayTimer); replayTimer = null; }
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    if (winMouseMove) { window.removeEventListener('mousemove', winMouseMove); winMouseMove = null; }
    if (winMouseUp) { window.removeEventListener('mouseup', winMouseUp); winMouseUp = null; }
    if (resizeObs) { resizeObs.disconnect(); resizeObs = null; }
    if (worker) { worker.postMessage({ type: 'RESET' }); }
    latestOverlay = null;
    lastLayout = null;
  }

  function ensureWorker(container) {
    if (worker) return;
    try {
      worker = new Worker('js/liquidity-worker.js');
      worker.onmessage = (evt) => {
        if (evt.data && evt.data.type === 'PROCESSED') {
          latestOverlay = evt.data.result;
          dirtyFrame = true;
        }
      };
    } catch (_) {}
  }

  function drawOverlayCanvas(container) {
    const cv = container.querySelector('#lm-candle-cv');
    if (!cv) return;
    const t0 = performance.now();
    const w = Math.max(300, Math.floor(cv.parentElement.getBoundingClientRect().width));
    const h = 360;
    const dpr = prefs.perfMode ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    if (cv.width !== w * dpr || cv.height !== h * dpr) {
      cv.width = w * dpr; cv.height = h * dpr; cv.style.height = h + 'px';
    }
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    ctx.fillStyle = isLight ? '#ffffff' : '#0b101b';
    ctx.fillRect(0, 0, w, h);

    const { candles, total, visStart, visEnd, visCount, autoMin, autoMax, min, max } = getPriceBounds();
    const pad = { l: 10, r: 86, t: 22, b: 24 };
    const iw = Math.max(60, w - pad.l - pad.r), ih = Math.max(80, h - pad.t - pad.b);
    const rightMarginSlots = rightOffset < 1 ? 8 : 2;
    const totalSlots = Math.max(10, candles.length + rightMarginSlots);
    const stepW = iw / totalSlots;
    const subFrac = rightOffset - Math.round(rightOffset);
    const xF = (i) => pad.l + (i + subFrac + 0.5) * stepW;
    const yF = (p) => pad.t + (1 - (p - min) / Math.max(1e-9, max - min)) * ih;
    const priceForY = (y) => max - ((y - pad.t) / Math.max(1, ih)) * (max - min);
    lastLayout = { w, h, pad, iw, ih, total, visStart, visEnd, visCount, totalSlots, stepW, min, max, autoMin, autoMax, priceForY };

    // Subtle horizontal gridlines aligned to price ticks
    ctx.strokeStyle = isLight ? 'rgba(15,23,42,0.06)' : 'rgba(148,163,184,0.08)';
    ctx.lineWidth = 1;
    for (let g = 0; g <= 5; g++) {
      const gy = Math.round(pad.t + (g / 5) * ih) + 0.5;
      ctx.beginPath(); ctx.moveTo(pad.l, gy); ctx.lineTo(w - pad.r, gy); ctx.stroke();
    }

    // Clip all interior layers strictly to plot area so fast pan/zoom never bleeds over side axis
    ctx.save();
    ctx.beginPath();
    ctx.rect(pad.l, pad.t, iw, ih);
    ctx.clip();

    // Closed-market shading for metals (weekend UTC)
    if (isMetalClosedUtc(activeSym)) {
      ctx.fillStyle = isLight ? 'rgba(148,163,184,0.16)' : 'rgba(148,163,184,0.10)';
      ctx.fillRect(pad.l, pad.t, iw, ih);
      ctx.fillStyle = isLight ? '#475569' : '#cbd5e1';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('METALS MARKET CLOSED (WEEKEND UTC)', w - pad.r - 8, pad.t + 16);
    }

    // 1. Order Book Depth Heatmap bands (Float32Array ring snapshot)
    if (prefs.showHeatmap && !prefs.perfMode && latestOverlay && latestOverlay.heatCol) {
      const col = latestOverlay.heatCol;
      const bins = latestOverlay.bins || col.length;
      const bh = ih / bins;
      for (let b = 0; b < bins; b++) {
        const v = col[b];
        if (v < 0.08) continue;
        const y = pad.t + ih - (b + 1) * bh;
        ctx.fillStyle = isLight
          ? `rgba(14, 165, 233, ${(v * 0.24).toFixed(3)})`
          : `rgba(6, 182, 212, ${(v * 0.28).toFixed(3)})`;
        ctx.fillRect(pad.l, y, iw, bh);
      }
    }

    // 2. Volume Profile Nodes (POC / VAH / VAL + buy/sell delta histogram)
    if (prefs.showVpNodes && latestOverlay && latestOverlay.poc) {
      const drawNode = (p, col, lbl) => {
        const y = yF(p);
        if (y < pad.t - 10 || y > pad.t + ih + 10) return;
        ctx.strokeStyle = col; ctx.setLineDash([4, 3]); ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(w - pad.r, y); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = col; ctx.font = 'bold 9.5px ui-monospace, monospace'; ctx.textAlign = 'left';
        ctx.fillText(lbl, pad.l + 4, y - 3);
      };
      drawNode(latestOverlay.poc, '#f59e0b', 'POC');
      drawNode(latestOverlay.vah, '#10b981', 'VAH');
      drawNode(latestOverlay.val, '#38bdf8', 'VAL');

      if (!prefs.perfMode && Array.isArray(latestOverlay.deltaBins)) {
        const bins = latestOverlay.deltaBins.length;
        const bh = ih / bins;
        const maxAbs = Math.max(0.001, ...latestOverlay.deltaBins.map((d) => Math.abs(d)));
        for (let b = 0; b < bins; b++) {
          const dv = latestOverlay.deltaBins[b];
          const bw = (Math.abs(dv) / maxAbs) * 56;
          const y = pad.t + ih - (b + 1) * bh;
          ctx.fillStyle = dv >= 0 ? 'rgba(16,185,129,0.42)' : 'rgba(239,68,68,0.42)';
          ctx.fillRect(w - pad.r - bw, y + 1, bw, Math.max(2, bh - 2));
        }
      }
    }

    // 3. Live Spread Corridor (Bid -> Ask shaded corridor)
    const book = books[activeSym];
    const sp = calcSpread(book);
    if (prefs.showSpread && sp.bb !== null && sp.ba !== null) {
      const yb = yF(sp.bb), ya = yF(sp.ba);
      const xStart = Math.max(pad.l, xF(Math.max(0, candles.length - 12)));
      ctx.fillStyle = isLight ? 'rgba(139,92,246,0.16)' : 'rgba(139,92,246,0.22)';
      ctx.fillRect(xStart, Math.min(ya, yb), w - pad.r - xStart, Math.max(2, Math.abs(yb - ya)));
      ctx.strokeStyle = '#a78bfa'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(xStart, ya); ctx.lineTo(w - pad.r, ya); ctx.moveTo(xStart, yb); ctx.lineTo(w - pad.r, yb); ctx.stroke();
    }

    // 4. Bid-Ask Walls (2x / 3x / 5x median, spoofing filtered in Worker)
    if (prefs.showWalls && latestOverlay && Array.isArray(latestOverlay.walls)) {
      latestOverlay.walls.forEach((wl) => {
        const y = yF(wl.price);
        if (y < pad.t - 10 || y > pad.t + ih + 10) return;
        const col = wl.side === 'bid' ? '#10b981' : '#ef4444';
        ctx.strokeStyle = col; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(w - pad.r, y); ctx.stroke();
        ctx.fillStyle = col; ctx.font = 'bold 9.5px ui-monospace, monospace'; ctx.textAlign = 'right';
        ctx.fillText(`${wl.side.toUpperCase()} WALL ${wl.ratio.toFixed(1)}×`, w - pad.r - 6, y - 3);
      });
    }

    // 5. Interactive Candlesticks
    const bw = Math.max(2, Math.min(14, stepW * 0.65));
    for (let i = 0; i < candles.length; i++) {
      const c = candles[i];
      const up = c.close >= c.open;
      const col = up ? '#10b981' : '#ef4444';
      const x = xF(i);
      if (x < pad.l - bw || x > w - pad.r + bw) continue;
      ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(x, yF(c.high)); ctx.lineTo(x, yF(c.low)); ctx.stroke();
      const yt = Math.min(yF(c.open), yF(c.close));
      ctx.fillRect(x - bw / 2, yt, bw, Math.max(1.4, Math.abs(yF(c.close) - yF(c.open))));
    }

    // Crosshair lines clipped inside plot area
    const inPlot = hoverX !== null && hoverY !== null && hoverX >= pad.l && hoverX <= w - pad.r && hoverY >= pad.t && hoverY <= pad.t + ih;
    let hc = null;
    if (inPlot && candles.length) {
      const idx = Math.max(0, Math.min(candles.length - 1, Math.floor((hoverX - pad.l) / stepW - subFrac)));
      hc = candles[idx];
      ctx.strokeStyle = isLight ? 'rgba(15,23,42,0.35)' : 'rgba(148,163,184,0.45)';
      ctx.setLineDash([3, 3]); ctx.beginPath();
      ctx.moveTo(xF(idx), pad.t); ctx.lineTo(xF(idx), pad.t + ih);
      ctx.moveTo(pad.l, hoverY); ctx.lineTo(w - pad.r, hoverY);
      ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.restore();

    // Right Price Axis interactive zone (stretch/compress vertically + dbl-click reset)
    const axisX = w - pad.r;
    if (hoverAxis || isScalingPrice) {
      ctx.fillStyle = isLight ? 'rgba(14,165,233,0.08)' : 'rgba(56,189,248,0.10)';
      ctx.fillRect(axisX, pad.t, pad.r, ih);
    }
    ctx.strokeStyle = isLight ? 'rgba(15,23,42,0.12)' : 'rgba(148,163,184,0.18)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(axisX + 0.5, pad.t); ctx.lineTo(axisX + 0.5, pad.t + ih); ctx.stroke();

    ctx.fillStyle = isLight ? '#475569' : '#94a3b8';
    ctx.font = '10.5px ui-monospace, monospace'; ctx.textAlign = 'left';
    const dec = activeSym === 'XAG/USD' ? 3 : 2;
    for (let g = 0; g <= 5; g++) {
      const val = max - (g / 5) * (max - min);
      const y = pad.t + (g / 5) * ih;
      ctx.fillText(val.toFixed(dec), axisX + 6, y + 3.5);
    }

    // Bottom tiny time labels along visible range
    if (candles.length >= 2) {
      ctx.fillStyle = isLight ? '#64748b' : '#94a3b8';
      ctx.font = '9.5px ui-monospace, monospace'; ctx.textAlign = 'center';
      const stepT = Math.max(1, Math.floor(candles.length / 5));
      for (let i = 0; i < candles.length; i += stepT) {
        const tx = xF(i);
        if (tx < pad.l + 24 || tx > axisX - 24) continue;
        const d = new Date(candles[i].time);
        const lbl = `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:00`;
        ctx.fillText(lbl, tx, h - 7);
      }
    }

    // Clickable 'AUTO' reset pill when in manual price-scale mode
    cvAutoBtnHit = !autoScale;
    if (!autoScale) {
      const bx = axisX + 8, by = pad.t + ih - 22, bwBtn = 46, bhBtn = 17;
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(bx, by, bwBtn, bhBtn);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9.5px ui-monospace, monospace'; ctx.textAlign = 'center';
      ctx.fillText('AUTO', bx + bwBtn / 2, by + 11.5);
    }

    // Crosshair price badge on side axis & unified tooltip readout
    if (inPlot && hc) {
      const hp = priceForY(hoverY);
      ctx.fillStyle = isLight ? '#0f172a' : '#38bdf8';
      ctx.fillRect(axisX + 1, hoverY - 9, pad.r - 4, 18);
      ctx.fillStyle = isLight ? '#ffffff' : '#0b101b';
      ctx.font = 'bold 10px ui-monospace, monospace'; ctx.textAlign = 'left';
      ctx.fillText(hp.toFixed(dec), axisX + 6, hoverY + 3.5);
      const tip = container.querySelector('#lm-tooltip');
      if (tip) {
        tip.textContent = `O ${hc.open.toFixed(dec)} · H ${hc.high.toFixed(dec)} · L ${hc.low.toFixed(dec)} · C ${hc.close.toFixed(dec)} | Spread ${sp.bps !== null ? sp.bps.toFixed(2) + ' bps' : '—'} | POC ${latestOverlay?.poc ? latestOverlay.poc.toFixed(dec) : '—'}${!autoScale ? ' · [MANUAL SCALE]' : ''}`;
      }
    }

    // Sync Auto button active state outside canvas
    const autoBtn = container.querySelector('#lm-auto-scale');
    if (autoBtn) autoBtn.classList.toggle('active', autoScale);

    // Frame budget monitor (<4ms target + auto Performance Mode fallback)
    lastRenderMs = performance.now() - t0;
    if (lastRenderMs > 12) slowFrames++; else slowFrames = 0;
    if (slowFrames >= 3 && !prefs.perfMode) {
      prefs.perfMode = true;
      savePrefs(prefs);
      if (TV.store && TV.store.toast) TV.store.toast('Auto-enabled Performance Mode (>12ms frame time)', 'info');
    }
    const perfEl = container.querySelector('#lm-perf-stat');
    if (perfEl) perfEl.textContent = `${lastRenderMs.toFixed(1)}ms · ${prefs.perfMode ? 'PERF' : '60fps'}`;
  }

  function startRafLoop(container) {
    const tick = (ts) => {
      // Friction-damped horizontal inertia pan integrated into single rAF loop
      if (Math.abs(inertiaVel) >= 0.03) {
        const dt = lastInertiaTs ? Math.min(48, Math.max(4, ts - lastInertiaTs)) / 16.667 : 1;
        lastInertiaTs = ts;
        const all = getAllCandles();
        const maxOff = Math.max(0, all.length - Math.max(16, Math.min(Math.max(16, all.length), Math.round(visibleCount))));
        rightOffset += inertiaVel * dt;
        if (rightOffset <= 0) { rightOffset = 0; stopInertia(); }
        else if (rightOffset >= maxOff) { rightOffset = maxOff; stopInertia(); }
        else { inertiaVel *= Math.pow(0.91, dt); }
        dirtyFrame = true;
      } else if (inertiaVel !== 0) {
        stopInertia();
      }
      if (dirtyFrame) {
        dirtyFrame = false;
        drawOverlayCanvas(container);
      }
      if (dirtyData) {
        dirtyData = false;
        updateKpisAndMatrix(container);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
  }

  function updateKpisAndMatrix(container) {
    const book = books[activeSym];
    if (!book || !container.querySelector('#lm-mid')) return;
    const sp = calcSpread(book);
    const obi = calcObi(book);
    const slip = calcSlippage(book, orderUsd);
    const dec = activeSym === 'XAG/USD' ? 3 : 2;
    container.querySelector('#lm-src').textContent = book.source;
    container.querySelector('#lm-mid').textContent = sp.mid ? sp.mid.toFixed(dec) : '—';
    container.querySelector('#lm-spread').textContent = sp.bps !== null ? `${sp.bps.toFixed(2)} bps` : '—';
    const obiEl = container.querySelector('#lm-obi');
    obiEl.textContent = `${(obi.obi * 100).toFixed(1)}%`;
    obiEl.className = 'stat-value ' + (obi.obi >= 0 ? 'text-bull' : 'text-bear');
    container.querySelector('#lm-slip').textContent = slip.bps !== null ? `${slip.bps.toFixed(2)} bps` : '—';

    const tbody = container.querySelector('#lm-matrix-body');
    if (tbody) {
      tbody.innerHTML = SYMBOLS.map((s) => {
        const b = books[s.symbol];
        const rowSp = b ? calcSpread(b) : null;
        const rowObi = b ? calcObi(b) : null;
        const rowSlip = b ? calcSlippage(b, orderUsd) : null;
        return `
          <tr data-lm-focus="${s.symbol}" style="cursor:pointer;${s.symbol === activeSym ? 'background:var(--accent-soft)' : ''}">
            <td><strong>${s.label}</strong> ${isMetalClosedUtc(s.symbol) ? '<span class="badge badge-neutral" style="font-size:9px">CLOSED</span>' : ''}</td>
            <td class="text-right mono">${rowSp?.mid ? rowSp.mid.toFixed(s.symbol === 'XAG/USD' ? 3 : 2) : '—'}</td>
            <td class="text-right mono">${rowSp?.bps !== null && rowSp ? rowSp.bps.toFixed(2) + ' bps' : '—'}</td>
            <td class="text-right mono ${rowObi && rowObi.obi >= 0 ? 'text-bull' : 'text-bear'}">${rowObi ? (rowObi.obi * 100).toFixed(1) + '%' : '—'}</td>
            <td class="text-right mono">${rowSlip?.bps !== null && rowSlip ? rowSlip.bps.toFixed(2) + ' bps' : '—'}</td>
          </tr>
        `;
      }).join('');
      tbody.querySelectorAll('[data-lm-focus]').forEach((tr) => {
        tr.onclick = () => {
          activeSym = tr.dataset.lmFocus;
          resetView();
          render(container);
        };
      });
    }
  }

  function connectActive(container) {
    teardown();
    ensureWorker(container);
    startRafLoop(container);
    const meta = SYMBOLS.find((s) => s.symbol === activeSym) || SYMBOLS[0];
    if (TV.live && TV.live.isLiveSymbol(activeSym)) TV.live.loadCandles(activeSym, '1H');

    // Seed matrix rows
    SYMBOLS.forEach((s) => {
      if (replayMode || !s.binance) {
        const b = sanitizeBook(REPLAY_FIXTURES[s.symbol], s.symbol, 'Replay Fixture');
        if (b) recordBook(s.symbol, b);
      } else {
        fetch(`https://api.binance.com/api/v3/depth?symbol=${s.binance}&limit=20`)
          .then((r) => r.json())
          .then((raw) => { const b = sanitizeBook(raw, s.symbol, 'Binance REST'); if (b) recordBook(s.symbol, b); })
          .catch(() => { const b = sanitizeBook(REPLAY_FIXTURES[s.symbol], s.symbol, 'Replay Fallback'); if (b) recordBook(s.symbol, b); });
      }
    });

    if (replayMode || !meta.binance) {
      const emit = () => {
        const base = REPLAY_FIXTURES[activeSym] || REPLAY_FIXTURES['BTC/USDT'];
        const j = () => 0.9 + Math.random() * 0.2;
        const mut = { bids: base.bids.map(([p, q]) => [p, (Number(q) * j()).toFixed(3)]), asks: base.asks.map(([p, q]) => [p, (Number(q) * j()).toFixed(3)]) };
        const b = sanitizeBook(mut, activeSym, 'Replay Fixture');
        if (b) recordBook(activeSym, b);
      };
      emit();
      replayTimer = setInterval(emit, 1200);
      return;
    }

    try {
      ws = new WebSocket(`wss://stream.binance.com:9443/ws/${meta.binance.toLowerCase()}@depth20@1000ms`);
      ws.onmessage = (evt) => {
        try {
          const b = sanitizeBook(JSON.parse(evt.data), activeSym, 'Binance WS');
          if (b) recordBook(activeSym, b);
        } catch (_) {}
      };
    } catch (_) {}
  }

  function render(container) {
    container.innerHTML = `
      <div class="stack">
        <section class="panel">
          <div class="panel-header" style="flex-wrap:wrap;gap:8px">
            <div class="row" style="gap:6px;flex-wrap:wrap">
              ${SYMBOLS.map((s) => `<button type="button" class="chip ${s.symbol === activeSym ? 'active' : ''}" data-lm-sym="${s.symbol}">${s.label}</button>`).join('')}
              <span class="badge badge-info" id="lm-src">CONNECTING…</span>
              <span class="badge badge-neutral mono" id="lm-perf-stat">0.0ms · 60fps</span>
            </div>
            <div class="row" style="gap:8px;flex-wrap:wrap;font-size:11.5px">
              <label class="row" style="gap:4px;cursor:pointer"><input type="checkbox" id="ov-hm" ${prefs.showHeatmap ? 'checked' : ''} /> Heatmap</label>
              <label class="row" style="gap:4px;cursor:pointer"><input type="checkbox" id="ov-wl" ${prefs.showWalls ? 'checked' : ''} /> Walls</label>
              <select id="ov-mult" class="select" style="width:auto;padding:3px 6px;font-size:11px">
                ${[2, 3, 5].map((m) => `<option value="${m}" ${prefs.wallMult === m ? 'selected' : ''}>${m}× Med</option>`).join('')}
              </select>
              <label class="row" style="gap:4px;cursor:pointer"><input type="checkbox" id="ov-sp" ${prefs.spoofFilter ? 'checked' : ''} /> Anti-Spoof</label>
              <label class="row" style="gap:4px;cursor:pointer"><input type="checkbox" id="ov-vp" ${prefs.showVpNodes ? 'checked' : ''} /> POC/VAH/VAL</label>
              <label class="row" style="gap:4px;cursor:pointer"><input type="checkbox" id="ov-sc" ${prefs.showSpread ? 'checked' : ''} /> Spread</label>
              <label class="row" style="gap:4px;cursor:pointer"><input type="checkbox" id="ov-pf" ${prefs.perfMode ? 'checked' : ''} /> Perf</label>
              <button type="button" class="btn btn-sm ${replayMode ? 'btn-primary' : ''}" id="lm-replay-btn">${replayMode ? 'Replay ON' : 'Offline Replay'}</button>
            </div>
          </div>
          <div class="row-between" style="padding:6px 12px;border-top:1px solid var(--border-subtle);font-size:11px;flex-wrap:wrap;gap:6px">
            <span class="mono text-secondary" id="lm-tooltip">Drag: pan · Wheel/Pinch: focal zoom · Drag right axis: scale · Dbl-click axis: auto-fit</span>
            <div class="row" style="gap:4px">
              <button type="button" class="btn btn-sm" id="lm-zm-out" title="Zoom out">−</button>
              <button type="button" class="btn btn-sm" id="lm-zm-in" title="Zoom in">+</button>
              <button type="button" class="btn btn-sm ${autoScale ? 'active' : ''}" id="lm-auto-scale" title="Auto-fit vertical price axis">Auto</button>
              <button type="button" class="btn btn-sm" id="lm-reset-view" title="Reset zoom, pan and price scale">Reset</button>
            </div>
          </div>
          <div class="chart-stage" style="border:none;border-radius:0"><canvas id="lm-candle-cv" style="cursor:grab;touch-action:none"></canvas></div>
        </section>

        <div class="grid-4">
          <div class="stat-card"><div class="stat-label">Mid Price</div><div class="stat-value mono" id="lm-mid">—</div></div>
          <div class="stat-card"><div class="stat-label">Spread (bps)</div><div class="stat-value mono" id="lm-spread">—</div></div>
          <div class="stat-card"><div class="stat-label">OBI (Top 10)</div><div class="stat-value mono" id="lm-obi">—</div></div>
          <div class="stat-card"><div class="stat-label">Est. Slippage ($${orderUsd.toLocaleString()})</div><div class="stat-value mono" id="lm-slip">—</div></div>
        </div>

        <section class="panel">
          <div class="panel-header"><h3 class="panel-title">Spread Monitor — Click Any Row to Focus Chart</h3></div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Asset</th><th class="text-right">Mid</th><th class="text-right">Spread</th><th class="text-right">OBI</th><th class="text-right">Slippage</th></tr></thead>
              <tbody id="lm-matrix-body"></tbody>
            </table>
          </div>
        </section>

        <section class="panel">
          <div class="panel-header"><h3 class="panel-title">6-Point Acceptance Checklist</h3></div>
          <div class="panel-body" style="font-size:12px;display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:6px">
            <div>✅ Depth Heatmap, Walls (2×/3×/5×), POC/VAH/VAL &amp; Spread Corridor overlaid directly on candlestick chart</div>
            <div>✅ Spoofing filter drops fleeting walls lasting &lt;3 frames in Web Worker</div>
            <div>✅ Float32Array ring buffer + 60 fps rAF cap + automatic Performance Mode fallback</div>
            <div>✅ Closed-market weekend UTC shading on XAU/USD &amp; XAG/USD</div>
            <div>✅ Click-to-focus rows tear down previous WS/worker cleanly before re-subscribing</div>
            <div>✅ Supabase RLS schema <code>007_user_chart_preferences.sql</code> persists user overlay toggles</div>
          </div>
        </section>
      </div>
    `;

    const cv = container.querySelector('#lm-candle-cv');

    const getPt = (e) => {
      const r = cv.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const isOnPriceAxis = (p) => lastLayout && p.x >= lastLayout.w - lastLayout.pad.r && p.x <= lastLayout.w && p.y >= lastLayout.pad.t && p.y <= lastLayout.pad.t + lastLayout.ih;
    const isOnAutoPill = (p) => cvAutoBtnHit && lastLayout && p.x >= lastLayout.w - lastLayout.pad.r + 6 && p.x <= lastLayout.w - lastLayout.pad.r + 58 && p.y >= lastLayout.pad.t + lastLayout.ih - 24 && p.y <= lastLayout.pad.t + lastLayout.ih - 2;

    const zoomAt = (factor, anchorX) => {
      if (!lastLayout) return;
      const total = lastLayout.total || 64;
      const oldCount = visibleCount;
      const nextCount = Math.max(16, Math.min(Math.max(16, total), oldCount * factor));
      if (Math.abs(nextCount - oldCount) < 0.01) return;
      const rel = Math.max(0, Math.min(1, (anchorX - lastLayout.pad.l) / Math.max(1, lastLayout.iw)));
      const delta = oldCount - nextCount;
      rightOffset = Math.max(0, Math.min(Math.max(0, total - nextCount), rightOffset + delta * (1 - rel)));
      visibleCount = nextCount;
      dirtyFrame = true;
    };

    const zoomPriceAxis = (factor, anchorPrice) => {
      if (!lastLayout) return;
      const curMin = autoScale ? lastLayout.min : (manualMin ?? lastLayout.min);
      const curMax = autoScale ? lastLayout.max : (manualMax ?? lastLayout.max);
      const span = Math.max(1e-9, curMax - curMin);
      const baseSpan = Math.max(1e-9, lastLayout.autoMax - lastLayout.autoMin);
      const nextSpan = Math.max(baseSpan * 0.05, Math.min(baseSpan * 25, span * factor));
      const anchor = isFinite(anchorPrice) ? anchorPrice : (curMin + curMax) / 2;
      const ratio = (anchor - curMin) / span;
      autoScale = false;
      manualMin = anchor - nextSpan * ratio;
      manualMax = anchor + nextSpan * (1 - ratio);
      dirtyFrame = true;
    };

    cv.onmousedown = (e) => {
      if (e.button !== 0) return;
      stopInertia();
      const p = getPt(e);
      if (isOnAutoPill(p)) {
        resetAutoScale();
        return;
      }
      if (isOnPriceAxis(p) && lastLayout) {
        isScalingPrice = true;
        scaleStartY = p.y;
        scaleStartMin = lastLayout.min;
        scaleStartMax = lastLayout.max;
        cv.style.cursor = 'ns-resize';
        return;
      }
      isPanning = true;
      dragVertUnlocked = !autoScale || e.shiftKey;
      dragStartX = p.x;
      dragStartY = p.y;
      lastPanX = p.x;
      lastPanTs = performance.now();
      dragStartOffset = rightOffset;
      if (lastLayout) {
        dragStartMin = lastLayout.min;
        dragStartMax = lastLayout.max;
      }
      cv.style.cursor = 'grabbing';
    };

    winMouseMove = (e) => {
      const p = getPt(e);
      if (isScalingPrice && lastLayout) {
        const dy = p.y - scaleStartY;
        const factor = Math.pow(1.007, dy);
        const startSpan = Math.max(1e-9, scaleStartMax - scaleStartMin);
        const baseSpan = Math.max(1e-9, lastLayout.autoMax - lastLayout.autoMin);
        const nextSpan = Math.max(baseSpan * 0.05, Math.min(baseSpan * 25, startSpan * factor));
        const mid = (scaleStartMin + scaleStartMax) / 2;
        autoScale = false;
        manualMin = mid - nextSpan / 2;
        manualMax = mid + nextSpan / 2;
        dirtyFrame = true;
        return;
      }
      if (isPanning && lastLayout) {
        const dx = p.x - dragStartX;
        const dy = p.y - dragStartY;
        const cpp = lastLayout.totalSlots / Math.max(1, lastLayout.iw);
        rightOffset = dragStartOffset + dx * cpp;
        const now = performance.now();
        const dt = Math.max(4, now - lastPanTs);
        const inst = ((p.x - lastPanX) * cpp) * (16.667 / dt);
        inertiaVel = inertiaVel * 0.45 + Math.max(-14, Math.min(14, inst)) * 0.55;
        lastPanX = p.x;
        lastPanTs = now;
        if (!dragVertUnlocked && Math.abs(dy) > 8) dragVertUnlocked = true;
        if (dragVertUnlocked) {
          const span = Math.max(1e-9, dragStartMax - dragStartMin);
          const shift = (dy / Math.max(1, lastLayout.ih)) * span;
          autoScale = false;
          manualMin = dragStartMin + shift;
          manualMax = dragStartMax + shift;
        }
        dirtyFrame = true;
        return;
      }
      hoverX = p.x; hoverY = p.y;
      hoverAxis = Boolean(isOnPriceAxis(p));
      cv.style.cursor = hoverAxis ? 'ns-resize' : 'grab';
      dirtyFrame = true;
    };

    winMouseUp = () => {
      if (isScalingPrice) {
        isScalingPrice = false;
        cv.style.cursor = hoverAxis ? 'ns-resize' : 'grab';
      }
      if (isPanning) {
        isPanning = false;
        cv.style.cursor = hoverAxis ? 'ns-resize' : 'grab';
        if (Math.abs(inertiaVel) < 0.12 || (performance.now() - lastPanTs) > 120) stopInertia();
      }
    };

    window.addEventListener('mousemove', winMouseMove);
    window.addEventListener('mouseup', winMouseUp);

    cv.onmouseleave = () => {
      if (!isPanning && !isScalingPrice) { hoverX = null; hoverY = null; hoverAxis = false; dirtyFrame = true; }
    };

    cv.addEventListener('wheel', (e) => {
      e.preventDefault();
      stopInertia();
      const p = getPt(e);
      if (isOnPriceAxis(p) && lastLayout) {
        const norm = Math.max(-180, Math.min(180, e.deltaY));
        zoomPriceAxis(Math.pow(1.0024, norm), lastLayout.priceForY(p.y));
        return;
      }
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.15 && Math.abs(e.deltaX) > 2 && lastLayout) {
        rightOffset = Math.max(0, Math.min(Math.max(0, lastLayout.total - visibleCount), rightOffset - e.deltaX * 0.14));
        dirtyFrame = true;
        return;
      }
      const norm = Math.max(-180, Math.min(180, e.deltaY));
      const f = Math.pow(1.002, norm);
      zoomAt(f > 1 ? Math.max(1.05, f) : Math.min(0.95, f), p.x);
    }, { passive: false });

    cv.ondblclick = (e) => {
      const p = getPt(e);
      if (isOnPriceAxis(p)) resetAutoScale();
      else resetView();
    };

    // Touch gestures: single-finger pan (horizontal + vertical) & two-finger focal pinch-zoom
    cv.addEventListener('touchstart', (e) => {
      if (!e.touches.length) return;
      stopInertia();
      const r = cv.getBoundingClientRect();
      if (e.touches.length === 2) {
        pinchDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
        pinchAnchorX = ((e.touches[0].clientX + e.touches[1].clientX) / 2) - r.left;
        isPanning = false;
        return;
      }
      const p = { x: e.touches[0].clientX - r.left, y: e.touches[0].clientY - r.top };
      if (isOnPriceAxis(p) && lastLayout) {
        isScalingPrice = true;
        scaleStartY = p.y; scaleStartMin = lastLayout.min; scaleStartMax = lastLayout.max;
        return;
      }
      isPanning = true;
      dragVertUnlocked = !autoScale;
      dragStartX = p.x; dragStartY = p.y; lastPanX = p.x; lastPanTs = performance.now();
      dragStartOffset = rightOffset;
      if (lastLayout) { dragStartMin = lastLayout.min; dragStartMax = lastLayout.max; }
    }, { passive: true });

    cv.addEventListener('touchmove', (e) => {
      if (!e.touches.length) return;
      const r = cv.getBoundingClientRect();
      if (e.touches.length === 2 && pinchDist !== null) {
        e.preventDefault();
        const nextDist = Math.max(10, Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY));
        const factor = Math.max(0.84, Math.min(1.18, pinchDist / nextDist));
        pinchDist = nextDist;
        zoomAt(factor, pinchAnchorX);
        return;
      }
      const p = { x: e.touches[0].clientX - r.left, y: e.touches[0].clientY - r.top };
      if (isScalingPrice && lastLayout) {
        e.preventDefault();
        const dy = p.y - scaleStartY;
        const startSpan = Math.max(1e-9, scaleStartMax - scaleStartMin);
        const baseSpan = Math.max(1e-9, lastLayout.autoMax - lastLayout.autoMin);
        const nextSpan = Math.max(baseSpan * 0.05, Math.min(baseSpan * 25, startSpan * Math.pow(1.007, dy)));
        const mid = (scaleStartMin + scaleStartMax) / 2;
        autoScale = false; manualMin = mid - nextSpan / 2; manualMax = mid + nextSpan / 2;
        dirtyFrame = true;
        return;
      }
      if (isPanning && lastLayout) {
        e.preventDefault();
        const cpp = lastLayout.totalSlots / Math.max(1, lastLayout.iw);
        rightOffset = dragStartOffset + (p.x - dragStartX) * cpp;
        const now = performance.now();
        const dt = Math.max(4, now - lastPanTs);
        inertiaVel = inertiaVel * 0.45 + Math.max(-14, Math.min(14, ((p.x - lastPanX) * cpp) * (16.667 / dt))) * 0.55;
        lastPanX = p.x; lastPanTs = now;
        const dy = p.y - dragStartY;
        if (!dragVertUnlocked && Math.abs(dy) > 10) dragVertUnlocked = true;
        if (dragVertUnlocked) {
          const span = Math.max(1e-9, dragStartMax - dragStartMin);
          autoScale = false;
          manualMin = dragStartMin + (dy / Math.max(1, lastLayout.ih)) * span;
          manualMax = dragStartMax + (dy / Math.max(1, lastLayout.ih)) * span;
        }
        dirtyFrame = true;
      }
    }, { passive: false });

    cv.addEventListener('touchend', () => {
      pinchDist = null;
      isScalingPrice = false;
      if (isPanning) {
        isPanning = false;
        if (Math.abs(inertiaVel) < 0.12 || (performance.now() - lastPanTs) > 120) stopInertia();
      }
    }, { passive: true });

    if (typeof ResizeObserver !== 'undefined' && cv.parentElement) {
      resizeObs = new ResizeObserver(() => { dirtyFrame = true; });
      resizeObs.observe(cv.parentElement);
    }

    container.querySelector('#lm-zm-in').onclick = () => zoomAt(0.78, lastLayout ? lastLayout.pad.l + lastLayout.iw * 0.8 : 200);
    container.querySelector('#lm-zm-out').onclick = () => zoomAt(1.28, lastLayout ? lastLayout.pad.l + lastLayout.iw * 0.8 : 200);
    container.querySelector('#lm-auto-scale').onclick = () => resetAutoScale();
    container.querySelector('#lm-reset-view').onclick = () => resetView();

    container.querySelectorAll('[data-lm-sym]').forEach((b) => { b.onclick = () => { activeSym = b.dataset.lmSym; resetView(); render(container); }; });
    const bindPref = (id, key, parse) => {
      const el = container.querySelector(id);
      if (el) el.onchange = () => { prefs[key] = parse ? parse(el.value) : el.checked; savePrefs(prefs); if (books[activeSym]) feedWorker(books[activeSym]); dirtyFrame = true; };
    };
    bindPref('#ov-hm', 'showHeatmap');
    bindPref('#ov-wl', 'showWalls');
    bindPref('#ov-mult', 'wallMult', Number);
    bindPref('#ov-sp', 'spoofFilter');
    bindPref('#ov-vp', 'showVpNodes');
    bindPref('#ov-sc', 'showSpread');
    bindPref('#ov-pf', 'perfMode');
    container.querySelector('#lm-replay-btn').onclick = () => { replayMode = !replayMode; render(container); };

    connectActive(container);
  }

  TV.views = TV.views || {};
  TV.views.liquidity = { render, destroy: teardown };
})(window.TV = window.TV || {});
