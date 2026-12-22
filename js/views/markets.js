/* NexoPulse – View 12: Markets Explorer (Universal Selector, Dedicated Gold/BTC/Silver, Starred & Daily Live Data) */
(function (TV) {
  let chartInst = null;
  let activeTab = 'all'; // 'all' | 'starred' | 'crypto' | 'metals'
  let marketTf = '1D'; // Default Daily real-time view
  let searchQ = '';

  const FEATURED = [
    { symbol: 'XAU/USD', label: 'Gold', icon: '🥇', accent: '#f59e0b', sub: 'Spot Gold (Bybit XAUUSDT)' },
    { symbol: 'BTC/USDT', label: 'Bitcoin', icon: '₿', accent: '#f97316', sub: 'Live Crypto Spot' },
    { symbol: 'XAG/USD', label: 'Silver', icon: '🥈', accent: '#94a3b8', sub: 'Spot Silver (Bybit XAGUSDT)' }
  ];

  function isStarred(sym) {
    return TV.store.state.watchlist.includes(sym);
  }

  function render(container) {
    const sel = TV.data.getAsset(TV.store.state.selectedSymbol);
    const esc = TV.store.escapeHtml;
    const starredCount = TV.store.state.watchlist.length;
    const lastSync = TV.live && TV.live.status.lastUpdate
      ? new Date(TV.live.status.lastUpdate).toLocaleTimeString()
      : 'Syncing…';

    container.innerHTML = `
      <div class="stack">
        <!-- Universal Crypto & Asset Selector Bar -->
        <section class="panel">
          <div class="panel-body row-between" style="padding:12px 16px;gap:12px;flex-wrap:wrap">
            <div class="row" style="gap:10px;flex:1;min-width:260px;flex-wrap:nowrap">
              <div style="position:relative;flex:1;max-width:340px">
                <span style="position:absolute;left:11px;top:50%;transform:translateY(-50%);color:var(--text-muted);pointer-events:none">${TV.icon('search', 14)}</span>
                <input id="mk-universal-search" class="input" placeholder="Search any crypto, Gold, Silver, Stock..." value="${esc(searchQ)}" style="padding-left:34px" aria-label="Universal asset selector" />
              </div>
              <select id="mk-universal-select" class="select" style="width:auto;min-width:190px;font-weight:700" aria-label="Quick select symbol">
                <optgroup label="Featured">
                  <option value="XAU/USD" ${sel.symbol === 'XAU/USD' ? 'selected' : ''}>🥇 Gold — XAU/USD</option>
                  <option value="BTC/USDT" ${sel.symbol === 'BTC/USDT' ? 'selected' : ''}>₿ Bitcoin — BTC/USDT</option>
                  <option value="XAG/USD" ${sel.symbol === 'XAG/USD' ? 'selected' : ''}>🥈 Silver — XAG/USD</option>
                </optgroup>
                <optgroup label="Crypto (Live Binance)">
                  ${TV.data.market.assets.filter((a) => a.category === 'crypto').map((a) =>
                    `<option value="${a.symbol}" ${a.symbol === sel.symbol ? 'selected' : ''}>${isStarred(a.symbol) ? '★ ' : ''}${a.symbol} — ${a.name}</option>`
                  ).join('')}
                </optgroup>
                <optgroup label="Stocks, Forex & Energy">
                  ${TV.data.market.assets.filter((a) => a.category !== 'crypto' && a.symbol !== 'XAU/USD' && a.symbol !== 'XAG/USD').map((a) =>
                    `<option value="${a.symbol}" ${a.symbol === sel.symbol ? 'selected' : ''}>${isStarred(a.symbol) ? '★ ' : ''}${a.symbol} — ${a.name}</option>`
                  ).join('')}
                </optgroup>
              </select>
            </div>
            <div class="row" style="gap:8px">
              <span class="text-muted mono" style="font-size:11.5px" id="mk-last-sync">Updated: ${lastSync}</span>
              <button class="btn btn-sm" id="mk-refresh-daily">${TV.icon('refresh', 13)} Refresh Daily</button>
            </div>
          </div>
        </section>

        <!-- Dedicated Separate Gold / BTC / Silver Cards -->
        <div class="grid-3">
          ${FEATURED.map((f) => {
            const a = TV.data.getAsset(f.symbol);
            const active = sel.symbol === f.symbol;
            const starred = isStarred(f.symbol);
            const up = a.changePct >= 0;
            const candles = TV.data.getCandles(f.symbol, '1D');
            return `
              <article class="stat-card" data-feat-sym="${f.symbol}" style="cursor:pointer;border-top:3px solid ${f.accent};${active ? 'border-color:var(--accent);box-shadow:0 0 0 1px var(--accent)' : ''}">
                <div class="row-between">
                  <div class="row" style="gap:8px">
                    <span style="font-size:20px;line-height:1">${f.icon}</span>
                    <div>
                      <strong style="font-size:15px;display:block">${f.label} <span class="text-muted" style="font-weight:500;font-size:12px">${a.symbol}</span></strong>
                      <span class="text-muted" style="font-size:11px">${f.sub}</span>
                    </div>
                  </div>
                  <div class="row" style="gap:5px">
                    <span class="badge ${a.isLive ? 'badge-bull' : 'badge-neutral'}" style="font-size:9.5px" id="mk-fbadge-${f.symbol.replace('/', '_')}">${a.isLive ? 'LIVE' : 'SIM'}</span>
                    <button type="button" class="btn-icon" data-mk-star="${f.symbol}" aria-label="Star ${f.symbol}" title="${starred ? 'Remove star' : 'Star favorite'}" style="padding:4px;color:${starred ? 'var(--warn)' : 'var(--text-muted)'}">${TV.icon('star', 14)}</button>
                  </div>
                </div>
                <div class="row-between" style="margin-top:6px">
                  <div>
                    <div class="stat-value" id="mk-fpx-${f.symbol.replace('/', '_')}">${TV.data.formatPrice(a.price, a.decimals)}</div>
                    <div class="mono ${up ? 'text-bull' : 'text-bear'}" style="font-size:12px" id="mk-fchg-${f.symbol.replace('/', '_')}">${up ? '+' : ''}${a.changePct.toFixed(2)}% (24H)</div>
                  </div>
                  <div>${TV.chart.sparkline(candles, up, 84, 34)}</div>
                </div>
                <div class="row-between text-muted mono" style="font-size:11px;padding-top:6px;border-top:1px solid var(--border-subtle)">
                  <span>H: ${TV.data.formatPrice(a.high24, a.decimals)}</span>
                  <span>L: ${TV.data.formatPrice(a.low24, a.decimals)}</span>
                  <span>Vol: ${TV.data.formatCompact(a.vol)}</span>
                </div>
              </article>
            `;
          }).join('')}
        </div>

        <!-- Interactive Daily Chart -->
        <section class="panel">
          <div class="panel-header">
            <div class="row" style="gap:8px">
              <h2 class="panel-title" style="font-size:16px">${sel.symbol}</h2>
              <span class="text-muted" style="font-size:12.5px">${sel.name}</span>
              <span id="mk-src-badge" class="badge ${sel.isLive ? 'badge-bull' : 'badge-neutral'}">${sel.isLive ? '● LIVE · ' + (sel.dataSource || 'API') : 'SIM'}</span>
              <button type="button" class="btn-icon" id="mk-hdr-star" title="${isStarred(sel.symbol) ? 'Unstar' : 'Star favorite'}" style="padding:4px;color:${isStarred(sel.symbol) ? 'var(--warn)' : 'var(--text-muted)'}">${TV.icon('star', 15)}</button>
            </div>
            <div class="row">
              <div class="seg-group">
                ${['candlestick', 'line', 'bar'].map((t) => `<button class="seg-btn ${TV.store.state.chartType === t ? 'active' : ''}" data-mk-type="${t}">${t === 'candlestick' ? 'Candles' : t === 'line' ? 'Line' : 'Bar'}</button>`).join('')}
              </div>
              <div class="seg-group">
                ${['1m', '5m', '10m', '15m', '1H', '4H', '1D', '1W', '1M'].map((tf) => `<button class="seg-btn ${marketTf === tf ? 'active' : ''}" data-mk-tf="${tf}" title="${tf === '1M' ? '1 Month' : tf === '1m' ? '1 Minute' : tf}">${tf}</button>`).join('')}
              </div>
              <button class="btn btn-sm btn-bull" id="mk-ai-analyze">${TV.icon('sparkle', 13)} AI Analyze</button>
              <button class="btn btn-sm" id="mk-go-ai">${TV.icon('bot', 13)} AI Idea</button>
              <button class="btn btn-sm btn-primary" id="mk-go-trade">${TV.icon('shield', 13)} Trade</button>
            </div>
          </div>
          <div class="chart-hud">
            <div class="ohlc-item"><span>O</span><b id="mk-o">—</b></div>
            <div class="ohlc-item"><span>H</span><b id="mk-h">—</b></div>
            <div class="ohlc-item"><span>L</span><b id="mk-l">—</b></div>
            <div class="ohlc-item"><span>C</span><b id="mk-c">—</b></div>
            <div class="ohlc-item"><span>Vol</span><b id="mk-v">—</b></div>
            <div class="row" style="margin-left:auto;gap:6px">
              <button class="chip active" data-mk-ov="volume">Vol</button>
              <button class="chip active" data-mk-ov="ema20">EMA 20</button>
              <button class="chip" data-mk-ov="sma50">SMA 50</button>
              <button class="chip" data-mk-ov="bb">BB</button>
              <button class="chip active" data-mk-ov="sr">S/R</button>
            </div>
          </div>
          <div class="chart-stage" style="border:none;border-radius:0">
            <canvas id="mk-canvas"></canvas>
          </div>
        </section>

        <!-- Starred & All Markets Table -->
        <section class="panel">
          <div class="panel-header">
            <div class="seg-group">
              <button class="seg-btn ${activeTab === 'all' ? 'active' : ''}" data-mk-tab="all">All Markets</button>
              <button class="seg-btn ${activeTab === 'starred' ? 'active' : ''}" data-mk-tab="starred">★ Starred (${starredCount})</button>
              <button class="seg-btn ${activeTab === 'crypto' ? 'active' : ''}" data-mk-tab="crypto">All Crypto</button>
              <button class="seg-btn ${activeTab === 'metals' ? 'active' : ''}" data-mk-tab="metals">Gold & Silver</button>
            </div>
            <span class="text-muted" style="font-size:11.5px">Gold &amp; Silver stream live OHLCV via Bybit V5 Linear WS/REST; Crypto streams via Binance Data Vision WS/REST.</span>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th style="width:40px">Star</th>
                  <th>Market</th>
                  <th>Feed</th>
                  <th class="text-right">Price</th>
                  <th class="text-right">Daily Change</th>
                  <th class="text-right">Daily High / Low</th>
                  <th class="text-right">Volume</th>
                  <th class="text-center">Daily Trend</th>
                </tr>
              </thead>
              <tbody id="mk-table-body"></tbody>
            </table>
          </div>
        </section>
      </div>
    `;

    // Initialize interactive chart
    const canvas = container.querySelector('#mk-canvas');
    chartInst = TV.chart.createChart(canvas, {
      symbol: sel.symbol,
      timeframe: marketTf,
      chartType: TV.store.state.chartType,
      height: 365,
      overlays: { volume: true, ema20: true, sma50: false, bb: false, sr: true },
      onHudUpdate: (cd, a) => {
        const o = container.querySelector('#mk-o');
        if (!o) return;
        o.textContent = TV.data.formatPrice(cd.open, a.decimals);
        container.querySelector('#mk-h').textContent = TV.data.formatPrice(cd.high, a.decimals);
        container.querySelector('#mk-l').textContent = TV.data.formatPrice(cd.low, a.decimals);
        const cEl = container.querySelector('#mk-c');
        cEl.textContent = TV.data.formatPrice(cd.close, a.decimals);
        cEl.className = cd.close >= cd.open ? 'text-bull' : 'text-bear';
        container.querySelector('#mk-v').textContent = TV.data.formatCompact(cd.volume);
      }
    });

    if (TV.live) TV.live.loadCandles(sel.symbol, marketTf);
    renderTable(container);

    // Events
    container.querySelector('#mk-universal-select').onchange = (e) => {
      TV.store.state.selectedSymbol = e.target.value;
      render(container);
    };
    const si = container.querySelector('#mk-universal-search');
    si.oninput = () => { searchQ = si.value; renderTable(container); };

    container.querySelector('#mk-refresh-daily').onclick = async () => {
      if (TV.live) {
        await TV.live.refreshTickers();
        await TV.live.loadCandles(TV.store.state.selectedSymbol, marketTf, true);
      }
      TV.store.toast('Daily market data refreshed', 'bull');
      onTick(container);
    };

    container.querySelectorAll('[data-feat-sym]').forEach((card) => {
      card.onclick = (e) => {
        if (e.target.closest('[data-mk-star]')) return;
        TV.store.state.selectedSymbol = card.dataset.featSym;
        render(container);
      };
    });
    container.querySelectorAll('[data-mk-star]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        TV.store.toggleWatchlist(btn.dataset.mkStar);
        render(container);
      };
    });
    container.querySelector('#mk-hdr-star').onclick = () => {
      TV.store.toggleWatchlist(sel.symbol);
      render(container);
    };
    container.querySelectorAll('[data-mk-type]').forEach((b) => {
      b.onclick = () => {
        TV.store.state.chartType = b.dataset.mkType;
        container.querySelectorAll('[data-mk-type]').forEach((x) => x.classList.toggle('active', x === b));
        chartInst.setType(b.dataset.mkType);
      };
    });
    container.querySelectorAll('[data-mk-tf]').forEach((b) => {
      b.onclick = () => {
        marketTf = b.dataset.mkTf;
        container.querySelectorAll('[data-mk-tf]').forEach((x) => x.classList.toggle('active', x === b));
        chartInst.setTimeframe(marketTf);
        if (TV.live) TV.live.loadCandles(TV.store.state.selectedSymbol, marketTf);
      };
    });
    container.querySelectorAll('[data-mk-ov]').forEach((b) => {
      b.onclick = () => {
        const k = b.dataset.mkOv;
        const next = !b.classList.contains('active');
        b.classList.toggle('active', next);
        chartInst.setOverlay(k, next);
      };
    });
    container.querySelectorAll('[data-mk-tab]').forEach((b) => {
      b.onclick = () => {
        activeTab = b.dataset.mkTab;
        container.querySelectorAll('[data-mk-tab]').forEach((x) => x.classList.toggle('active', x === b));
        renderTable(container);
      };
    });
    container.querySelector('#mk-ai-analyze').onclick = () => {
      TV.ai.openAnnotatedAnalysisModal(TV.store.state.selectedSymbol, marketTf, (lv) => {
        if (chartInst) chartInst.setLevels(lv);
      });
    };
    container.querySelector('#mk-go-ai').onclick = () => {
      TV.store.state.timeframe = marketTf;
      TV.app.navigate('assistant');
    };
    container.querySelector('#mk-go-trade').onclick = () => TV.app.navigate('trading');
  }

  function renderTable(container) {
    const tbody = container.querySelector('#mk-table-body');
    if (!tbody) return;
    const q = searchQ.trim().toLowerCase();
    const list = TV.data.market.assets.filter((a) => {
      if (activeTab === 'starred' && !isStarred(a.symbol)) return false;
      if (activeTab === 'crypto' && a.category !== 'crypto') return false;
      if (activeTab === 'metals' && a.symbol !== 'XAU/USD' && a.symbol !== 'XAG/USD') return false;
      if (q && !(a.symbol + ' ' + a.name + ' ' + a.category).toLowerCase().includes(q)) return false;
      return true;
    });

    if (!list.length) {
      tbody.innerHTML = `<tr><td colspan="8" class="empty-state">${activeTab === 'starred' ? 'No starred markets yet. Click the ★ icon next to any market to save it here.' : 'No matching markets.'}</td></tr>`;
      return;
    }

    tbody.innerHTML = list.map((a) => {
      const up = a.changePct >= 0;
      const starred = isStarred(a.symbol);
      const candles = TV.data.getCandles(a.symbol, '1D');
      return `
        <tr class="clickable ${a.symbol === TV.store.state.selectedSymbol ? 'selected' : ''}" data-mk-row="${a.symbol}">
          <td>
            <button type="button" class="btn-icon" data-row-star="${a.symbol}" aria-label="Star ${a.symbol}" style="padding:4px;color:${starred ? 'var(--warn)' : 'var(--text-muted)'}">${TV.icon('star', 14)}</button>
          </td>
          <td><strong>${a.symbol}</strong><div class="text-muted" style="font-size:11px">${a.name}</div></td>
          <td><span class="badge ${a.isLive ? 'badge-bull' : 'badge-neutral'}" style="font-size:9.5px">${a.isLive ? '● LIVE' : 'SIM'}</span></td>
          <td class="text-right mono"><strong>${TV.data.formatPrice(a.price, a.decimals)}</strong></td>
          <td class="text-right mono"><span class="badge ${up ? 'badge-bull' : 'badge-bear'}">${up ? '+' : ''}${a.changePct.toFixed(2)}%</span></td>
          <td class="text-right mono text-secondary" style="font-size:12px">${TV.data.formatPrice(a.high24, a.decimals)} / ${TV.data.formatPrice(a.low24, a.decimals)}</td>
          <td class="text-right mono">${TV.data.formatCompact(a.vol)}</td>
          <td class="text-center">${TV.chart.sparkline(candles, up, 64, 22)}</td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('[data-mk-row]').forEach((tr) => {
      tr.onclick = (e) => {
        if (e.target.closest('[data-row-star]')) return;
        TV.store.state.selectedSymbol = tr.dataset.mkRow;
        render(container);
      };
    });
    tbody.querySelectorAll('[data-row-star]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        TV.store.toggleWatchlist(btn.dataset.rowStar);
        render(container);
      };
    });
  }

  function onTick(container) {
    if (!container) return;
    const sync = container.querySelector('#mk-last-sync');
    if (sync && TV.live && TV.live.status.lastUpdate) {
      sync.textContent = 'Updated: ' + new Date(TV.live.status.lastUpdate).toLocaleTimeString();
    }
    FEATURED.forEach((f) => {
      const a = TV.data.getAsset(f.symbol);
      const idKey = f.symbol.replace('/', '_');
      const px = container.querySelector('#mk-fpx-' + idKey);
      const ch = container.querySelector('#mk-fchg-' + idKey);
      const bg = container.querySelector('#mk-fbadge-' + idKey);
      if (px) px.textContent = TV.data.formatPrice(a.price, a.decimals);
      if (ch) {
        ch.textContent = `${a.changePct >= 0 ? '+' : ''}${a.changePct.toFixed(2)}% (24H)`;
        ch.className = 'mono ' + (a.changePct >= 0 ? 'text-bull' : 'text-bear');
      }
      if (bg && a.isLive) { bg.textContent = 'LIVE'; bg.className = 'badge badge-bull'; }
    });
    const sel = TV.data.getAsset(TV.store.state.selectedSymbol);
    const sb = container.querySelector('#mk-src-badge');
    if (sb && sel.isLive) { sb.textContent = '● LIVE · ' + (sel.dataSource || 'API'); sb.className = 'badge badge-bull'; }
    if (chartInst) chartInst.draw();
    renderTable(container);
  }

  function onCandlesLoaded(container, payload) {
    if (!container || !payload) return;
    if (payload.symbol === TV.store.state.selectedSymbol && payload.timeframe === marketTf && chartInst) {
      chartInst.draw();
    }
  }

  function destroy() {
    if (chartInst) { chartInst.destroy(); chartInst = null; }
  }

  TV.views = TV.views || {};
  TV.views.markets = { render, onTick, onCandlesLoaded, destroy };
})(window.TV = window.TV || {});
