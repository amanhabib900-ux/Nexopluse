/* NexoPulse – View 13: Charts Explorer (Searchable Crypto List + Dedicated Live Main Canvas) */
(function (TV) {
  let chartInst = null;
  let searchQ = '';
  let chartTf = '1H';
  const overlays = {
    volume: true,
    ema20: true,
    sma50: false,
    bb: false,
    fib: false,
    sr: true,
    rsi: false,
    macd: false
  };

  function getPersistedMarkers(symbol, tf) {
    try {
      const k = symbol + '__' + tf;
      if (TV.store.state.strategyMarkers && Array.isArray(TV.store.state.strategyMarkers[k])) {
        return TV.store.state.strategyMarkers[k];
      }
      const saved = JSON.parse(localStorage.getItem('np_strategy_markers_v1') || '{}');
      return Array.isArray(saved[k]) ? saved[k] : [];
    } catch (_) {
      return [];
    }
  }

  function getSelectedCrypto() {
    const cur = TV.data.getAsset(TV.store.state.selectedSymbol);
    if (cur && (cur.category === 'crypto' || cur.symbol === 'XAU/USD' || cur.symbol === 'XAG/USD')) return cur;
    return TV.data.getAsset('BTC/USDT');
  }

  function render(container) {
    const sel = getSelectedCrypto();
    TV.store.state.selectedSymbol = sel.symbol;
    const esc = TV.store.escapeHtml;
    const starred = TV.store.state.watchlist.includes(sel.symbol);

    container.innerHTML = `
      <div class="grid-charts" style="display:grid;grid-template-columns:290px minmax(0,1fr);gap:16px;align-items:start">
        <!-- Left: Searchable Cryptocurrency List -->
        <aside class="panel" style="display:flex;flex-direction:column;max-height:740px">
          <div class="panel-header" style="padding:12px 14px">
            <div style="width:100%">
              <div class="row-between" style="margin-bottom:8px">
                <h2 class="panel-title" style="font-size:14px">${TV.icon('search', 14)} Markets</h2>
                <span class="badge badge-bull" style="font-size:9.5px" id="ch-list-cnt">—</span>
              </div>
              <input id="ch-search" class="input" type="search" placeholder="Search crypto, gold, silver..." value="${esc(searchQ)}" aria-label="Search symbols" style="padding:7px 10px;font-size:12.5px" />
            </div>
          </div>
          <div id="ch-coin-list" style="overflow-y:auto;flex:1"></div>
        </aside>

        <!-- Main Canvas Area: Dedicated Live Chart -->
        <section class="panel" style="min-width:0;width:100%;overflow:hidden">
          <div class="panel-header">
            <div class="row" style="gap:9px;flex-wrap:wrap">
              <div>
                <div class="row" style="gap:8px">
                  <h2 class="panel-title" id="ch-sel-sym" style="font-size:17px">${sel.symbol}</h2>
                  <span class="text-muted" style="font-size:12.5px">${sel.name}</span>
                  <span id="ch-src-badge" class="badge ${sel.isLive ? 'badge-bull' : 'badge-neutral'}">${sel.isLive ? '● LIVE · ' + (sel.dataSource || 'API') : 'LOADING…'}</span>
                  <button type="button" class="btn-icon" id="ch-hdr-star" title="${starred ? 'Unstar' : 'Star favorite'}" style="padding:4px;color:${starred ? 'var(--warn)' : 'var(--text-muted)'}">${TV.icon('star', 14)}</button>
                </div>
                <div class="panel-subtitle mono" style="margin-top:3px">
                  <strong id="ch-live-px" style="color:var(--text-primary);font-size:13.5px">${TV.data.formatPrice(sel.price, sel.decimals)}</strong>
                  <span id="ch-live-chg" class="${sel.changePct >= 0 ? 'text-bull' : 'text-bear'}" style="margin-left:6px">${sel.changePct >= 0 ? '+' : ''}${sel.changePct.toFixed(2)}%</span>
                  <span id="ch-24h-stats" class="text-muted" style="margin-left:10px">24H H: ${TV.data.formatPrice(sel.high24, sel.decimals)} · L: ${TV.data.formatPrice(sel.low24, sel.decimals)} · Vol: ${TV.data.formatCompact(sel.vol)}</span>
                </div>
              </div>
            </div>
            <div class="row" style="gap:8px;flex-wrap:wrap">
              <div class="seg-group">
                ${['candlestick', 'line', 'bar'].map((t) => `<button class="seg-btn ${TV.store.state.chartType === t ? 'active' : ''}" data-ch-type="${t}">${t === 'candlestick' ? 'Candles' : t === 'line' ? 'Line' : 'Bar'}</button>`).join('')}
              </div>
              <div class="seg-group">
                ${['1m', '5m', '10m', '15m', '1H', '4H', '1D', '1W', '1M'].map((tf) => `<button class="seg-btn ${chartTf === tf ? 'active' : ''}" data-ch-tf="${tf}" title="${tf === '1M' ? '1 Month' : tf === '1m' ? '1 Minute' : tf}">${tf}</button>`).join('')}
              </div>
              <button class="btn btn-sm btn-bull" id="ch-ai-analyze">${TV.icon('sparkle', 13)} AI Analyze</button>
              <button class="btn btn-sm btn-primary" id="ch-go-trade">${TV.icon('shield', 13)} Trade</button>
            </div>
          </div>

          <div class="chart-hud">
            <div class="ohlc-item"><span>O</span><b id="ch-o">—</b></div>
            <div class="ohlc-item"><span>H</span><b id="ch-h">—</b></div>
            <div class="ohlc-item"><span>L</span><b id="ch-l">—</b></div>
            <div class="ohlc-item"><span>C</span><b id="ch-c">—</b></div>
            <div class="ohlc-item"><span>Vol</span><b id="ch-v">—</b></div>
            <div class="row" style="margin-left:auto;gap:5px;flex-wrap:wrap">
              ${[
                ['volume', 'Vol'],
                ['ema20', 'EMA 20'],
                ['sma50', 'SMA 50'],
                ['bb', 'BB'],
                ['fib', 'Fib'],
                ['sr', 'S/R'],
                ['rsi', 'RSI'],
                ['macd', 'MACD']
              ].map(([k, lbl]) => `<button class="chip ${overlays[k] ? 'active' : ''}" data-ch-ov="${k}">${lbl}</button>`).join('')}
            </div>
          </div>

          <div class="chart-stage" style="border:none;border-radius:0;min-width:0;width:100%;overflow:hidden">
            <canvas id="ch-canvas"></canvas>
          </div>
        </section>
      </div>
    `;

    // Initialize main canvas chart
    const canvas = container.querySelector('#ch-canvas');
    const activeMarkers = getPersistedMarkers(sel.symbol, chartTf);
    chartInst = TV.chart.createChart(canvas, {
      symbol: sel.symbol,
      timeframe: chartTf,
      chartType: TV.store.state.chartType,
      height: 465,
      overlays: { ...overlays },
      levels: TV.store.state.strategyLevels || null,
      markers: activeMarkers,
      onHudUpdate: (cd, a) => {
        const o = container.querySelector('#ch-o');
        if (!o) return;
        o.textContent = TV.data.formatPrice(cd.open, a.decimals);
        container.querySelector('#ch-h').textContent = TV.data.formatPrice(cd.high, a.decimals);
        container.querySelector('#ch-l').textContent = TV.data.formatPrice(cd.low, a.decimals);
        const cEl = container.querySelector('#ch-c');
        cEl.textContent = TV.data.formatPrice(cd.close, a.decimals);
        cEl.className = cd.close >= cd.open ? 'text-bull' : 'text-bear';
        container.querySelector('#ch-v').textContent = TV.data.formatCompact(cd.volume);
      }
    });

    // Clear stale OHLC readout from any prior symbol immediately on render until real bars exist
    if (!(TV.data.getCandles(sel.symbol, chartTf) || []).length) {
      ['#ch-o', '#ch-h', '#ch-l', '#ch-c', '#ch-v'].forEach((id) => {
        const el = container.querySelector(id);
        if (el) { el.textContent = '—'; el.className = ''; }
      });
    }

    if (TV.live && TV.live.isLiveSymbol(sel.symbol)) {
      if (TV.live.setActiveStream) TV.live.setActiveStream(sel.symbol, chartTf);
      TV.live.loadCandles(sel.symbol, chartTf);
    }

    renderCoinList(container);

    // Search input filters coin list live
    const si = container.querySelector('#ch-search');
    si.oninput = () => {
      searchQ = si.value;
      renderCoinList(container);
    };

    container.querySelector('#ch-hdr-star').onclick = () => {
      TV.store.toggleWatchlist(sel.symbol);
      render(container);
    };
    container.querySelectorAll('[data-ch-type]').forEach((b) => {
      b.onclick = () => {
        TV.store.state.chartType = b.dataset.chType;
        container.querySelectorAll('[data-ch-type]').forEach((x) => x.classList.toggle('active', x === b));
        chartInst.setType(b.dataset.chType);
      };
    });
    container.querySelectorAll('[data-ch-tf]').forEach((b) => {
      b.onclick = () => {
        chartTf = b.dataset.chTf;
        container.querySelectorAll('[data-ch-tf]').forEach((x) => x.classList.toggle('active', x === b));
        chartInst.setTimeframe(chartTf);
        if (chartInst.setMarkers) chartInst.setMarkers(getPersistedMarkers(TV.store.state.selectedSymbol, chartTf));
        if (TV.live && TV.live.isLiveSymbol(TV.store.state.selectedSymbol)) {
          if (TV.live.setActiveStream) TV.live.setActiveStream(TV.store.state.selectedSymbol, chartTf);
          TV.live.loadCandles(TV.store.state.selectedSymbol, chartTf);
        }
      };
    });
    container.querySelectorAll('[data-ch-ov]').forEach((b) => {
      b.onclick = () => {
        const k = b.dataset.chOv;
        overlays[k] = !overlays[k];
        b.classList.toggle('active', overlays[k]);
        chartInst.setOverlay(k, overlays[k]);
      };
    });
    container.querySelector('#ch-ai-analyze').onclick = () => {
      TV.ai.openAnnotatedAnalysisModal(TV.store.state.selectedSymbol, chartTf, (lv) => {
        if (chartInst) chartInst.setLevels(lv);
      });
    };
    container.querySelector('#ch-go-trade').onclick = () => TV.app.navigate('trading');
  }

  function renderCoinList(container) {
    const el = container.querySelector('#ch-coin-list');
    const cnt = container.querySelector('#ch-list-cnt');
    if (!el) return;
    const q = searchQ.trim().toLowerCase();
    const list = TV.data.market.assets
      .filter((a) => a.category === 'crypto' || a.symbol === 'XAU/USD' || a.symbol === 'XAG/USD')
      .filter((a) => !q || (a.symbol + ' ' + (a.alias || '') + ' ' + a.name).toLowerCase().includes(q));

    if (cnt) cnt.textContent = `${list.length} LIVE`;

    if (!list.length) {
      el.innerHTML = `<div class="empty-state" style="padding:20px 12px">No matching coins for "${TV.store.escapeHtml(searchQ)}".</div>`;
      return;
    }

    el.innerHTML = list.map((a) => {
      const active = a.symbol === TV.store.state.selectedSymbol;
      const up = a.changePct >= 0;
      const starred = TV.store.state.watchlist.includes(a.symbol);
      const candles = TV.data.getCandles(a.symbol, '1H');
      return `
        <div class="watch-item ${active ? 'active' : ''}" data-pick-coin="${a.symbol}" style="grid-template-columns:minmax(0,1.2fr) 44px minmax(0,0.9fr) auto;padding:10px 12px">
          <div style="min-width:0">
            <div class="row" style="gap:5px;flex-wrap:nowrap">
              <strong style="font-size:13px;white-space:nowrap">${a.symbol === 'XAU/USD' ? '🥇 ' : a.symbol === 'XAG/USD' ? '🥈 ' : ''}${a.symbol}</strong>
            </div>
            <div class="text-muted" style="font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${a.name}</div>
          </div>
          <div>${TV.chart.sparkline(candles, up, 42, 18)}</div>
          <div class="text-right mono">
            <div style="font-weight:700;font-size:12px">${TV.data.formatPrice(a.price, a.decimals)}</div>
            <div class="${up ? 'text-bull' : 'text-bear'}" style="font-size:10.5px">${up ? '+' : ''}${a.changePct.toFixed(2)}%</div>
          </div>
          <button type="button" class="btn-ghost" data-ch-star="${a.symbol}" aria-label="Star ${a.symbol}" style="padding:3px;color:${starred ? 'var(--warn)' : 'var(--text-muted)'}">${TV.icon('star', 13)}</button>
        </div>
      `;
    }).join('');

    el.querySelectorAll('[data-pick-coin]').forEach((row) => {
      row.onclick = (e) => {
        if (e.target.closest('[data-ch-star]')) return;
        TV.store.state.selectedSymbol = row.dataset.pickCoin;
        render(container);
      };
    });
    el.querySelectorAll('[data-ch-star]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        TV.store.toggleWatchlist(btn.dataset.chStar);
        renderCoinList(container);
        const selStar = container.querySelector('#ch-hdr-star');
        if (selStar) {
          selStar.style.color = TV.store.state.watchlist.includes(TV.store.state.selectedSymbol) ? 'var(--warn)' : 'var(--text-muted)';
        }
      };
    });
  }

  function onTick(container) {
    if (!container) return;
    const sel = TV.data.getAsset(TV.store.state.selectedSymbol);
    const pEl = container.querySelector('#ch-live-px');
    const cEl = container.querySelector('#ch-live-chg');
    const bEl = container.querySelector('#ch-src-badge');
    if (pEl) pEl.textContent = TV.data.formatPrice(sel.price, sel.decimals);
    if (cEl) {
      cEl.textContent = `${sel.changePct >= 0 ? '+' : ''}${sel.changePct.toFixed(2)}%`;
      cEl.className = sel.changePct >= 0 ? 'text-bull' : 'text-bear';
    }
    const sEl = container.querySelector('#ch-24h-stats');
    if (sEl) sEl.textContent = `24H H: ${TV.data.formatPrice(sel.high24, sel.decimals)} · L: ${TV.data.formatPrice(sel.low24, sel.decimals)} · Vol: ${TV.data.formatCompact(sel.vol)}`;
    if (bEl && sel.isLive) {
      bEl.textContent = '● LIVE · ' + (sel.dataSource || 'API');
      bEl.className = 'badge badge-bull';
    }
    if (chartInst) chartInst.draw();
    renderCoinList(container);
  }

  function onCandlesLoaded(container, payload) {
    if (!container || !payload) return;
    if (payload.symbol === TV.store.state.selectedSymbol && payload.timeframe === chartTf) {
      onTick(container);
    }
  }

  function destroy() {
    if (chartInst) { chartInst.destroy(); chartInst = null; }
  }

  TV.views = TV.views || {};
  TV.views.charts = { render, onTick, onCandlesLoaded, destroy };
})(window.TV = window.TV || {});
