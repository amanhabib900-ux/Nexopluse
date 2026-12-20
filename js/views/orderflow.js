/* NexoPulse – View 11: Order Flow Pro (100% Authentic Live Binance Depth, Heatmap, Footprint, VPVR & CVD) */
(function (TV) {
  let activeTool = 'all'; // 'all' | 'heatmap' | 'footprint'
  let previewUnlocked = false;
  let unsubscribe = null;
  let repaintTimer = null;
  let dirtyDepth = false;
  let dirtyTrade = false;
  let fpMinutes = 1;

  function render(container) {
    cleanup();
    const rawSym = TV.store.state.selectedSymbol;
    const sym = TV.live && TV.live.isLiveSymbol(rawSym) ? rawSym : 'BTC/USDT';
    if (sym !== rawSym) TV.store.state.selectedSymbol = sym;
    const asset = TV.data.getAsset(sym);
    const hasPro = TV.billing.hasProAccess();
    const unlocked = hasPro || previewUnlocked;

    container.innerHTML = `
      <div class="stack">
        <!-- Toolbar -->
        <section class="panel">
          <div class="panel-header">
            <div class="row" style="gap:10px;flex-wrap:wrap">
              <select id="of-sym" class="select" style="width:auto;font-weight:700" aria-label="Order Flow Symbol">
                ${TV.data.market.assets.filter((a) => a.category === 'crypto' || a.symbol === 'XAU/USD').map((a) =>
                  `<option value="${a.symbol}" ${a.symbol === sym ? 'selected' : ''}>${a.symbol === 'XAU/USD' ? '🥇 ' : ''}${a.symbol} — ${a.name}</option>`
                ).join('')}
              </select>
              <span id="of-src-badge" class="badge badge-info">CONNECTING LIVE…</span>
              <span class="mono" id="of-live-px" style="font-weight:700;font-size:14.5px">${TV.data.formatPrice(asset.price, asset.decimals)}</span>
              <span class="text-muted mono" style="font-size:11px" id="of-stream-stats">Initializing real stream…</span>
            </div>
            <div class="row" style="gap:7px;flex-wrap:wrap">
              <div class="seg-group">
                <button class="seg-btn ${activeTool === 'all' ? 'active' : ''}" data-of-view="all">All Panels</button>
                <button class="seg-btn ${activeTool === 'heatmap' ? 'active' : ''}" data-of-view="heatmap">Heatmap</button>
                <button class="seg-btn ${activeTool === 'footprint' ? 'active' : ''}" data-of-view="footprint">Footprint</button>
              </div>
              <button class="btn btn-sm" id="of-refresh">${TV.icon('refresh', 13)} Sync</button>
              ${hasPro ? `<span class="badge badge-bull">PRO ACTIVE</span>` : `<button class="btn btn-sm btn-primary" id="of-upgrade-btn">${TV.icon('sparkle', 13)} Upgrade Pro</button>`}
            </div>
          </div>
        </section>

        ${!unlocked ? `
          <section class="panel" style="position:relative;overflow:hidden">
            <div class="panel-body" style="text-align:center;padding:38px 24px;background:radial-gradient(circle at 50% 0%, rgba(139,92,246,0.16), transparent 65%)">
              <span class="badge badge-purple" style="margin-bottom:10px">PRO ORDER FLOW SUITE</span>
              <h2 style="margin:0 0 8px;font-size:22px">Authentic Real-Time Heatmap, Footprint & Liquidity</h2>
              <p class="text-secondary" style="max-width:580px;margin:0 auto 20px;font-size:13.5px">
                Streams 100% live Binance WebSocket order-book depth snapshots (<code>@depth20@1000ms</code>) and aggressive trades (<code>@aggTrade</code>) — zero duplicate or placeholder visuals.
              </p>
              <div class="row" style="justify-content:center;gap:10px;margin-bottom:16px">
                <button class="btn btn-primary" id="of-unlock-pro">${TV.icon('shield', 14)} Upgrade to Pro</button>
                <button class="btn" id="of-try-preview">${TV.icon('eye', 14)} Preview Live Stream</button>
                <button class="btn btn-ghost" id="of-view-plans">Compare Plans</button>
              </div>
              <div class="grid-4" style="max-width:860px;margin:18px auto 0;text-align:left">
                <div class="stat-card"><strong style="font-size:13px">Live Heatmap</strong><span class="text-muted" style="font-size:11.5px">Real 1s resting liquidity walls</span></div>
                <div class="stat-card"><strong style="font-size:13px">True Footprint</strong><span class="text-muted" style="font-size:11.5px">1,000+ real Bid × Ask trades</span></div>
                <div class="stat-card"><strong style="font-size:13px">Liquidity Metrics</strong><span class="text-muted" style="font-size:11.5px">Bid/Ask walls & imbalance %</span></div>
                <div class="stat-card"><strong style="font-size:13px">VPVR & CVD</strong><span class="text-muted" style="font-size:11.5px">Exact POC, VAH, VAL & delta</span></div>
              </div>
            </div>
          </section>
        ` : `
          <div id="of-error-banner" class="banner banner-bear" style="display:none;font-size:12px"></div>

          <!-- Authentic Live Liquidity KPIs -->
          <div class="grid-4" id="of-liq-kpis">
            <div class="stat-card"><div class="stat-label">Bid vs Ask Depth</div><div class="stat-value" id="of-kpi-imb">—</div><div class="stat-meta" id="of-kpi-totals">Loading live book…</div></div>
            <div class="stat-card"><div class="stat-label">Largest Bid Wall</div><div class="stat-value text-bull" id="of-kpi-bidwall">—</div><div class="stat-meta" id="of-kpi-bidwall-sz">Resting support liquidity</div></div>
            <div class="stat-card"><div class="stat-label">Largest Ask Wall</div><div class="stat-value text-bear" id="of-kpi-askwall">—</div><div class="stat-meta" id="of-kpi-askwall-sz">Resting resistance liquidity</div></div>
            <div class="stat-card"><div class="stat-label">Live Spread / Snapshots</div><div class="stat-value" id="of-kpi-spread">—</div><div class="stat-meta" id="of-kpi-snaps">Real snapshots captured</div></div>
          </div>

          <!-- Heatmap + Live DOM Ladder -->
          ${activeTool === 'all' || activeTool === 'heatmap' ? `
            <div class="grid-ta" style="align-items:stretch">
              <section class="panel">
                <div class="panel-header">
                  <div>
                    <h2 class="panel-title">Live Order Book Liquidity Heatmap</h2>
                    <div class="panel-subtitle" id="of-hm-sub">Recording real 1-second Binance depth snapshots — zero simulated history</div>
                  </div>
                  <div class="row" style="font-size:11px;gap:8px">
                    <span class="text-muted">Low</span>
                    <span style="width:74px;height:8px;border-radius:99px;display:inline-block;background:linear-gradient(90deg,#0f172a,#0284c7,#10b981,#f59e0b,#ef4444)"></span>
                    <span class="text-muted">Wall</span>
                  </div>
                </div>
                <div class="chart-stage" style="border:none;border-radius:0">
                  <canvas id="of-heatmap-canvas"></canvas>
                </div>
              </section>

              <aside class="panel" style="display:flex;flex-direction:column">
                <div class="panel-header">
                  <h3 class="panel-title">Live Order Book (DOM)</h3>
                  <span class="mono text-muted" style="font-size:11px" id="of-spread">Spread: —</span>
                </div>
                <div id="of-dom-body" style="padding:10px 12px;font-size:11.5px;flex:1"></div>
              </aside>
            </div>
          ` : ''}

          <!-- Footprint Chart + Volume Profile + CVD -->
          ${activeTool === 'all' || activeTool === 'footprint' ? `
            <div class="grid-ta" style="align-items:stretch">
              <section class="panel">
                <div class="panel-header">
                  <div>
                    <h2 class="panel-title">Footprint Cluster Chart (Real Bid × Ask Trades)</h2>
                    <div class="panel-subtitle" id="of-fp-sub">Aggregated from real Binance taker trades · Gold box = Bar POC · Bold = ≥2.6× imbalance</div>
                  </div>
                  <div class="row" style="gap:8px;font-size:11.5px" id="of-delta-summary"></div>
                </div>
                <div class="chart-stage" style="border:none;border-radius:0">
                  <canvas id="of-footprint-canvas"></canvas>
                </div>
              </section>

              <aside class="stack">
                <section class="panel">
                  <div class="panel-header">
                    <h3 class="panel-title">Volume Profile (VPVR)</h3>
                    <span class="badge badge-warn" id="of-poc-badge">POC —</span>
                  </div>
                  <div id="of-vp-body" style="padding:12px"></div>
                </section>
                <section class="panel">
                  <div class="panel-header">
                    <h3 class="panel-title">Cumulative Volume Delta (CVD)</h3>
                  </div>
                  <div id="of-cvd-body" style="padding:10px 12px"></div>
                </section>
              </aside>
            </div>
          ` : ''}
        `}
      </div>
    `;

    // Wire controls
    container.querySelector('#of-sym').onchange = (e) => {
      TV.store.state.selectedSymbol = e.target.value;
      render(container);
    };
    container.querySelectorAll('[data-of-view]').forEach((b) => {
      b.onclick = () => { activeTool = b.dataset.ofView; render(container); };
    });
    const refBtn = container.querySelector('#of-refresh');
    if (refBtn) refBtn.onclick = () => initLiveOrderFlow(container, sym);

    const openUp = () => TV.billing.openCheckout('pro', 'monthly', () => render(container));
    ['#of-upgrade-btn', '#of-unlock-pro'].forEach((id) => {
      const el = container.querySelector(id);
      if (el) el.onclick = openUp;
    });
    const tryBtn = container.querySelector('#of-try-preview');
    if (tryBtn) tryBtn.onclick = () => { previewUnlocked = true; render(container); };
    const plansBtn = container.querySelector('#of-view-plans');
    if (plansBtn) plansBtn.onclick = () => TV.app.navigate('billing');

    if (unlocked) {
      initLiveOrderFlow(container, sym);
    }
  }

  async function initLiveOrderFlow(container, sym) {
    // 1) Fetch authentic initial REST depth + up to 1,000 real exchange trades
    const [depthRes, flowRes] = await Promise.all([
      TV.orderflow.fetchOrderBook(sym),
      TV.orderflow.fetchOrderFlow(sym, fpMinutes)
    ]);

    paintAll(container, sym, depthRes, flowRes);

    // 2) Start real-time Binance WebSocket streams (@depth20@1000ms + @aggTrade)
    TV.orderflow.startStream(sym);

    if (unsubscribe) unsubscribe();
    unsubscribe = TV.orderflow.onStreamUpdate((s, kind) => {
      if (s !== sym) return;
      if (kind === 'depth') dirtyDepth = true;
      if (kind === 'trade') dirtyTrade = true;
      if (kind === 'status') updateHeaderStatus(container, sym);
    });

    // Smooth 1s batched canvas repaint from real incoming WS buffers
    if (repaintTimer) clearInterval(repaintTimer);
    repaintTimer = setInterval(() => {
      if (TV.store.state.route !== 'orderflow' || !TV.store.state.liveRunning) return;
      if (dirtyDepth) {
        dirtyDepth = false;
        const hist = TV.orderflow.getCachedOrderBook(sym);
        const latest = hist[hist.length - 1] || null;
        if (latest) {
          const a = TV.data.getAsset(sym);
          drawLiquidityKpis(container, latest, hist.length, a);
          drawHeatmap(container, hist, a);
          drawDom(container, latest, a);
        }
      }
      if (dirtyTrade) {
        dirtyTrade = false;
        const flow = TV.orderflow.getCachedOrderFlow(sym, fpMinutes);
        if (flow && !flow.error) {
          const a = TV.data.getAsset(sym);
          drawFootprint(container, flow, a);
          drawVolumeProfile(container, flow.vp, a);
          drawCvd(container, flow.cvd);
        }
      }
      updateHeaderStatus(container, sym);
    }, 1000);
  }

  function updateHeaderStatus(container, sym) {
    const st = TV.orderflow.getStatus(sym);
    const badge = container.querySelector('#of-src-badge');
    const stats = container.querySelector('#of-stream-stats');
    const px = container.querySelector('#of-live-px');
    const a = TV.data.getAsset(sym);
    if (px && a) px.textContent = TV.data.formatPrice(a.price, a.decimals);
    if (badge) {
      if (st.connected) {
        badge.textContent = sym === 'XAU/USD' ? '● LIVE WS · BINANCE PAXG' : '● LIVE WS · BINANCE REAL-TIME';
        badge.className = 'badge badge-bull';
      } else if (st.depthConnected) {
        badge.textContent = '● LIVE REST · BINANCE';
        badge.className = 'badge badge-bull';
      } else {
        badge.textContent = 'DISCONNECTED';
        badge.className = 'badge badge-bear';
      }
    }
    if (stats) {
      const histLen = TV.orderflow.getCachedOrderBook(sym).length;
      const tStr = st.lastTradeTs ? new Date(st.lastTradeTs).toLocaleTimeString() : '—';
      stats.textContent = `${st.tradeCount} real trades · ${histLen} depth frames · Last: ${tStr}`;
    }
  }

  function paintAll(container, sym, depthRes, flowRes) {
    const a = TV.data.getAsset(sym);
    const errBox = container.querySelector('#of-error-banner');
    const errMsg = (depthRes && depthRes.error) || (flowRes && flowRes.error) || null;
    if (errBox) {
      if (errMsg) {
        errBox.style.display = 'flex';
        errBox.textContent = errMsg;
      } else {
        errBox.style.display = 'none';
      }
    }
    updateHeaderStatus(container, sym);
    if (depthRes && depthRes.latest) {
      drawLiquidityKpis(container, depthRes.latest, depthRes.history.length, a);
      drawHeatmap(container, depthRes.history, a);
      drawDom(container, depthRes.latest, a);
    }
    if (flowRes && !flowRes.error) {
      drawFootprint(container, flowRes, a);
      drawVolumeProfile(container, flowRes.vp, a);
      drawCvd(container, flowRes.cvd);
    }
  }

  function drawLiquidityKpis(container, latest, count, asset) {
    const imbEl = container.querySelector('#of-kpi-imb');
    if (!imbEl) return;
    imbEl.textContent = `${latest.imbalancePct.toFixed(1)}% Bid`;
    imbEl.className = 'stat-value ' + (latest.imbalancePct >= 52 ? 'text-bull' : latest.imbalancePct <= 48 ? 'text-bear' : '');
    container.querySelector('#of-kpi-totals').textContent = `Bid ${latest.bidTotal.toFixed(2)} vs Ask ${latest.askTotal.toFixed(2)} ${asset.unit}`;
    container.querySelector('#of-kpi-bidwall').textContent = TV.data.formatPrice(latest.maxBidWall[0], asset.decimals);
    container.querySelector('#of-kpi-bidwall-sz').textContent = `Size: ${latest.maxBidWall[1].toFixed(3)} ${asset.unit}`;
    container.querySelector('#of-kpi-askwall').textContent = TV.data.formatPrice(latest.maxAskWall[0], asset.decimals);
    container.querySelector('#of-kpi-askwall-sz').textContent = `Size: ${latest.maxAskWall[1].toFixed(3)} ${asset.unit}`;
    container.querySelector('#of-kpi-spread').textContent = TV.data.formatPrice(latest.spread, asset.decimals);
    container.querySelector('#of-kpi-snaps').textContent = `${count} / ${TV.orderflow.MAX_DEPTH_FRAMES} real snapshots`;
  }

  function heatColor(norm) {
    const t = Math.max(0, Math.min(1, norm));
    if (t < 0.25) return `rgba(14, 116, 144, ${0.18 + t * 1.4})`;
    if (t < 0.55) return `rgba(16, 185, 129, ${0.38 + (t - 0.25) * 1.4})`;
    if (t < 0.80) return `rgba(245, 158, 11, ${0.58 + (t - 0.55) * 1.2})`;
    return `rgba(239, 68, 68, ${0.75 + (t - 0.8) * 1.2})`;
  }

  function drawHeatmap(container, history, asset) {
    const canvas = container.querySelector('#of-heatmap-canvas');
    const sub = container.querySelector('#of-hm-sub');
    if (!canvas || !history.length) return;
    if (sub) {
      sub.textContent = `Real-time depth buffer: ${history.length} / ${TV.orderflow.MAX_DEPTH_FRAMES} live 1s snapshots recorded (zero duplicate or placeholder bars)`;
    }
    const w = Math.max(300, Math.floor(canvas.parentElement.getBoundingClientRect().width));
    const h = 340;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.height = h + 'px';
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const padL = 8, padR = 78, padT = 14, padB = 24;
    const iw = w - padL - padR, ih = h - padT - padB;
    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, w, h);

    let minP = Infinity, maxP = -Infinity, maxQ = 0.001;
    history.forEach((f) => {
      f.bids.forEach(([p, q]) => { if (p < minP) minP = p; if (p > maxP) maxP = p; if (q > maxQ) maxQ = q; });
      f.asks.forEach(([p, q]) => { if (p < minP) minP = p; if (p > maxP) maxP = p; if (q > maxQ) maxQ = q; });
    });
    if (!isFinite(minP) || !isFinite(maxP) || maxP <= minP) return;

    const rows = 40;
    const rowH = ih / rows;
    // Grow from right-aligned live edge with real slots (never stretches/fakes missing history!)
    const maxCols = TV.orderflow.MAX_DEPTH_FRAMES;
    const colW = iw / maxCols;
    const startCol = maxCols - history.length;

    // Subtle unrecorded grid cue on the left while live frames stream in
    if (startCol > 0) {
      ctx.fillStyle = 'rgba(148,163,184,0.03)';
      ctx.fillRect(padL, padT, startCol * colW, ih);
      ctx.fillStyle = 'rgba(148,163,184,0.45)';
      ctx.font = '11px Inter, sans-serif';
      ctx.textAlign = 'center';
      if (startCol * colW > 130) {
        ctx.fillText(`Streaming live depth… (${history.length}s)`, padL + (startCol * colW) / 2, padT + ih / 2);
      }
    }

    history.forEach((f, idx) => {
      const ci = startCol + idx;
      const bins = new Float32Array(rows);
      f.bids.concat(f.asks).forEach(([p, q]) => {
        const ri = Math.floor((1 - (p - minP) / (maxP - minP)) * (rows - 1));
        if (ri >= 0 && ri < rows) bins[ri] += q;
      });
      const localMax = Math.max(maxQ * 0.65, ...bins, 0.001);
      for (let ri = 0; ri < rows; ri++) {
        const norm = Math.pow(bins[ri] / localMax, 0.72);
        if (norm > 0.06) {
          ctx.fillStyle = heatColor(norm);
          ctx.fillRect(padL + ci * colW, padT + ri * rowH, colW + 0.6, rowH + 0.6);
        }
      }
    });

    // Real live mid-price line overlay
    if (history.length >= 2) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      history.forEach((f, idx) => {
        const ci = startCol + idx;
        const x = padL + (ci + 0.5) * colW;
        const y = padT + (1 - (f.mid - minP) / (maxP - minP)) * ih;
        if (idx === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }

    // Price scale
    ctx.fillStyle = '#94a3b8';
    ctx.font = '10.5px ui-monospace, monospace';
    ctx.textAlign = 'left';
    for (let g = 0; g <= 5; g++) {
      const y = padT + (g / 5) * ih;
      const p = maxP - (g / 5) * (maxP - minP);
      ctx.strokeStyle = 'rgba(148,163,184,0.1)';
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
      ctx.fillText(TV.data.formatPrice(p, asset.decimals), w - padR + 6, y + 3.5);
    }

    // Real timestamps footer
    const firstTs = new Date(history[0].ts).toLocaleTimeString([], { hour12: false });
    const lastTs = new Date(history[history.length - 1].ts).toLocaleTimeString([], { hour12: false });
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'left';
    ctx.fillText(`First: ${firstTs}`, padL + 4, h - 7);
    ctx.textAlign = 'right';
    ctx.fillText(`Live: ${lastTs}`, w - padR - 4, h - 7);
  }

  function drawDom(container, latest, asset) {
    const el = container.querySelector('#of-dom-body');
    const spEl = container.querySelector('#of-spread');
    if (!el || !latest) return;
    const asks = latest.asks.slice(0, 9).reverse();
    const bids = latest.bids.slice(0, 9);
    const maxQ = Math.max(...asks.map((x) => x[1]), ...bids.map((x) => x[1]), 0.001);
    if (spEl) spEl.textContent = `Spread: ${TV.data.formatPrice(latest.spread, asset.decimals)}`;

    const rowHtml = (p, q, side) => {
      const pct = Math.min(100, (q / maxQ) * 100);
      const bg = side === 'ask' ? 'rgba(239,68,68,0.22)' : 'rgba(16,185,129,0.22)';
      const col = side === 'ask' ? 'var(--bear-bright)' : 'var(--bull-bright)';
      return `
        <div style="position:relative;display:flex;justify-content:space-between;padding:3px 6px;margin-bottom:2px;border-radius:3px;overflow:hidden" class="mono">
          <div style="position:absolute;top:0;bottom:0;right:0;width:${pct}%;background:${bg}"></div>
          <span style="position:relative;color:${col}">${TV.data.formatPrice(p, asset.decimals)}</span>
          <span style="position:relative">${q.toFixed(4)}</span>
        </div>
      `;
    };
    el.innerHTML = `
      <div class="row-between text-muted" style="font-size:10px;text-transform:uppercase;padding:0 6px 4px"><span>Price</span><span>Size (${asset.unit})</span></div>
      ${asks.map(([p, q]) => rowHtml(p, q, 'ask')).join('')}
      <div style="text-align:center;padding:5px;margin:4px 0;background:var(--accent-soft);border-radius:4px;font-weight:700" class="mono">${TV.data.formatPrice(latest.mid, asset.decimals)}</div>
      ${bids.map(([p, q]) => rowHtml(p, q, 'bid')).join('')}
    `;
  }

  function drawFootprint(container, flow, asset) {
    const canvas = container.querySelector('#of-footprint-canvas');
    const ds = container.querySelector('#of-delta-summary');
    const sub = container.querySelector('#of-fp-sub');
    if (!canvas || !flow || !flow.bars.length) return;
    if (sub) {
      sub.textContent = `${flow.totalTrades} real Binance taker trades · ${flow.bucketSec}s buckets · Gold box = Bar POC · Bold = ≥2.6× imbalance`;
    }
    const totalDelta = flow.bars.reduce((s, b) => s + b.delta, 0);
    if (ds) ds.innerHTML = `<span class="badge ${totalDelta >= 0 ? 'badge-bull' : 'badge-bear'}">Net Delta: ${totalDelta >= 0 ? '+' : ''}${fmtQty(totalDelta)} ${asset.unit}</span>`;

    const w = Math.max(360, Math.floor(canvas.parentElement.getBoundingClientRect().width));
    const h = 395;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.height = h + 'px';
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const padL = 8, padR = 76, padT = 14, padB = 42;
    const iw = w - padL - padR, ih = h - padT - padB;
    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, w, h);

    let minP = Infinity, maxP = -Infinity;
    flow.bars.forEach((b) => {
      b.levels.forEach((lv) => { minP = Math.min(minP, lv.price); maxP = Math.max(maxP, lv.price); });
    });
    if (!isFinite(minP) || maxP <= minP) { minP = asset.price * 0.998; maxP = asset.price * 1.002; }
    const padP = (maxP - minP) * 0.08 || 1;
    minP -= padP; maxP += padP;

    const colW = iw / flow.bars.length;
    const yFor = (p) => padT + (1 - (p - minP) / (maxP - minP)) * ih;

    ctx.font = '10px ui-monospace, monospace';
    for (let g = 0; g <= 6; g++) {
      const y = padT + (g / 6) * ih;
      const p = maxP - (g / 6) * (maxP - minP);
      ctx.strokeStyle = 'rgba(148,163,184,0.08)';
      ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(w - padR, y); ctx.stroke();
      ctx.fillStyle = '#7c8ba1';
      ctx.textAlign = 'left';
      ctx.fillText(TV.data.formatPrice(p, asset.decimals), w - padR + 6, y + 3.5);
    }

    flow.bars.forEach((b, i) => {
      const x = padL + i * colW + 4;
      const bw = Math.max(40, colW - 8);
      const midX = x + bw / 2;
      const maxLv = Math.max(...b.levels.map((l) => Math.max(l.bid, l.ask)), 0.001);

      ctx.strokeStyle = b.close >= b.open ? 'rgba(16,185,129,0.5)' : 'rgba(239,68,68,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(midX, yFor(b.high));
      ctx.lineTo(midX, yFor(b.low));
      ctx.stroke();

      const cellH = Math.min(20, Math.max(12, ih / Math.max(10, b.levels.length + 2)));
      b.levels.slice(0, 14).forEach((lv) => {
        const y = yFor(lv.price) - cellH / 2;
        const sellAlpha = 0.14 + Math.min(0.68, (lv.bid / maxLv) * 0.65);
        const buyAlpha = 0.14 + Math.min(0.68, (lv.ask / maxLv) * 0.65);
        ctx.fillStyle = `rgba(239,68,68,${sellAlpha.toFixed(2)})`;
        ctx.fillRect(x, y, bw / 2 - 1, cellH - 1);
        ctx.fillStyle = `rgba(16,185,129,${buyAlpha.toFixed(2)})`;
        ctx.fillRect(midX + 1, y, bw / 2 - 1, cellH - 1);

        if (lv.price === b.pocPrice) {
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 1.4;
          ctx.strokeRect(x, y, bw, cellH - 1);
        }

        ctx.font = (lv.imbSell ? 'bold ' : '') + '9.5px ui-monospace, monospace';
        ctx.fillStyle = lv.imbSell ? '#fecaca' : '#f1f5f9';
        ctx.textAlign = 'right';
        ctx.fillText(fmtQty(lv.bid), midX - 4, y + cellH * 0.68);

        ctx.font = (lv.imbBuy ? 'bold ' : '') + '9.5px ui-monospace, monospace';
        ctx.fillStyle = lv.imbBuy ? '#a7f3d0' : '#f1f5f9';
        ctx.textAlign = 'left';
        ctx.fillText(fmtQty(lv.ask), midX + 4, y + cellH * 0.68);
      });

      // Delta footer + real bar timestamp
      const dCol = b.delta >= 0 ? '#34d399' : '#f87171';
      ctx.fillStyle = b.delta >= 0 ? 'rgba(16,185,129,0.16)' : 'rgba(239,68,68,0.16)';
      ctx.fillRect(x, h - 34, bw, 16);
      ctx.fillStyle = dCol;
      ctx.font = 'bold 9.5px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`Δ ${b.delta >= 0 ? '+' : ''}${fmtQty(b.delta)}`, midX, h - 22.5);
      ctx.fillStyle = '#7c8ba1';
      ctx.font = '9px ui-monospace, monospace';
      ctx.fillText(new Date(b.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }), midX, h - 6);
    });
  }

  function fmtQty(v) {
    if (Math.abs(v) >= 1000) return (v / 1000).toFixed(1) + 'k';
    if (Math.abs(v) >= 10) return v.toFixed(1);
    return v.toFixed(2);
  }

  function drawVolumeProfile(container, vp, asset) {
    const el = container.querySelector('#of-vp-body');
    const pocBadge = container.querySelector('#of-poc-badge');
    if (!el || !vp) return;
    if (pocBadge) pocBadge.textContent = `POC ${TV.data.formatPrice(vp.poc, asset.decimals)}`;
    const maxV = Math.max(...vp.levels.map((l) => l.total), 0.001);
    el.innerHTML = `
      <div class="stack" style="gap:3px;font-size:11px">
        ${vp.levels.slice(0, 11).map((lv) => {
          const isPoc = lv.price === vp.poc;
          const inVa = lv.price <= vp.vah && lv.price >= vp.val;
          const wPct = Math.min(100, (lv.total / maxV) * 100);
          return `
            <div style="display:grid;grid-template-columns:68px 1fr;gap:6px;align-items:center">
              <span class="mono ${isPoc ? 'text-warn' : 'text-secondary'}" style="font-weight:${isPoc ? 700 : 400}">${TV.data.formatPrice(lv.price, asset.decimals)}</span>
              <div style="background:rgba(148,163,184,0.1);height:13px;border-radius:3px;overflow:hidden;position:relative">
                <div style="width:${wPct}%;height:100%;background:${isPoc ? '#f59e0b' : inVa ? '#3b82f6' : 'rgba(148,163,184,0.45)'}"></div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
      <div class="row-between text-muted mono" style="font-size:10.5px;margin-top:9px;padding-top:7px;border-top:1px solid var(--border-subtle)">
        <span>VAL: ${TV.data.formatPrice(vp.val, asset.decimals)}</span>
        <span>VAH: ${TV.data.formatPrice(vp.vah, asset.decimals)}</span>
      </div>
    `;
  }

  function drawCvd(container, cvd) {
    const el = container.querySelector('#of-cvd-body');
    if (!el || !cvd || !cvd.length) return;
    const w = 290, h = 110, pad = 12;
    const vals = cvd.map((c) => c.val);
    let min = Math.min(0, ...vals), max = Math.max(0.01, ...vals);
    if (max === min) { max += 1; min -= 1; }
    const xF = (i) => pad + (i / Math.max(1, cvd.length - 1)) * (w - pad * 2);
    const yF = (v) => pad + (1 - (v - min) / (max - min)) * (h - pad * 2);
    const pts = cvd.map((c, i) => `${xF(i).toFixed(1)},${yF(c.val).toFixed(1)}`).join(' ');
    const last = vals[vals.length - 1];
    const col = last >= 0 ? '#10b981' : '#ef4444';
    el.innerHTML = `
      <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block">
        <line x1="${pad}" y1="${yF(0)}" x2="${w - pad}" y2="${yF(0)}" stroke="rgba(148,163,184,0.3)" stroke-dasharray="3,3"/>
        <polyline points="${pts}" fill="none" stroke="${col}" stroke-width="2.2" stroke-linejoin="round"/>
        ${cvd.map((c, i) => `<circle cx="${xF(i)}" cy="${yF(c.val)}" r="2.8" fill="${col}"/>`).join('')}
      </svg>
      <div class="row-between" style="font-size:11.5px;margin-top:4px">
        <span class="text-muted">Latest CVD</span>
        <strong class="mono ${last >= 0 ? 'text-bull' : 'text-bear'}">${last >= 0 ? '+' : ''}${last.toFixed(2)}</strong>
      </div>
    `;
  }

  function cleanup() {
    if (repaintTimer) { clearInterval(repaintTimer); repaintTimer = null; }
    if (unsubscribe) { unsubscribe(); unsubscribe = null; }
    if (TV.orderflow && TV.orderflow.stopAllStreams) TV.orderflow.stopAllStreams();
    dirtyDepth = false;
    dirtyTrade = false;
  }

  function destroy() { cleanup(); }

  TV.views = TV.views || {};
  TV.views.orderflow = { render, destroy };
})(window.TV = window.TV || {});
