/* NexoPulse – View 3: TradingView-Style Technical Analysis Suite (Drawing Rail + fx Indicators + All Timeframes) */
(function (TV) {
  let chartInst = null;
  let activeTool = 'cursor';
  let fxOpen = false;

  const overlays = {
    volume: true,
    sma20: true,
    sma50: false,
    ema20: true,
    ema50: false,
    bb: false,
    fib: true,
    sr: true,
    trendline: true,
    rsi: true,
    macd: true
  };

  const INDICATOR_GROUPS = [
    {
      label: 'Oscillators (Sub-Panels)',
      items: [
        ['rsi', 'RSI (14)', 'Relative Strength Index with 70/30 zones'],
        ['macd', 'MACD (12, 26, 9)', 'Moving Average Convergence Divergence']
      ]
    },
    {
      label: 'Moving Averages & Volatility',
      items: [
        ['ema20', 'EMA 20', 'Fast exponential trend guide'],
        ['ema50', 'EMA 50', 'Medium exponential trend guide'],
        ['sma20', 'SMA 20', 'Simple moving average (20)'],
        ['sma50', 'SMA 50', 'Simple moving average (50)'],
        ['bb', 'Bollinger Bands (20, 2)', 'Volatility envelope & squeeze']
      ]
    },
    {
      label: 'Structure & Volume',
      items: [
        ['sr', 'Auto Support & Resistance', 'Pivot-clustered horizontal levels'],
        ['fib', 'Auto Fibonacci Retracement', 'Swing high/low golden ratios'],
        ['trendline', 'Auto Trendline Channel', 'Linear regression trend channel'],
        ['volume', 'Volume + 20-SMA', 'Colored bar volume & spikes']
      ]
    }
  ];

  const DRAW_TOOLS = [
    { id: 'cursor', label: 'Crosshair / Pan', icon: 'search', hint: 'Drag to pan · Scroll to zoom' },
    { id: 'trendline', label: 'Trendline (2 clicks)', icon: 'pen', hint: 'Click 2 points to draw a trendline' },
    { id: 'hline', label: 'Horizontal Level (1 click)', icon: 'candles', hint: 'Click any price level to place a line' },
    { id: 'ray', label: 'Horizontal Ray (1 click)', icon: 'arrowRight', hint: 'Click start point to project right' },
    { id: 'fib', label: 'Fibonacci Retracement (2 clicks)', icon: 'signal', hint: 'Click swing low then high for Fib levels' },
    { id: 'box', label: 'Rectangle / Zone (2 clicks)', icon: 'dashboard', hint: 'Click 2 corners to draw a demand/supply zone' },
    { id: 'ellipse', label: 'Ellipse Shape (2 clicks)', icon: 'globe', hint: 'Click 2 points to draw an ellipse' },
    { id: 'triangle', label: 'Triangle Shape (2 clicks)', icon: 'trendUp', hint: 'Click 2 corners to draw a triangle' },
    { id: 'ruler', label: 'Measurement Ruler (2 clicks)', icon: 'calc', hint: 'Click 2 points to measure Δ price, % & bars' },
    { id: 'text', label: 'Text Annotation (1 click)', icon: 'edit', hint: 'Click chart to add a custom text note' },
    { id: 'icon', label: 'Icon Marker (1 click)', icon: 'star', hint: 'Click chart to place a marker icon' }
  ];

  function activeIndCount() {
    return Object.values(overlays).filter(Boolean).length;
  }

  function render(container) {
    const sym = TV.store.state.selectedSymbol;
    const tf = TV.store.state.timeframe;
    const asset = TV.data.getAsset(sym);
    const customCount = (TV.store.state.customTrendlines[sym + '__' + tf] || []).length;
    const toolObj = DRAW_TOOLS.find((t) => t.id === activeTool) || DRAW_TOOLS[0];

    container.innerHTML = `
      <div class="stack">
        <!-- TradingView-Style Top Toolbar -->
        <section class="panel" style="overflow:visible">
          <div class="panel-header" style="padding:10px 12px;gap:8px;position:relative">
            <div class="row" style="gap:8px;flex-wrap:wrap">
              <select id="ta-sym" class="select" style="width:auto;font-weight:700;padding:6px 10px" aria-label="Select symbol">
                ${TV.data.market.assets.map((a) => `<option value="${a.symbol}" ${a.symbol === sym ? 'selected' : ''}>${a.symbol} — ${a.name}</option>`).join('')}
              </select>

              <div class="seg-group" aria-label="Timeframe selector">
                ${['1m', '5m', '10m', '15m', '1H', '4H', '1D', '1W', '1M'].map((t) => `<button class="seg-btn ${tf === t ? 'active' : ''}" data-ta-tf="${t}" title="${t === '1M' ? '1 Month' : t === '1m' ? '1 Minute' : t}">${t}</button>`).join('')}
              </div>

              <div class="seg-group" aria-label="Chart type toggle">
                ${[['candlestick', 'Candles'], ['line', 'Line'], ['bar', 'Bar']].map(([k, l]) => `<button class="seg-btn ${TV.store.state.chartType === k ? 'active' : ''}" data-ta-type="${k}">${l}</button>`).join('')}
              </div>

              <!-- fx Indicators Dropdown Trigger -->
              <div style="position:relative">
                <button type="button" class="btn btn-sm ${fxOpen ? 'btn-primary' : ''}" id="ta-fx-btn">
                  <strong style="font-style:italic;font-family:Georgia,serif">fx</strong> Indicators (<span id="ta-fx-cnt">${activeIndCount()}</span>)
                </button>
                <div id="ta-fx-menu" class="tv-fx-menu" style="display:${fxOpen ? 'block' : 'none'}">
                  <div class="row-between" style="padding-bottom:8px;border-bottom:1px solid var(--border-subtle);margin-bottom:8px">
                    <strong style="font-size:13px">Technical Indicators</strong>
                    <button type="button" class="btn-icon" id="ta-fx-close" style="padding:3px" aria-label="Close indicators">${TV.icon('x', 13)}</button>
                  </div>
                  ${INDICATOR_GROUPS.map((g) => `
                    <div style="margin-bottom:9px">
                      <div class="text-muted" style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:4px">${g.label}</div>
                      ${g.items.map(([k, name, desc]) => `
                        <label class="row-between" style="padding:6px 8px;border-radius:6px;cursor:pointer;font-size:12px" onmouseenter="this.style.background='var(--bg-card-hover)'" onmouseleave="this.style.background='transparent'">
                          <div class="row" style="gap:8px">
                            <input type="checkbox" data-ta-ov="${k}" ${overlays[k] ? 'checked' : ''} />
                            <div><strong style="display:block">${name}</strong><span class="text-muted" style="font-size:10.5px">${desc}</span></div>
                          </div>
                        </label>
                      `).join('')}
                    </div>
                  `).join('')}
                </div>
              </div>
            </div>

            <div class="row" style="gap:6px">
              <button class="btn btn-sm btn-bull" id="ta-ai-analyze">${TV.icon('sparkle', 13)} AI Analyze</button>
              <button class="btn btn-sm" id="ta-snapshot-btn" title="Save chart screenshot PNG">${TV.icon('camera', 13)} Snapshot</button>
              <button class="btn btn-sm" id="ta-fs-btn" title="Toggle fullscreen chart">${TV.icon('eye', 13)} Expand</button>
            </div>
          </div>
        </section>

        <!-- Main TradingView Workstation: Left Drawing Rail + Chart Canvas + Right Analysis Panel -->
        <div class="grid-ta" id="ta-workstation">
          <section class="panel" id="ta-chart-card">
            <div class="chart-hud" id="ta-hud">
              <strong style="font-size:13px">${sym}</strong>
              <span id="ta-src-badge" class="badge ${asset.isLive ? 'badge-bull' : 'badge-neutral'}" style="font-size:10px">${asset.isLive ? '● LIVE · ' + (asset.dataSource || 'API') : (TV.live && TV.live.isLiveSymbol(sym) ? 'LOADING LIVE…' : 'SIM')}</span>
              <div class="ohlc-item"><span>O</span><b id="ta-o">—</b></div>
              <div class="ohlc-item"><span>H</span><b id="ta-h">—</b></div>
              <div class="ohlc-item"><span>L</span><b id="ta-l">—</b></div>
              <div class="ohlc-item"><span>C</span><b id="ta-c">—</b></div>
              <div class="ohlc-item"><span>Vol</span><b id="ta-v">—</b></div>
              <span id="ta-tool-hint" class="text-muted" style="margin-left:auto;font-size:11px">${toolObj.hint}</span>
            </div>

            <div style="display:flex;align-items:stretch">
              <!-- Left Vertical TradingView Drawing Toolbar -->
              <div class="tv-draw-rail" role="toolbar" aria-label="Chart drawing tools">
                ${DRAW_TOOLS.map((t) => `
                  <button type="button" class="tv-tool-btn ${activeTool === t.id ? 'active' : ''}" data-draw-tool="${t.id}" title="${t.label}" aria-label="${t.label}">
                    ${TV.icon(t.icon, 16)}
                  </button>
                `).join('')}
                <div class="tv-rail-sep"></div>
                <button type="button" class="tv-tool-btn" id="ta-zoom-in" title="Zoom in (+)" aria-label="Zoom in"><b style="font-size:16px">+</b></button>
                <button type="button" class="tv-tool-btn" id="ta-zoom-out" title="Zoom out (−)" aria-label="Zoom out"><b style="font-size:16px">−</b></button>
                <button type="button" class="tv-tool-btn" id="ta-zoom-reset" title="Reset zoom" aria-label="Reset zoom">↺</button>
                <div class="tv-rail-sep"></div>
                <button type="button" class="tv-tool-btn" id="ta-undo-btn" title="Undo last drawing (${customCount})" aria-label="Undo drawing">${TV.icon('refresh', 14)}</button>
                <button type="button" class="tv-tool-btn" id="ta-clear-btn" title="Clear all drawings" aria-label="Clear drawings">${TV.icon('trash', 14)}</button>
                <span class="mono text-muted" id="ta-line-cnt" style="font-size:10px;text-align:center;margin-top:2px" title="Saved drawings">${customCount}</span>
              </div>

              <div class="chart-stage" style="border:none;border-radius:0;flex:1;min-width:0">
                <canvas id="ta-canvas"></canvas>
              </div>
            </div>
          </section>

          <aside class="stack" id="ta-readouts"></aside>
        </div>
      </div>
    `;

    const canvas = container.querySelector('#ta-canvas');
    chartInst = TV.chart.createChart(canvas, {
      symbol: sym,
      timeframe: tf,
      chartType: TV.store.state.chartType,
      height: 390,
      showIndicatorControls: false,
      showDrawToolbar: false,
      overlays: { ...overlays },
      onOverlayChange: (key, val) => {
        overlays[key] = val;
        const cb = document.querySelector(`[data-ta-ov="${key}"]`);
        if (cb) cb.checked = val;
        const cnt = document.getElementById('ta-fx-cnt');
        if (cnt) cnt.textContent = activeIndCount();
      },
      onHudUpdate: (cd, a) => {
        const o = container.querySelector('#ta-o');
        if (!o) return;
        o.textContent = TV.data.formatPrice(cd.open, a.decimals);
        container.querySelector('#ta-h').textContent = TV.data.formatPrice(cd.high, a.decimals);
        container.querySelector('#ta-l').textContent = TV.data.formatPrice(cd.low, a.decimals);
        const cEl = container.querySelector('#ta-c');
        cEl.textContent = TV.data.formatPrice(cd.close, a.decimals);
        cEl.className = cd.close >= cd.open ? 'text-bull' : 'text-bear';
        container.querySelector('#ta-v').textContent = TV.data.formatCompact(cd.volume);
      },
      onDrawComplete: (count, tool) => {
        const c = container.querySelector('#ta-line-cnt');
        if (c) c.textContent = count;
        TV.store.toast(`Saved ${tool} drawing on ${sym}`, 'bull');
      }
    });
    chartInst.setDrawTool(activeTool);

    renderReadouts(container);

    if (TV.live && TV.live.isLiveSymbol(sym)) {
      TV.live.loadCandles(sym, tf);
    }

    // Wire top toolbar
    container.querySelector('#ta-sym').onchange = (e) => { TV.store.state.selectedSymbol = e.target.value; render(container); };
    container.querySelectorAll('[data-ta-tf]').forEach((b) => {
      b.onclick = () => { TV.store.state.timeframe = b.dataset.taTf; render(container); };
    });
    container.querySelectorAll('[data-ta-type]').forEach((b) => {
      b.onclick = () => {
        TV.store.state.chartType = b.dataset.taType;
        container.querySelectorAll('[data-ta-type]').forEach((x) => x.classList.toggle('active', x === b));
        chartInst.setType(b.dataset.taType);
      };
    });

    // fx Indicators popover
    const fxBtn = container.querySelector('#ta-fx-btn');
    const fxMenu = container.querySelector('#ta-fx-menu');
    fxBtn.onclick = (e) => {
      e.stopPropagation();
      fxOpen = !fxOpen;
      fxMenu.style.display = fxOpen ? 'block' : 'none';
      fxBtn.classList.toggle('btn-primary', fxOpen);
    };
    container.querySelector('#ta-fx-close').onclick = () => {
      fxOpen = false;
      fxMenu.style.display = 'none';
      fxBtn.classList.remove('btn-primary');
    };
    fxMenu.onclick = (e) => e.stopPropagation();
    container.querySelectorAll('[data-ta-ov]').forEach((chk) => {
      chk.onchange = () => {
        const k = chk.dataset.taOv;
        overlays[k] = chk.checked;
        chartInst.setOverlay(k, overlays[k]);
        container.querySelector('#ta-fx-cnt').textContent = activeIndCount();
      };
    });

    // Actions
    container.querySelector('#ta-ai-analyze').onclick = () => {
      TV.ai.openAnnotatedAnalysisModal(TV.store.state.selectedSymbol, TV.store.state.timeframe, (lv) => {
        if (chartInst) chartInst.setLevels(lv);
      });
    };
    container.querySelector('#ta-snapshot-btn').onclick = () => {
      const a = document.createElement('a');
      a.href = chartInst.snapshot();
      a.download = `NexoPulse-${sym.replace('/', '-')}-${tf}.png`;
      a.click();
      TV.store.toast('Saved chart snapshot PNG', 'bull');
    };
    container.querySelector('#ta-fs-btn').onclick = () => {
      const card = container.querySelector('#ta-chart-card');
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else if (card.requestFullscreen) card.requestFullscreen().catch(() => {});
    };

    // Left vertical drawing tools
    container.querySelectorAll('[data-draw-tool]').forEach((b) => {
      b.onclick = () => {
        activeTool = b.dataset.drawTool;
        container.querySelectorAll('[data-draw-tool]').forEach((x) => x.classList.toggle('active', x === b));
        chartInst.setDrawTool(activeTool);
        const info = DRAW_TOOLS.find((t) => t.id === activeTool);
        container.querySelector('#ta-tool-hint').textContent = info ? info.hint : '';
      };
    });
    container.querySelector('#ta-undo-btn').onclick = () => {
      const cnt = chartInst.undoTrendline();
      container.querySelector('#ta-line-cnt').textContent = cnt;
    };
    container.querySelector('#ta-clear-btn').onclick = () => {
      chartInst.clearTrendlines();
      container.querySelector('#ta-line-cnt').textContent = '0';
      TV.store.toast('Cleared drawings for ' + sym, 'info');
    };
    container.querySelector('#ta-zoom-in').onclick = () => chartInst.zoom(-18);
    container.querySelector('#ta-zoom-out').onclick = () => chartInst.zoom(18);
    container.querySelector('#ta-zoom-reset').onclick = () => chartInst.resetZoom();
  }

  function renderReadouts(container) {
    const el = container.querySelector('#ta-readouts');
    if (!el) return;
    const sym = TV.store.state.selectedSymbol;
    const tf = TV.store.state.timeframe;
    const asset = TV.data.getAsset(sym);
    const ta = TV.ta.analyze(TV.data.getCandles(sym, tf));
    const s = ta.snapshot;

    el.innerHTML = `
      <section class="panel">
        <div class="panel-header">
          <h3 class="panel-title">Composite Technical Bias</h3>
          <span class="badge ${ta.action === 'BUY' ? 'badge-bull' : ta.action === 'SELL' ? 'badge-bear' : 'badge-warn'}">${ta.action} · ${ta.confidence}%</span>
        </div>
        <div class="panel-body stack" style="gap:9px">
          <div class="progress-track">
            <div class="progress-fill" style="width:${Math.min(100, Math.max(8, (ta.score + 5) * 10))}%;background:${ta.score >= 1.5 ? 'var(--bull)' : ta.score <= -1.5 ? 'var(--bear)' : 'var(--warn)'}"></div>
          </div>
          <div class="stack" style="gap:7px">
            ${ta.factors.map((f) => `
              <div class="row-between" style="font-size:12px">
                <span class="text-secondary">${f.name}</span>
                <span class="badge ${f.bias === 'bullish' ? 'badge-bull' : f.bias === 'bearish' ? 'badge-bear' : 'badge-neutral'}">${f.reading}</span>
              </div>
            `).join('')}
          </div>
        </div>
      </section>

      <section class="panel">
        <div class="panel-header"><h3 class="panel-title">Support & Resistance</h3></div>
        <div class="panel-body stack" style="gap:6px;font-size:12px">
          ${ta.sr.resistances.slice().reverse().map((r, i) => `
            <div class="row-between">
              <span class="text-bear">Resistance ${ta.sr.resistances.length - i}</span>
              <span class="mono"><strong>${TV.data.formatPrice(r.avg, asset.decimals)}</strong> <small class="text-muted">(${r.touches}x)</small></span>
            </div>
          `).join('') || '<div class="text-muted">No overhead cluster detected.</div>'}
          <div class="row-between" style="padding:6px 8px;background:var(--accent-soft);border-radius:var(--radius-sm);font-weight:700">
            <span>Current Price</span>
            <span class="mono">${TV.data.formatPrice(asset.price, asset.decimals)}</span>
          </div>
          ${ta.sr.supports.map((sp, i) => `
            <div class="row-between">
              <span class="text-bull">Support ${i + 1}</span>
              <span class="mono"><strong>${TV.data.formatPrice(sp.avg, asset.decimals)}</strong> <small class="text-muted">(${sp.touches}x)</small></span>
            </div>
          `).join('') || '<div class="text-muted">No lower cluster detected.</div>'}
        </div>
      </section>

      <section class="panel">
        <div class="panel-header">
          <h3 class="panel-title">Fibonacci Retracement</h3>
          <span class="badge badge-neutral">${ta.fib && ta.fib.bullishSwing ? 'Upswing' : 'Downswing'}</span>
        </div>
        <div class="panel-body stack" style="gap:5px;font-size:12px">
          ${ta.fib ? ta.fib.levels.map((l) => `
            <div class="row-between">
              <span class="${l.ratio === 0.618 || l.ratio === 0.382 ? 'text-warn' : 'text-secondary'}">${l.label}${l.ratio === 0.618 ? ' (Golden)' : ''}</span>
              <strong class="mono">${TV.data.formatPrice(l.price, asset.decimals)}</strong>
            </div>
          `).join('') : ''}
        </div>
      </section>

      <section class="panel">
        <div class="panel-header"><h3 class="panel-title">Volume & Trend</h3></div>
        <div class="panel-body stack" style="gap:7px;font-size:12px">
          <div class="row-between"><span class="text-secondary">Regression Trend</span><span class="badge ${ta.trend.direction === 'bullish' ? 'badge-bull' : ta.trend.direction === 'bearish' ? 'badge-bear' : 'badge-neutral'}" style="text-transform:capitalize">${ta.trend.direction}</span></div>
          <div class="row-between"><span class="text-secondary">Vol vs 20-SMA</span><strong class="mono ${ta.vol.spike ? 'text-warn' : ''}">${ta.vol.ratio.toFixed(2)}x ${ta.vol.spike ? 'SPIKE' : ''}</strong></div>
          <div class="row-between"><span class="text-secondary">ATR (14)</span><strong class="mono">${TV.data.formatPrice(s.atr, asset.decimals)}</strong></div>
          <div class="rr-visual" style="height:18px;margin-top:2px">
            <div class="rr-reward" style="width:${ta.vol.buyPct}%;font-size:10.5px">Buy ${ta.vol.buyPct}%</div>
            <div class="rr-risk" style="width:${ta.vol.sellPct}%;font-size:10.5px">Sell ${ta.vol.sellPct}%</div>
          </div>
        </div>
      </section>
    `;
  }

  function onTick(container) {
    const asset = TV.data.getAsset(TV.store.state.selectedSymbol);
    const badge = container && container.querySelector('#ta-src-badge');
    if (badge && asset && asset.isLive) {
      badge.textContent = '● LIVE · ' + (asset.dataSource || 'API');
      badge.className = 'badge badge-bull';
    }
    if (chartInst) chartInst.draw();
    renderReadouts(container);
  }

  function onCandlesLoaded(container, payload) {
    if (!container || !payload) return;
    if (payload.symbol === TV.store.state.selectedSymbol && payload.timeframe === TV.store.state.timeframe) {
      onTick(container);
    }
  }

  function destroy() {
    fxOpen = false;
    if (chartInst) { chartInst.destroy(); chartInst = null; }
  }

  TV.views = TV.views || {};
  TV.views.technical = { render, onTick, onCandlesLoaded, destroy };
})(window.TV = window.TV || {});
