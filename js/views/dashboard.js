/* NexoPulse – View 1: Modern Trading Dashboard */
(function (TV) {
  let chartInst = null;
  let goldChartInst = null;
  let silverChartInst = null;
  let unsubMain = null;
  let unsubGold = null;
  let unsubSilver = null;
  let goldTf = '1H';
  let silverTf = '1H';
  let activeCat = 'all';
  let moverTab = 'gainers';

  function isBannerHidden() {
    try { return localStorage.getItem('tv_hide_hero') === '1'; } catch (_) { return false; }
  }
  function setBannerHidden(hide) {
    try { localStorage.setItem('tv_hide_hero', hide ? '1' : '0'); } catch (_) {}
  }

  function render(container) {
    const assets = TV.data.market.assets;
    const sel = TV.data.getAsset(TV.store.state.selectedSymbol);
    const topGainer = [...assets].sort((a, b) => b.changePct - a.changePct)[0];
    const topLoser = [...assets].sort((a, b) => a.changePct - b.changePct)[0];
    const advancers = assets.filter((a) => a.changePct >= 0).length;
    const sentimentPct = Math.round((advancers / assets.length) * 100);
    const totalVol = assets.reduce((s, a) => s + a.vol, 0);
    const activeAlerts = TV.store.state.alerts.filter((a) => a.active && !a.triggered).length;
    const inWatch = TV.store.state.watchlist.includes(sel.symbol);

    const hideHero = isBannerHidden();
    const user = TV.store.state.user;
    const esc = TV.store.escapeHtml;

    container.innerHTML = `
      <div class="stack">
        <!-- Clear Welcome / Auth Bar -->
        ${user ? `
          <section class="panel" style="border-left:4px solid var(--bull);background:linear-gradient(90deg, rgba(16,185,129,0.12), var(--bg-panel) 55%)">
            <div class="panel-body row-between" style="padding:12px 16px">
              <div class="row" style="gap:10px">
                <div class="avatar" style="width:36px;height:36px;font-size:13px">${esc(user.name.split(' ').map((x) => x[0]).join('').slice(0, 2).toUpperCase())}</div>
                <div>
                  <strong style="font-size:14.5px;display:block">Welcome back, ${esc(user.name)}!</strong>
                  <span class="text-secondary" style="font-size:12px">You're signed in — ready to analyze live markets and place manual paper trades.</span>
                </div>
              </div>
              <button class="btn btn-bull" id="dash-start-trading-cta">Start Trading ${TV.icon('arrowRight', 15)}</button>
            </div>
          </section>
        ` : `
          <section class="panel" style="border-left:4px solid var(--accent);background:linear-gradient(90deg, rgba(59,130,246,0.14), var(--bg-panel) 60%)">
            <div class="panel-body row-between" style="padding:14px 16px">
              <div style="max-width:640px">
                <strong style="font-size:15px;display:block">Welcome to NexoPulse — Sign In to Unlock Trading</strong>
                <span class="text-secondary" style="font-size:12.5px">Explore live crypto charts and free AI analysis anytime. <strong>Log in</strong> or <strong>create a free account</strong> to access the Trading Area and track your paper portfolio.</span>
              </div>
              <div class="row" style="gap:8px">
                <button class="btn" id="dash-login-cta">${TV.icon('user', 14)} Log In</button>
                <button class="btn btn-primary" id="dash-signup-cta">Create Free Account</button>
              </div>
            </div>
          </section>
        `}

        <!-- Clean NexoPulse Brand Hero Section (No decorative TradeVision images) -->
        ${hideHero ? `
          <div class="hero-banner-collapsed">
            <span class="text-secondary"><strong>NexoPulse</strong> — Smart Trading Assistant</span>
            <button class="btn btn-sm" id="hero-show-btn">${TV.icon('eye', 13)} Show Header</button>
          </div>
        ` : `
          <section class="hero-banner-card np-hero" aria-label="NexoPulse welcome header">
            <div class="np-hero-body">
              <div class="np-hero-brand">
                <img src="assets/favicon-64x64.png" alt="NexoPulse" class="np-hero-logo" />
                <div>
                  <div class="row" style="gap:10px;align-items:center;flex-wrap:wrap">
                    <h2 class="np-hero-title">NexoPulse</h2>
                    <span class="badge badge-bull" style="font-size:10px">LIVE MARKETS</span>
                    <span class="badge badge-warn" style="font-size:10px">DEMO TRADING</span>
                  </div>
                  <p class="np-hero-sub">Smart Trading Assistant for real-time <strong>Crypto</strong>, <strong>Gold</strong>, and <strong>Silver</strong> analysis, technical indicators, drawing tools, and risk-managed practice trading.</p>
                </div>
              </div>
              <div class="np-hero-pills">
                <span class="np-hero-pill">Live Binance WS</span>
                <span class="np-hero-pill">EMA · RSI · MACD</span>
                <span class="np-hero-pill">1m–1M Timeframes</span>
                <span class="np-hero-pill">1:2 R:R AI Analysis</span>
              </div>
            </div>
            <div class="hero-banner-bar">
              <div class="row" style="gap:8px;flex-wrap:wrap">
                <button class="btn btn-sm ${user ? 'btn-bull' : 'btn-primary'}" id="hero-trade-btn">${TV.icon('shield', 13)} ${user ? 'Start Demo Trading' : 'Log In to Trade'}</button>
                <button class="btn btn-sm" id="hero-start-btn">${TV.icon('candles', 13)} Charts</button>
                <button class="btn btn-sm" id="hero-ai-btn">${TV.icon('bot', 13)} AI Assistant</button>
                <button class="btn btn-sm" id="hero-gold-btn" style="border-color:rgba(245,158,11,0.5);color:var(--warn)">Gold Live</button>
                <button class="btn btn-sm" id="hero-risk-btn">${TV.icon('calc', 13)} Risk Calculator</button>
                <button class="btn btn-sm" id="hero-alerts-btn">${TV.icon('bell', 13)} Alerts</button>
                <button class="btn btn-sm" id="hero-learn-btn">${TV.icon('book', 13)} Academy</button>
                <a class="btn btn-sm" href="showcase.html" style="border-color:rgba(251,191,36,0.45);color:var(--warn)">${TV.icon('sparkle', 13)} 3D Showcase</a>
              </div>
              <button class="btn btn-sm btn-ghost" id="hero-hide-btn" title="Collapse header">${TV.icon('x', 13)} Hide</button>
            </div>
          </section>
        `}

        <!-- KPI Summary Strip -->
        <div class="grid-4">
          <div class="stat-card">
            <div class="stat-label">Market Breadth <span>${TV.icon('signal', 14)}</span></div>
            <div class="stat-value ${sentimentPct >= 50 ? 'text-bull' : 'text-bear'}">${sentimentPct}% Bullish</div>
            <div class="stat-meta">${advancers} advancers · ${assets.length - advancers} decliners</div>
          </div>
          <div class="stat-card" style="cursor:pointer" data-pick="${topGainer.symbol}">
            <div class="stat-label">Top Gainer <span class="badge badge-bull">24H</span></div>
            <div class="stat-value text-bull">${topGainer.symbol}</div>
            <div class="stat-meta mono">+${topGainer.changePct.toFixed(2)}% · $${TV.data.formatPrice(topGainer.price, topGainer.decimals)}</div>
          </div>
          <div class="stat-card" style="cursor:pointer" data-pick="${topLoser.symbol}">
            <div class="stat-label">Top Loser <span class="badge badge-bear">24H</span></div>
            <div class="stat-value text-bear">${topLoser.symbol}</div>
            <div class="stat-meta mono">${topLoser.changePct.toFixed(2)}% · $${TV.data.formatPrice(topLoser.price, topLoser.decimals)}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Tracked Volume <span>${TV.icon('bell', 14)}</span></div>
            <div class="stat-value">${TV.data.formatCompact(totalVol)}</div>
            <div class="stat-meta">${activeAlerts} active price alert${activeAlerts === 1 ? '' : 's'}</div>
          </div>
        </div>

        <!-- Primary Chart + Watchlist -->
        <div class="grid-dash" id="dash-chart-section">
          <section class="panel">
            <div class="panel-header">
              <div class="row">
                <div>
                  <div class="row" style="gap:8px">
                    <h2 class="panel-title" style="font-size:16px">${sel.symbol}</h2>
                    <span class="badge badge-neutral" style="text-transform:uppercase">${sel.category}</span>
                    <span id="dash-src-badge" class="badge ${sel.isLive ? 'badge-bull' : 'badge-neutral'}">${sel.isLive ? '● LIVE · ' + (sel.dataSource || 'API') : (TV.live && TV.live.isLiveSymbol(sel.symbol) ? 'CONNECTING…' : 'SIM')}</span>
                    <button id="dash-star-btn" class="btn-icon" title="${inWatch ? 'Remove from watchlist' : 'Add to watchlist'}" aria-label="Toggle watchlist" style="padding:4px;color:${inWatch ? 'var(--warn)' : 'var(--text-muted)'}">${TV.icon('star', 14)}</button>
                  </div>
                  <div class="panel-subtitle">${sel.name} · <span id="dash-live-price" class="mono" style="font-weight:700;color:var(--text-primary)">${TV.data.formatPrice(sel.price, sel.decimals)}</span> <span id="dash-live-chg" class="mono ${sel.changePct >= 0 ? 'text-bull' : 'text-bear'}">${sel.changePct >= 0 ? '+' : ''}${sel.changePct.toFixed(2)}%</span></div>
                </div>
              </div>
              <div class="row">
                <div class="seg-group" role="group" aria-label="Chart type">
                  ${['candlestick', 'line', 'bar'].map((t) => `<button class="seg-btn ${TV.store.state.chartType === t ? 'active' : ''}" data-chart-type="${t}">${t === 'candlestick' ? 'Candles' : t === 'line' ? 'Line' : 'Bar'}</button>`).join('')}
                </div>
                <div class="seg-group" role="group" aria-label="Timeframe">
                  ${['1m', '5m', '10m', '15m', '1H', '4H', '1D', '1W', '1M'].map((tf) => `<button class="seg-btn ${TV.store.state.timeframe === tf ? 'active' : ''}" data-tf="${tf}" title="${tf === '1M' ? '1 Month' : tf === '1m' ? '1 Minute' : tf}">${tf}</button>`).join('')}
                </div>
                <button class="btn btn-sm btn-bull" id="dash-ai-analyze">${TV.icon('sparkle', 13)} AI Analyze</button>
                <button class="btn btn-sm btn-primary" id="dash-open-ta">${TV.icon('candles', 13)} Full TA</button>
              </div>
            </div>
            <div class="chart-hud" id="dash-chart-hud">
              <div class="ohlc-item"><span>O</span><b id="hud-o">—</b></div>
              <div class="ohlc-item"><span>H</span><b id="hud-h">—</b></div>
              <div class="ohlc-item"><span>L</span><b id="hud-l">—</b></div>
              <div class="ohlc-item"><span>C</span><b id="hud-c">—</b></div>
              <div class="ohlc-item"><span>Vol</span><b id="hud-v">—</b></div>
              <div class="row" style="margin-left:auto;gap:6px">
                <button class="chip active" data-dash-ov="volume">Vol</button>
                <button class="chip" data-dash-ov="ema20">EMA 20</button>
                <button class="chip" data-dash-ov="sma50">SMA 50</button>
                <button class="chip" data-dash-ov="bb">BB</button>
                <button class="chip" data-dash-ov="sr">S/R</button>
              </div>
            </div>
            <div class="chart-stage" style="border:none;border-radius:0">
              <canvas id="dash-canvas"></canvas>
            </div>
          </section>

          <!-- Customizable Watchlist -->
          <aside class="panel" style="display:flex;flex-direction:column">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">${TV.icon('star', 15)} Watchlist</h2>
                <div class="panel-subtitle">${TV.store.state.watchlist.length} symbols tracked</div>
              </div>
              <button class="btn btn-sm" id="btn-edit-watch">${TV.icon('plus', 13)} Manage</button>
            </div>
            <div id="dash-watchlist" style="flex:1;overflow-y:auto;max-height:438px"></div>
          </aside>
        </div>

        <!-- Dedicated Native Gold (XAU/USD) & Silver (XAG/USD) Live Charts (Isolated Instances) -->
        <section class="grid-2" id="dash-metals-row" style="gap:16px;align-items:stretch">
          <article class="panel" id="dash-gold-card" style="min-width:0;width:100%;overflow:hidden">
            <div class="panel-header" style="gap:8px;flex-wrap:wrap">
              <div>
                <div class="row" style="gap:7px;flex-wrap:wrap">
                  <h2 class="panel-title" style="font-size:15px">🥇 Gold (XAU/USD)</h2>
                  <span id="dg-src-badge" class="badge ${TV.data.getAsset('XAU/USD').isLive ? 'badge-bull' : 'badge-neutral'}" style="font-size:9.5px">${TV.data.getAsset('XAU/USD').isLive ? '● LIVE · ' + (TV.data.getAsset('XAU/USD').dataSource || 'Bybit XAUUSDT') : 'CONNECTING…'}</span>
                </div>
                <div class="panel-subtitle mono" style="margin-top:2px">
                  <strong id="dg-live-px" style="color:var(--text-primary);font-size:13.5px">${TV.data.getAsset('XAU/USD').isLive ? '$' + TV.data.formatPrice(TV.data.getAsset('XAU/USD').price, 2) : '—'}</strong>
                  <span id="dg-live-chg" class="${TV.data.getAsset('XAU/USD').changePct >= 0 ? 'text-bull' : 'text-bear'}" style="margin-left:6px">${TV.data.getAsset('XAU/USD').isLive ? (TV.data.getAsset('XAU/USD').changePct >= 0 ? '+' : '') + TV.data.getAsset('XAU/USD').changePct.toFixed(2) + '%' : ''}</span>
                </div>
              </div>
              <div class="row" style="gap:5px;flex-wrap:wrap">
                <div class="seg-group" role="group" aria-label="Gold timeframe">
                  ${['15m', '1H', '4H', '1D'].map((tf) => `<button type="button" class="seg-btn ${goldTf === tf ? 'active' : ''}" data-dg-tf="${tf}" style="padding:2px 7px;font-size:10.5px">${tf}</button>`).join('')}
                </div>
                <button type="button" class="btn btn-sm btn-bull" id="dg-ai-btn" style="padding:3px 8px;font-size:10.5px">${TV.icon('sparkle', 12)} AI</button>
              </div>
            </div>
            <div class="chart-stage" style="border:none;border-radius:0;min-width:0;width:100%;overflow:hidden">
              <canvas id="dash-gold-canvas"></canvas>
            </div>
          </article>

          <article class="panel" id="dash-silver-card" style="min-width:0;width:100%;overflow:hidden">
            <div class="panel-header" style="gap:8px;flex-wrap:wrap">
              <div>
                <div class="row" style="gap:7px;flex-wrap:wrap">
                  <h2 class="panel-title" style="font-size:15px">🥈 Silver (XAG/USD)</h2>
                  <span id="ds-src-badge" class="badge ${TV.data.getAsset('XAG/USD').isLive ? 'badge-bull' : 'badge-neutral'}" style="font-size:9.5px">${TV.data.getAsset('XAG/USD').isLive ? '● LIVE · ' + (TV.data.getAsset('XAG/USD').dataSource || 'Bybit XAGUSDT') : 'CONNECTING…'}</span>
                </div>
                <div class="panel-subtitle mono" style="margin-top:2px">
                  <strong id="ds-live-px" style="color:var(--text-primary);font-size:13.5px">${TV.data.getAsset('XAG/USD').isLive ? '$' + TV.data.formatPrice(TV.data.getAsset('XAG/USD').price, 3) : '—'}</strong>
                  <span id="ds-live-chg" class="${TV.data.getAsset('XAG/USD').changePct >= 0 ? 'text-bull' : 'text-bear'}" style="margin-left:6px">${TV.data.getAsset('XAG/USD').isLive ? (TV.data.getAsset('XAG/USD').changePct >= 0 ? '+' : '') + TV.data.getAsset('XAG/USD').changePct.toFixed(2) + '%' : ''}</span>
                </div>
              </div>
              <div class="row" style="gap:5px;flex-wrap:wrap">
                <div class="seg-group" role="group" aria-label="Silver timeframe">
                  ${['15m', '1H', '4H', '1D'].map((tf) => `<button type="button" class="seg-btn ${silverTf === tf ? 'active' : ''}" data-ds-tf="${tf}" style="padding:2px 7px;font-size:10.5px">${tf}</button>`).join('')}
                </div>
                <button type="button" class="btn btn-sm btn-bull" id="ds-ai-btn" style="padding:3px 8px;font-size:10.5px">${TV.icon('sparkle', 12)} AI</button>
              </div>
            </div>
            <div class="chart-stage" style="border:none;border-radius:0;min-width:0;width:100%;overflow:hidden">
              <canvas id="dash-silver-canvas"></canvas>
            </div>
          </article>
        </section>

        <!-- Market Overview Table: Stocks / Forex / Crypto / Commodities -->
        <section class="panel">
          <div class="panel-header">
            <div class="row">
              <h2 class="panel-title">${TV.icon('globe', 16)} Live Markets</h2>
              <div class="seg-group" role="group" aria-label="Asset class filter">
                ${[['all', 'All'], ['stocks', 'Stocks'], ['forex', 'Forex'], ['crypto', 'Crypto'], ['commodities', 'Commodities']].map(([k, l]) =>
                  `<button class="seg-btn ${activeCat === k ? 'active' : ''}" data-cat="${k}">${l}</button>`
                ).join('')}
              </div>
            </div>
            <div class="seg-group" role="group" aria-label="Sort movers">
              <button class="seg-btn ${moverTab === 'gainers' ? 'active' : ''}" data-mover="gainers">Top Gainers</button>
              <button class="seg-btn ${moverTab === 'losers' ? 'active' : ''}" data-mover="losers">Top Losers</button>
              <button class="seg-btn ${moverTab === 'volume' ? 'active' : ''}" data-mover="volume">Highest Volume</button>
            </div>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Symbol</th>
                  <th>Asset Class</th>
                  <th class="text-right">Price</th>
                  <th class="text-right">24H Change</th>
                  <th class="text-right">24H High / Low</th>
                  <th class="text-right">Volume</th>
                  <th class="text-center">Trend (24)</th>
                  <th class="text-right">Actions</th>
                </tr>
              </thead>
              <tbody id="dash-market-body"></tbody>
            </table>
          </div>
        </section>

        <div class="banner banner-info" style="font-size:12px">
          ${TV.icon('alert', 15)}
          <span><strong>Market Feed Sources:</strong> Crypto pairs (BTC/USDT, ETH/USDT, SOL/USDT, BNB/USDT, XRP/USDT, DOGE/USDT, ADA/USDT, AVAX/USDT) stream <strong>real-time OHLCV candles</strong> from Binance Data Vision WebSocket/REST (with Coinbase &amp; CoinGecko fallbacks). Gold (<code>XAU/USD</code>) and Silver (<code>XAG/USD</code>) stream <strong>live OHLCV candles &amp; 24h tickers</strong> directly from Bybit V5 Public Linear (<code>XAUUSDT</code> &amp; <code>XAGUSDT</code>). Stocks, Forex &amp; Energy currently use simulated demo data for educational analysis.</span>
        </div>
      </div>
    `;

    // Initialize Chart
    const canvas = container.querySelector('#dash-canvas');
    chartInst = TV.chart.createChart(canvas, {
      symbol: sel.symbol,
      timeframe: TV.store.state.timeframe,
      chartType: TV.store.state.chartType,
      height: 375,
      overlays: { volume: true, ema20: false, sma50: false, bb: false, sr: false },
      onHudUpdate: (cd, asset) => {
        const o = container.querySelector('#hud-o');
        if (!o) return;
        const cls = cd.close >= cd.open ? 'text-bull' : 'text-bear';
        o.textContent = TV.data.formatPrice(cd.open, asset.decimals);
        container.querySelector('#hud-h').textContent = TV.data.formatPrice(cd.high, asset.decimals);
        container.querySelector('#hud-l').textContent = TV.data.formatPrice(cd.low, asset.decimals);
        const cEl = container.querySelector('#hud-c');
        cEl.textContent = TV.data.formatPrice(cd.close, asset.decimals);
        cEl.className = cls;
        container.querySelector('#hud-v').textContent = TV.data.formatCompact(cd.volume);
      }
    });

    renderWatchlist(container);
    renderMarketTable(container);

    // Subscribe & fetch genuine historical OHLCV + live WS klines simultaneously for main, Gold & Silver
    if (TV.live && TV.live.isLiveSymbol(sel.symbol)) {
      if (unsubMain) { unsubMain(); unsubMain = null; }
      if (TV.live.subscribeStream) unsubMain = TV.live.subscribeStream(sel.symbol, TV.store.state.timeframe);
      TV.live.loadCandles(sel.symbol, TV.store.state.timeframe);
    }

    // Mount two distinct, isolated native canvas chart instances for Gold (XAU/USD) and Silver (XAG/USD)
    const goldCv = container.querySelector('#dash-gold-canvas');
    const silverCv = container.querySelector('#dash-silver-canvas');
    if (goldCv) {
      goldChartInst = TV.chart.createChart(goldCv, {
        symbol: 'XAU/USD',
        timeframe: goldTf,
        chartType: 'candlestick',
        height: 245,
        showDrawToolbar: false,
        showIndicatorControls: false,
        overlays: { volume: true, ema20: true, sr: true }
      });
    }
    if (silverCv) {
      silverChartInst = TV.chart.createChart(silverCv, {
        symbol: 'XAG/USD',
        timeframe: silverTf,
        chartType: 'candlestick',
        height: 245,
        showDrawToolbar: false,
        showIndicatorControls: false,
        overlays: { volume: true, ema20: true, sr: true }
      });
    }
    if (TV.live) {
      if (unsubGold) { unsubGold(); unsubGold = null; }
      if (unsubSilver) { unsubSilver(); unsubSilver = null; }
      if (TV.live.subscribeStream) {
        unsubGold = TV.live.subscribeStream('XAU/USD', goldTf);
        unsubSilver = TV.live.subscribeStream('XAG/USD', silverTf);
      }
      TV.live.loadCandles('XAU/USD', goldTf);
      TV.live.loadCandles('XAG/USD', silverTf);
    }
    container.querySelectorAll('[data-dg-tf]').forEach((b) => {
      b.onclick = () => {
        goldTf = b.dataset.dgTf;
        container.querySelectorAll('[data-dg-tf]').forEach((x) => x.classList.toggle('active', x === b));
        if (goldChartInst) goldChartInst.setTimeframe(goldTf);
        if (TV.live) {
          if (unsubGold) { unsubGold(); unsubGold = null; }
          if (TV.live.subscribeStream) unsubGold = TV.live.subscribeStream('XAU/USD', goldTf);
          TV.live.loadCandles('XAU/USD', goldTf);
        }
      };
    });
    container.querySelectorAll('[data-ds-tf]').forEach((b) => {
      b.onclick = () => {
        silverTf = b.dataset.dsTf;
        container.querySelectorAll('[data-ds-tf]').forEach((x) => x.classList.toggle('active', x === b));
        if (silverChartInst) silverChartInst.setTimeframe(silverTf);
        if (TV.live) {
          if (unsubSilver) { unsubSilver(); unsubSilver = null; }
          if (TV.live.subscribeStream) unsubSilver = TV.live.subscribeStream('XAG/USD', silverTf);
          TV.live.loadCandles('XAG/USD', silverTf);
        }
      };
    });
    const dgAi = container.querySelector('#dg-ai-btn');
    if (dgAi) dgAi.onclick = () => TV.ai.openAnnotatedAnalysisModal('XAU/USD', goldTf, (lv) => { if (goldChartInst) goldChartInst.setLevels(lv); });
    const dsAi = container.querySelector('#ds-ai-btn');
    if (dsAi) dsAi.onclick = () => TV.ai.openAnnotatedAnalysisModal('XAG/USD', silverTf, (lv) => { if (silverChartInst) silverChartInst.setLevels(lv); });

    // Welcome / Auth bar CTAs
    const dLogin = container.querySelector('#dash-login-cta');
    if (dLogin) dLogin.onclick = () => TV.auth.open('login');
    const dSignup = container.querySelector('#dash-signup-cta');
    if (dSignup) dSignup.onclick = () => TV.auth.open('signup');
    const dStartTrade = container.querySelector('#dash-start-trading-cta');
    if (dStartTrade) dStartTrade.onclick = () => TV.app.navigate('trading');

    // Hero banner actions
    const heroHide = container.querySelector('#hero-hide-btn');
    if (heroHide) heroHide.onclick = () => { setBannerHidden(true); render(container); };
    const heroShow = container.querySelector('#hero-show-btn');
    if (heroShow) heroShow.onclick = () => { setBannerHidden(false); render(container); };
    const heroTrade = container.querySelector('#hero-trade-btn');
    if (heroTrade) heroTrade.onclick = () => TV.app.navigate('trading');
    const heroStart = container.querySelector('#hero-start-btn');
    if (heroStart) heroStart.onclick = () => {
      const target = container.querySelector('#dash-chart-section');
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };
    const heroMedia = container.querySelector('#hero-media-cta');
    if (heroMedia) {
      heroMedia.onclick = () => {
        const target = container.querySelector('#dash-chart-section');
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      };
      heroMedia.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); heroMedia.click(); } };
    }
    const heroAi = container.querySelector('#hero-ai-btn');
    if (heroAi) heroAi.onclick = () => TV.app.navigate('assistant');
    const heroGold = container.querySelector('#hero-gold-btn');
    if (heroGold) heroGold.onclick = () => {
      TV.store.state.selectedSymbol = 'XAU/USD';
      TV.app.navigate('markets');
    };
    const heroRisk = container.querySelector('#hero-risk-btn');
    if (heroRisk) heroRisk.onclick = () => TV.app.navigate('calculator');
    const heroAlerts = container.querySelector('#hero-alerts-btn');
    if (heroAlerts) heroAlerts.onclick = () => TV.app.navigate('signals');
    const heroLearn = container.querySelector('#hero-learn-btn');
    if (heroLearn) heroLearn.onclick = () => TV.app.navigate('learning');

    // Events
    container.querySelectorAll('[data-pick]').forEach((el) => {
      el.onclick = () => selectSymbol(el.dataset.pick);
    });
    container.querySelector('#dash-star-btn').onclick = () => {
      TV.store.toggleWatchlist(sel.symbol);
      render(container);
    };
    container.querySelector('#dash-ai-analyze').onclick = () => {
      TV.ai.openAnnotatedAnalysisModal(TV.store.state.selectedSymbol, TV.store.state.timeframe, (lv) => {
        if (chartInst) chartInst.setLevels(lv);
      });
    };
    container.querySelector('#dash-open-ta').onclick = () => TV.app.navigate('technical');
    container.querySelector('#btn-edit-watch').onclick = () => openWatchlistModal(container);

    container.querySelectorAll('[data-chart-type]').forEach((b) => {
      b.onclick = () => {
        TV.store.state.chartType = b.dataset.chartType;
        container.querySelectorAll('[data-chart-type]').forEach((x) => x.classList.toggle('active', x === b));
        chartInst.setType(b.dataset.chartType);
      };
    });
    container.querySelectorAll('[data-tf]').forEach((b) => {
      b.onclick = () => {
        TV.store.state.timeframe = b.dataset.tf;
        container.querySelectorAll('[data-tf]').forEach((x) => x.classList.toggle('active', x === b));
        chartInst.setTimeframe(b.dataset.tf);
        if (TV.live && TV.live.isLiveSymbol(TV.store.state.selectedSymbol)) {
          if (unsubMain) { unsubMain(); unsubMain = null; }
          if (TV.live.subscribeStream) unsubMain = TV.live.subscribeStream(TV.store.state.selectedSymbol, b.dataset.tf);
          TV.live.loadCandles(TV.store.state.selectedSymbol, b.dataset.tf);
        }
      };
    });
    container.querySelectorAll('[data-dash-ov]').forEach((b) => {
      b.onclick = () => {
        const k = b.dataset.dashOv;
        const next = !b.classList.contains('active');
        b.classList.toggle('active', next);
        chartInst.setOverlay(k, next);
      };
    });
    container.querySelectorAll('[data-cat]').forEach((b) => {
      b.onclick = () => {
        activeCat = b.dataset.cat;
        container.querySelectorAll('[data-cat]').forEach((x) => x.classList.toggle('active', x === b));
        renderMarketTable(container);
      };
    });
    container.querySelectorAll('[data-mover]').forEach((b) => {
      b.onclick = () => {
        moverTab = b.dataset.mover;
        container.querySelectorAll('[data-mover]').forEach((x) => x.classList.toggle('active', x === b));
        renderMarketTable(container);
      };
    });
  }

  function selectSymbol(sym) {
    TV.store.state.selectedSymbol = sym;
    TV.app.rerender();
  }

  function renderWatchlist(container) {
    const el = container.querySelector('#dash-watchlist');
    if (!el) return;
    const list = TV.store.state.watchlist;
    if (!list.length) {
      el.innerHTML = `<div class="empty-state">Your watchlist is empty.<br/><button class="btn btn-sm btn-primary" style="margin-top:8px" id="empty-add-w">Add Symbols</button></div>`;
      const btn = el.querySelector('#empty-add-w');
      if (btn) btn.onclick = () => openWatchlistModal(container);
      return;
    }
    el.innerHTML = list.map((sym) => {
      const a = TV.data.getAsset(sym);
      const candles = TV.data.getCandles(sym, '1H');
      const isUp = a.changePct >= 0;
      const isSel = sym === TV.store.state.selectedSymbol;
      return `
        <div class="watch-item ${isSel ? 'active' : ''}" data-wsym="${sym}">
          <div style="min-width:0">
            <div style="font-weight:700;font-size:13px">${a.symbol}</div>
            <div class="text-muted" style="font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${a.name}</div>
          </div>
          <div>${TV.chart.sparkline(candles, isUp, 52, 20)}</div>
          <div class="text-right mono ${a.lastDir > 0 ? 'flash-up' : a.lastDir < 0 ? 'flash-down' : ''}">
            <div style="font-weight:700;font-size:12.5px">${TV.data.formatPrice(a.price, a.decimals)}</div>
            <div class="${isUp ? 'text-bull' : 'text-bear'}" style="font-size:11px">${isUp ? '+' : ''}${a.changePct.toFixed(2)}%</div>
          </div>
          <button class="btn-ghost" data-wrem="${sym}" title="Remove" style="padding:3px" aria-label="Remove ${sym}">${TV.icon('x', 13)}</button>
        </div>
      `;
    }).join('');
    el.querySelectorAll('[data-wsym]').forEach((row) => {
      row.onclick = (e) => {
        if (e.target.closest('[data-wrem]')) return;
        selectSymbol(row.dataset.wsym);
      };
    });
    el.querySelectorAll('[data-wrem]').forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        TV.store.toggleWatchlist(btn.dataset.wrem);
        renderWatchlist(container);
      };
    });
  }

  function renderMarketTable(container) {
    const tbody = container.querySelector('#dash-market-body');
    if (!tbody) return;
    let list = TV.data.market.assets.filter((a) => activeCat === 'all' || a.category === activeCat);
    if (moverTab === 'gainers') list.sort((a, b) => b.changePct - a.changePct);
    else if (moverTab === 'losers') list.sort((a, b) => a.changePct - b.changePct);
    else list.sort((a, b) => b.vol - a.vol);

    tbody.innerHTML = list.map((a) => {
      const isUp = a.changePct >= 0;
      const inW = TV.store.state.watchlist.includes(a.symbol);
      const candles = TV.data.getCandles(a.symbol, '1H');
      return `
        <tr class="clickable ${a.symbol === TV.store.state.selectedSymbol ? 'selected' : ''}" data-row-sym="${a.symbol}">
          <td>
            <div class="row" style="gap:6px">
              <strong style="font-size:13.5px">${a.symbol}</strong>
              ${a.isLive ? `<span class="badge badge-bull" style="font-size:9.5px;padding:1px 5px">LIVE</span>` : ''}
            </div>
            <div class="text-muted" style="font-size:11.5px">${a.name}</div>
          </td>
          <td><span class="badge badge-neutral" style="text-transform:capitalize">${a.category}</span></td>
          <td class="text-right mono ${a.lastDir > 0 ? 'flash-up' : a.lastDir < 0 ? 'flash-down' : ''}"><strong>${TV.data.formatPrice(a.price, a.decimals)}</strong></td>
          <td class="text-right mono"><span class="badge ${isUp ? 'badge-bull' : 'badge-bear'}">${isUp ? '+' : ''}${a.changePct.toFixed(2)}%</span></td>
          <td class="text-right mono text-secondary" style="font-size:12px">${TV.data.formatPrice(a.high24, a.decimals)} / ${TV.data.formatPrice(a.low24, a.decimals)}</td>
          <td class="text-right mono">${TV.data.formatCompact(a.vol)}</td>
          <td class="text-center">${TV.chart.sparkline(candles, isUp, 64, 22)}</td>
          <td class="text-right" style="white-space:nowrap">
            <button class="btn-icon" data-row-watch="${a.symbol}" title="Watchlist" style="color:${inW ? 'var(--warn)' : 'var(--text-muted)'}">${TV.icon('star', 13)}</button>
            <button class="btn btn-sm" data-row-ai="${a.symbol}">Ask AI</button>
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('[data-row-sym]').forEach((tr) => {
      tr.onclick = (e) => {
        if (e.target.closest('button')) return;
        selectSymbol(tr.dataset.rowSym);
      };
    });
    tbody.querySelectorAll('[data-row-watch]').forEach((b) => {
      b.onclick = () => {
        TV.store.toggleWatchlist(b.dataset.rowWatch);
        renderWatchlist(container);
        renderMarketTable(container);
      };
    });
    tbody.querySelectorAll('[data-row-ai]').forEach((b) => {
      b.onclick = () => {
        TV.store.state.selectedSymbol = b.dataset.rowAi;
        TV.app.navigate('assistant');
      };
    });
  }

  function openWatchlistModal(container) {
    const existing = document.getElementById('watch-modal');
    if (existing) existing.remove();
    const wrap = document.createElement('div');
    wrap.id = 'watch-modal';
    wrap.className = 'modal-backdrop';
    wrap.onclick = (e) => { if (e.target === wrap) wrap.remove(); };
    wrap.innerHTML = `
      <div class="modal" role="dialog" aria-modal="true">
        <div class="modal-header">
          <h3>Customize Watchlist</h3>
          <button class="btn-icon" id="wm-close" aria-label="Close">${TV.icon('x', 16)}</button>
        </div>
        <div class="modal-body">
          <div class="stack" style="gap:6px">
            ${TV.data.market.assets.map((a) => {
              const checked = TV.store.state.watchlist.includes(a.symbol);
              return `
                <label class="row-between" style="padding:8px 10px;border:1px solid var(--border-subtle);border-radius:var(--radius-sm);cursor:pointer;background:var(--bg-card)">
                  <div class="row">
                    <input type="checkbox" data-wchk="${a.symbol}" ${checked ? 'checked' : ''} />
                    <strong>${a.symbol}</strong>
                    <span class="text-muted" style="font-size:12px">${a.name}</span>
                  </div>
                  <span class="badge badge-neutral" style="text-transform:capitalize">${a.category}</span>
                </label>
              `;
            }).join('')}
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-primary" id="wm-done">Done</button>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);
    wrap.querySelectorAll('[data-wchk]').forEach((chk) => {
      chk.onchange = () => {
        TV.store.toggleWatchlist(chk.dataset.wchk);
        renderWatchlist(container);
        renderMarketTable(container);
      };
    });
    const finish = () => { wrap.remove(); renderWatchlist(container); };
    wrap.querySelector('#wm-close').onclick = finish;
    wrap.querySelector('#wm-done').onclick = finish;
  }

  function onTick(container) {
    if (!container) return;
    const sel = TV.data.getAsset(TV.store.state.selectedSymbol);
    const pEl = container.querySelector('#dash-live-price');
    const cEl = container.querySelector('#dash-live-chg');
    const bEl = container.querySelector('#dash-src-badge');
    if (pEl) pEl.textContent = TV.data.formatPrice(sel.price, sel.decimals);
    if (cEl) {
      cEl.textContent = `${sel.changePct >= 0 ? '+' : ''}${sel.changePct.toFixed(2)}%`;
      cEl.className = 'mono ' + (sel.changePct >= 0 ? 'text-bull' : 'text-bear');
    }
    if (bEl && sel.isLive) {
      bEl.textContent = '● LIVE · ' + (sel.dataSource || 'API');
      bEl.className = 'badge badge-bull';
    }
    if (chartInst) chartInst.draw();
    // Independently repaint Gold (2 dec) & Silver (3 dec) live headers and isolated canvas charts
    const gA = TV.data.getAsset('XAU/USD');
    const gp = container.querySelector('#dg-live-px');
    const gc = container.querySelector('#dg-live-chg');
    const gb = container.querySelector('#dg-src-badge');
    if (gp) gp.textContent = gA.isLive ? '$' + TV.data.formatPrice(gA.price, 2) : '—';
    if (gc) { gc.textContent = gA.isLive ? `${gA.changePct >= 0 ? '+' : ''}${gA.changePct.toFixed(2)}%` : ''; gc.className = gA.changePct >= 0 ? 'text-bull' : 'text-bear'; }
    if (gb && gA.isLive) { gb.textContent = '● LIVE · ' + (gA.dataSource || 'Bybit XAUUSDT'); gb.className = 'badge badge-bull'; }
    if (goldChartInst) goldChartInst.draw();

    const sA = TV.data.getAsset('XAG/USD');
    const sp = container.querySelector('#ds-live-px');
    const sc = container.querySelector('#ds-live-chg');
    const sb = container.querySelector('#ds-src-badge');
    if (sp) sp.textContent = sA.isLive ? '$' + TV.data.formatPrice(sA.price, 3) : '—';
    if (sc) { sc.textContent = sA.isLive ? `${sA.changePct >= 0 ? '+' : ''}${sA.changePct.toFixed(2)}%` : ''; sc.className = sA.changePct >= 0 ? 'text-bull' : 'text-bear'; }
    if (sb && sA.isLive) { sb.textContent = '● LIVE · ' + (sA.dataSource || 'Bybit XAGUSDT'); sb.className = 'badge badge-bull'; }
    if (silverChartInst) silverChartInst.draw();

    renderWatchlist(container);
    renderMarketTable(container);
  }

  function onCandlesLoaded(container, payload) {
    if (!container || !payload) return;
    if (payload.symbol === TV.store.state.selectedSymbol && payload.timeframe === TV.store.state.timeframe && chartInst) {
      chartInst.draw();
    }
    if (payload.symbol === 'XAU/USD' && goldChartInst) goldChartInst.draw();
    if (payload.symbol === 'XAG/USD' && silverChartInst) silverChartInst.draw();
    onTick(container);
  }

  function destroy() {
    if (unsubMain) { unsubMain(); unsubMain = null; }
    if (unsubGold) { unsubGold(); unsubGold = null; }
    if (unsubSilver) { unsubSilver(); unsubSilver = null; }
    if (chartInst) { chartInst.destroy(); chartInst = null; }
    if (goldChartInst) { goldChartInst.destroy(); goldChartInst = null; }
    if (silverChartInst) { silverChartInst.destroy(); silverChartInst = null; }
  }

  TV.views = TV.views || {};
  TV.views.dashboard = { render, onTick, onCandlesLoaded, destroy };
})(window.TV = window.TV || {});
