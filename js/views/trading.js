/* NexoPulse – View 10: Secure Trading Terminal (Paper Mode + Auth Gate + Manual Confirmation) */
(function (TV) {
  let chartInst = null;
  let orderSide = 'BUY';
  let orderType = 'market';
  let activeTab = 'positions';
  let quickUsd = 500;

  function render(container) {
    const user = TV.store.state.user;

    // 1) Strict Authentication Gate
    if (!user) {
      container.innerHTML = `
        <div class="stack" style="max-width:680px;margin:24px auto">
          <section class="panel" style="text-align:center;padding:34px 28px">
            <div style="width:54px;height:54px;border-radius:14px;background:var(--accent-soft);color:var(--accent);display:flex;align-items:center;justify-content:center;margin:0 auto 14px">
              ${TV.icon('shield', 28)}
            </div>
            <h2 style="margin:0;font-size:21px">Authentication Required for Trading Terminal</h2>
            <p class="text-secondary" style="margin:8px auto 20px;max-width:500px;font-size:13.5px">
              Sign in or create an account to access your isolated paper trading wallet, connect read-only exchange profiles, review live prices, and manually confirm every order.
            </p>
            <div class="row" style="justify-content:center;gap:10px;margin-bottom:20px">
              <button class="btn btn-primary" id="tr-gate-login">${TV.icon('user', 14)} Sign In</button>
              <button class="btn" id="tr-gate-signup">Create Account</button>
            </div>
            <div class="banner banner-warn" style="text-align:left;font-size:12px">
              ${TV.icon('alert', 16)}
              <span><strong>Safety First:</strong> NexoPulse never executes automatic trades, never stores real exchange API Secret Keys in the browser, and defaults to a safe <strong>$25,000 Paper Trading Sandbox</strong> with live Binance crypto prices.</span>
            </div>
          </section>
        </div>
      `;
      container.querySelector('#tr-gate-login').onclick = () => TV.auth.open('login');
      container.querySelector('#tr-gate-signup').onclick = () => TV.auth.open('signup');
      return;
    }

    const sym = TV.store.state.selectedSymbol;
    const tf = TV.store.state.timeframe;
    const asset = TV.data.getAsset(sym);
    const snap = TV.trading.getPortfolioSnapshot();
    const esc = TV.store.escapeHtml;

    container.innerHTML = `
      <div class="stack">
        <!-- Prominent DEMO / VIRTUAL Safety Banner -->
        <div class="banner banner-warn">
          ${TV.icon('shield', 16)}
          <div style="flex:1">
            <strong>DEMO / VIRTUAL TRADING ONLY — NOT REAL MONEY</strong> — Live crypto OHLCV streams from Binance Data Vision WS/API; gold &amp; silver stream live OHLCV from Bybit Linear WS/API.
            Real-money deposits and live orders are <strong>disabled (<code>403 REAL_MONEY_DISABLED</code>)</strong>. Every demo order requires manual confirmation.
          </div>
          <div class="row" style="gap:6px;flex-wrap:wrap">
            <span class="badge badge-warn">DEMO / VIRTUAL</span>
            <button type="button" class="btn btn-sm btn-bull" id="tr-add-demo-btn">${TV.icon('plus', 12)} Add Demo Funds</button>
            <button type="button" class="btn btn-sm" id="tr-live-blocked-btn" style="border-color:var(--bear);color:var(--bear)" title="Real-money trading is disabled">Live Mode (Disabled)</button>
          </div>
        </div>

        <!-- Account KPIs -->
        <div class="grid-4">
          <div class="stat-card">
            <div class="stat-label">Total Equity (Demo / Virtual)</div>
            <div class="stat-value" id="tr-equity">${TV.data.formatCurrency(snap.equity)}</div>
            <div class="stat-meta mono ${snap.totalReturn >= 0 ? 'text-bull' : 'text-bear'}" id="tr-return">${snap.totalReturn >= 0 ? '+' : ''}${TV.data.formatCurrency(snap.totalReturn)} (${snap.totalReturnPct.toFixed(2)}%)</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Available Demo Cash (Virtual)</div>
            <div class="stat-value" id="tr-cash">${TV.data.formatCurrency(snap.cash)}</div>
            <div class="stat-meta">${snap.openOrders.length} open demo limit order${snap.openOrders.length === 1 ? '' : 's'}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Unrealized P&L (Demo)</div>
            <div class="stat-value ${snap.unrealizedPnL >= 0 ? 'text-bull' : 'text-bear'}" id="tr-upnl">${TV.data.formatCurrency(snap.unrealizedPnL)}</div>
            <div class="stat-meta">${snap.positions.length} open demo position${snap.positions.length === 1 ? '' : 's'}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Realized P&L (Demo)</div>
            <div class="stat-value ${snap.realizedPnL >= 0 ? 'text-bull' : 'text-bear'}" id="tr-rpnl">${TV.data.formatCurrency(snap.realizedPnL)}</div>
            <div class="stat-meta">${snap.history.length} total demo record${snap.history.length === 1 ? '' : 's'}</div>
          </div>
        </div>

        <!-- Quick Market Chips: Crypto, Gold & Silver -->
        <div class="row" style="gap:6px;flex-wrap:wrap">
          <span class="text-muted" style="font-size:11.5px;margin-right:2px">Quick Select (Demo):</span>
          ${[
            ['BTC/USDT', 'BTC Crypto'],
            ['ETH/USDT', 'ETH Crypto'],
            ['SOL/USDT', 'SOL Crypto'],
            ['XAU/USD', 'Gold (XAU/USD)'],
            ['XAG/USD', 'Silver (XAG/USD)']
          ].map(([s, lbl]) => `<button type="button" class="chip ${sym === s ? 'active' : ''}" data-tr-quick="${s}">${lbl}</button>`).join('')}
        </div>

        <!-- Streamlined Beginner Demo Quick Buy / Sell Bar (Always prominent at top of trading panel!) -->
        <section class="demo-quick-bar" aria-label="Beginner Demo Quick Trade Panel">
          <div style="min-width:170px">
            <div class="row" style="gap:7px">
              <strong style="font-size:16px">${esc(sym)}</strong>
              <span class="badge badge-warn" style="font-size:9.5px">BEGINNER DEMO</span>
            </div>
            <div class="text-muted mono" style="font-size:11.5px;margin-top:3px" id="tr-qb-holding">
              Price: <strong id="tr-qb-px" style="color:var(--text-primary)">${TV.data.formatPrice(asset.price, asset.decimals)}</strong>
              · Owned: <strong>${(snap.positions.find((p) => p.symbol === sym)?.qty || 0).toFixed(4)} ${esc(asset.unit)}</strong>
            </div>
          </div>

          <div class="row" style="gap:8px;flex-wrap:wrap;align-items:center">
            <label for="tr-qb-usd" class="text-secondary" style="font-size:11.5px;font-weight:700">Practice Amount (USD)</label>
            <input id="tr-qb-usd" class="input mono" type="number" step="any" min="1" value="${quickUsd}" style="width:120px;padding:7px 10px;font-weight:700" aria-label="Virtual USD trade amount" />
            <div class="row" style="gap:4px">
              ${[100, 500, 1000, 5000].map((amt) => `<button type="button" class="chip" style="padding:3px 8px;font-size:11px" data-qb-preset="${amt}">$${amt.toLocaleString()}</button>`).join('')}
              <button type="button" class="chip" style="padding:3px 8px;font-size:11px" data-qb-max="1">Max</button>
            </div>
            <span class="text-muted mono" style="font-size:11px" id="tr-qb-est">≈ ${asset.price > 0 ? (quickUsd / asset.price).toFixed(asset.price > 100 ? 4 : 2) : '0'} ${esc(asset.unit)}</span>
          </div>

          <div class="demo-quick-actions">
            <button type="button" class="btn btn-bull demo-exec-btn" id="tr-qb-buy" aria-label="Buy ${esc(sym)} with virtual demo funds">
              ▲ BUY ${esc(sym.split('/')[0])}
            </button>
            <button type="button" class="btn btn-bear demo-exec-btn" id="tr-qb-sell" aria-label="Sell ${esc(sym)} with virtual demo funds">
              ▼ SELL ${esc(sym.split('/')[0])}
            </button>
          </div>
        </section>

        <!-- Main Terminal: Live Chart + Secure Order Ticket -->
        <div class="grid-dash" style="align-items:start">
          <section class="panel" style="min-width:0;width:100%">
            <div class="panel-header">
              <div class="row" style="gap:8px">
                <select id="tr-sym" class="select" style="width:auto;font-weight:700" aria-label="Trading instrument">
                  ${TV.data.market.assets.map((a) => `<option value="${a.symbol}" ${a.symbol === sym ? 'selected' : ''}>${a.symbol} — ${a.name}</option>`).join('')}
                </select>
                <span id="tr-src-badge" class="badge ${asset.isLive ? 'badge-bull' : 'badge-neutral'}">${asset.isLive ? '● LIVE · ' + (asset.dataSource || 'API') : (TV.live && TV.live.isLiveSymbol(sym) ? 'LOADING…' : 'SIM')}</span>
                <strong class="mono" id="tr-live-px" style="font-size:15px">${TV.data.formatPrice(asset.price, asset.decimals)}</strong>
                <span class="mono ${asset.changePct >= 0 ? 'text-bull' : 'text-bear'}" id="tr-live-chg" style="font-size:12.5px">${asset.changePct >= 0 ? '+' : ''}${asset.changePct.toFixed(2)}%</span>
              </div>
              <div class="row" style="gap:8px;flex-wrap:wrap">
                <button type="button" class="btn btn-sm" id="tr-add-sl" style="display:none;border-color:rgba(239,68,68,0.5);color:var(--bear)" title="Add draggable Stop Loss line on chart">+ SL</button>
                <button type="button" class="btn btn-sm" id="tr-add-tp" style="display:none;border-color:rgba(16,185,129,0.5);color:var(--bull)" title="Add draggable Take Profit line on chart">+ TP</button>
                <button class="btn btn-sm btn-bull" id="tr-ai-analyze">${TV.icon('sparkle', 13)} AI Analyze</button>
                <div class="seg-group">
                  ${['1m', '5m', '10m', '15m', '1H', '4H', '1D', '1W', '1M'].map((t) => `<button class="seg-btn ${tf === t ? 'active' : ''}" data-tr-tf="${t}" title="${t === '1M' ? '1 Month' : t === '1m' ? '1 Minute' : t}">${t}</button>`).join('')}
                </div>
              </div>
            </div>
            <div class="chart-stage" style="border:none;border-radius:0">
              <canvas id="tr-canvas"></canvas>
            </div>
          </section>

          <!-- Order Ticket -->
          <aside class="panel">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">${TV.icon('shield', 15)} Place Demo Order (Virtual)</h2>
                <div class="panel-subtitle">DEMO / VIRTUAL funds only · Live disabled (403)</div>
              </div>
              <span class="badge badge-warn">DEMO</span>
            </div>
            <form id="tr-order-form" class="panel-body stack" style="gap:11px">
              <div class="seg-group" style="width:100%">
                <button type="button" class="seg-btn ${orderSide === 'BUY' ? 'active' : ''}" data-side="BUY" style="flex:1;${orderSide === 'BUY' ? 'background:var(--bull)' : ''}">BUY</button>
                <button type="button" class="seg-btn ${orderSide === 'SELL' ? 'active' : ''}" data-side="SELL" style="flex:1;${orderSide === 'SELL' ? 'background:var(--bear)' : ''}">SELL</button>
              </div>

              <div class="seg-group" style="width:100%">
                <button type="button" class="seg-btn ${orderType === 'market' ? 'active' : ''}" data-otype="market" style="flex:1">Market</button>
                <button type="button" class="seg-btn ${orderType === 'limit' ? 'active' : ''}" data-otype="limit" style="flex:1">Limit</button>
              </div>

              <div class="field" id="tr-limit-wrap" style="display:${orderType === 'limit' ? 'flex' : 'none'}">
                <label for="tr-limit-px">Limit Price (${sym})</label>
                <input id="tr-limit-px" class="input mono" type="number" step="any" value="${asset.price}" />
              </div>

              <div class="field">
                <label for="tr-qty">Quantity (${asset.unit}) <span class="text-muted mono" style="font-size:11px" id="tr-avail-lbl">${orderSide === 'BUY' ? 'Avail: ' + TV.data.formatCurrency(snap.cash) : 'Margin: ' + TV.data.formatCurrency(snap.cash) + ' (Long: ' + (snap.positions.find((p) => p.symbol === sym && p.side !== 'SHORT')?.qty.toFixed(4) || '0') + ')'}</span></label>
                <input id="tr-qty" class="input mono" type="number" step="any" min="0" placeholder="0.00" value="${suggestDefaultQty(asset, snap.cash)}" />
                <div class="row" style="gap:5px;margin-top:2px">
                  ${[10, 25, 50, 100].map((pct) => `<button type="button" class="chip" style="padding:2px 8px;font-size:11px;flex:1;justify-content:center" data-qpct="${pct}">${pct === 100 ? 'Max' : pct + '%'}</button>`).join('')}
                </div>
              </div>

              <div class="grid-2" style="display:grid">
                <div class="field">
                  <label for="tr-sl">Stop Loss (${orderSide === 'SELL' ? 'above entry' : 'below entry'})</label>
                  <input id="tr-sl" class="input mono" type="number" step="any" placeholder="${orderSide === 'SELL' ? 'Above entry' : 'Below entry'}" />
                </div>
                <div class="field">
                  <label for="tr-tp">Take Profit (${orderSide === 'SELL' ? 'below entry' : 'above entry'})</label>
                  <input id="tr-tp" class="input mono" type="number" step="any" placeholder="${orderSide === 'SELL' ? 'Below entry' : 'Above entry'}" />
                </div>
              </div>

              <div id="tr-summary-box" style="background:var(--bg-card);border:1px solid var(--border-subtle);border-radius:var(--radius-sm);padding:10px;font-size:12px" class="stack"></div>
              <div id="tr-ticket-alerts" class="stack" style="gap:6px"></div>

              <button type="submit" id="tr-review-btn" class="btn ${orderSide === 'BUY' ? 'btn-bull' : 'btn-bear'}" style="width:100%">
                Review ${orderSide} Order ${TV.icon('arrowRight', 13)}
              </button>
              <div class="text-muted" style="font-size:10.5px;text-align:center">Clicking above opens a confirmation prompt. No trade runs automatically.</div>
            </form>
          </aside>
        </div>

        <!-- Bottom Deck: Positions, Open Orders, History, Exchange Connections, Audit Log -->
        <section class="panel">
          <div class="panel-header">
            <div class="seg-group" role="tablist">
              ${[
                ['positions', `Positions (${snap.positions.length})`],
                ['open', `Open Orders (${snap.openOrders.length})`],
                ['history', `Order History (${snap.history.length})`],
                ['exchanges', `Exchange Links (${snap.connections.length})`],
                ['audit', 'Security Log']
              ].map(([k, l]) => `<button class="seg-btn ${activeTab === k ? 'active' : ''}" data-tr-tab="${k}">${l}</button>`).join('')}
            </div>
            <div class="row">
              <button class="btn btn-sm" id="tr-export-csv">${TV.icon('download', 13)} Export CSV</button>
              <button class="btn btn-sm" id="tr-reset-acct">${TV.icon('refresh', 13)} Reset Sandbox</button>
            </div>
          </div>
          <div id="tr-tab-body"></div>
        </section>
      </div>
    `;

    // Sync active position execution markers & draggable SL/TP1-TP3 lines directly onto the chart canvas
    function syncChartPositionVisuals() {
      if (!chartInst) return;
      // Do NOT interrupt an active SL/TP drag operation during live price ticks
      if (chartInst.state && chartInst.state.draggingLevel) {
        chartInst.scheduleDraw();
        return;
      }
      const curSym = TV.store.state.selectedSymbol;
      const fresh = TV.trading.getPortfolioSnapshot();
      const pos = fresh.positions.find((p) => p.symbol === curSym);
      const slBtn = container.querySelector('#tr-add-sl');
      const tpBtn = container.querySelector('#tr-add-tp');
      if (pos && pos.qty > 0) {
        const isShort = pos.side === 'SHORT';
        chartInst.setLevels({
          side: isShort ? 'SHORT' : 'LONG',
          qty: pos.qty,
          entry: pos.avgEntry,
          stopLoss: pos.stopLoss || null,
          tp1: pos.takeProfit || null,
          tp2: pos.tp2 || null,
          tp3: pos.tp3 || null
        });
        chartInst.setMarkers([{
          time: pos.openedAt ? (typeof pos.openedAt === 'number' ? pos.openedAt : Date.parse(pos.openedAt)) : Date.now(),
          price: pos.avgEntry,
          side: isShort ? 'sell' : 'buy',
          active: true,
          label: `${isShort ? 'SHORT' : 'LONG'} ${pos.qty.toFixed(4)}`
        }]);
        if (slBtn) slBtn.style.display = pos.stopLoss ? 'none' : 'inline-flex';
        if (tpBtn) tpBtn.style.display = pos.takeProfit ? 'none' : 'inline-flex';
      } else {
        chartInst.setLevels(null);
        chartInst.setMarkers([]);
        if (slBtn) slBtn.style.display = 'none';
        if (tpBtn) tpBtn.style.display = 'none';
      }
    }

    function executeInstantClose(targetSym) {
      try {
        const res = TV.trading.closePositionInstant(targetSym);
        const sign = res.realizedPnL >= 0 ? '+' : '';
        TV.store.toast(`Closed ${res.symbol} (${res.qty.toFixed(4)}) @ ${TV.data.formatPrice(res.fillPrice, targetSym)} · P&L ${sign}${TV.data.formatCurrency(res.realizedPnL)}`, res.realizedPnL >= 0 ? 'bull' : 'warn');
        render(container);
      } catch (err) {
        TV.store.toast(err.message || 'Could not close position', 'bear');
      }
    }

    // Initialize live candlestick chart with draggable SL/TP & clickable on-chart Close Trade pill
    const canvas = container.querySelector('#tr-canvas');
    chartInst = TV.chart.createChart(canvas, {
      symbol: sym, timeframe: tf, chartType: 'candlestick', height: 340,
      overlays: { volume: true, ema20: true, sr: true },
      onLevelChange: (key, price) => {
        const curSym = TV.store.state.selectedSymbol;
        const patch = key === 'stopLoss' ? { stopLoss: price }
          : key === 'tp1' ? { takeProfit: price }
          : key === 'tp2' ? { tp2: price }
          : { tp3: price };
        const updated = TV.trading.updatePositionLevels(curSym, patch);
        if (updated) {
          const lbl = key === 'stopLoss' ? 'Stop Loss' : key.toUpperCase();
          // Keep order ticket SL/TP inputs synced live with on-chart drag updates
          if (key === 'stopLoss') {
            const slInp = container.querySelector('#tr-sl');
            if (slInp) slInp.value = price === null ? '' : price;
          } else if (key === 'tp1') {
            const tpInp = container.querySelector('#tr-tp');
            if (tpInp) tpInp.value = price === null ? '' : price;
          }
          TV.store.toast(price === null ? `Removed ${curSym} ${lbl}` : `Updated ${curSym} ${lbl} to ${TV.data.formatPrice(price, curSym)}`, 'info');
          syncChartPositionVisuals();
          renderTabContent(container);
        }
      },
      onClosePosition: (targetSym) => {
        executeInstantClose(targetSym);
      }
    });
    if (TV.live && TV.live.isLiveSymbol(sym)) {
      if (TV.live.setActiveStream) TV.live.setActiveStream(sym, tf);
      TV.live.loadCandles(sym, tf);
    }

    const addSlBtn = container.querySelector('#tr-add-sl');
    const addTpBtn = container.querySelector('#tr-add-tp');
    if (addSlBtn) addSlBtn.onclick = () => {
      const curSym = TV.store.state.selectedSymbol;
      const a = TV.data.getAsset(curSym);
      const pos = TV.trading.getPortfolioSnapshot().positions.find((p) => p.symbol === curSym);
      const isShort = pos && pos.side === 'SHORT';
      // Short SL sits ABOVE entry; Long SL sits BELOW entry
      const slPrice = Number(((isShort ? a.price * 1.02 : a.price * 0.98)).toFixed(a.decimals));
      TV.trading.updatePositionLevels(curSym, { stopLoss: slPrice });
      TV.store.toast(`Added draggable ${isShort ? 'SHORT ' : ''}Stop Loss @ ${TV.data.formatPrice(slPrice, curSym)} — drag line vertically to adjust`, 'info');
      syncChartPositionVisuals();
      renderTabContent(container);
    };
    if (addTpBtn) addTpBtn.onclick = () => {
      const curSym = TV.store.state.selectedSymbol;
      const a = TV.data.getAsset(curSym);
      const pos = TV.trading.getPortfolioSnapshot().positions.find((p) => p.symbol === curSym);
      const isShort = pos && pos.side === 'SHORT';
      // Short TP sits BELOW entry; Long TP sits ABOVE entry
      const tpPrice = Number(((isShort ? a.price * 0.96 : a.price * 1.04)).toFixed(a.decimals));
      TV.trading.updatePositionLevels(curSym, { takeProfit: tpPrice });
      TV.store.toast(`Added draggable ${isShort ? 'SHORT ' : ''}Take Profit @ ${TV.data.formatPrice(tpPrice, curSym)} — drag line vertically to adjust`, 'bull');
      syncChartPositionVisuals();
      renderTabContent(container);
    };

    syncChartPositionVisuals();
    renderTabContent(container);
    updateTicketSummary(container);

    // Wire events
    // Streamlined Beginner Demo Quick Buy / Sell wiring
    const updateQuickEst = () => {
      const val = Number(container.querySelector('#tr-qb-usd')?.value) || 0;
      quickUsd = val > 0 ? val : quickUsd;
      const curAsset = TV.data.getAsset(TV.store.state.selectedSymbol);
      const estEl = container.querySelector('#tr-qb-est');
      if (estEl && curAsset && curAsset.price > 0) {
        const q = val / curAsset.price;
        estEl.textContent = `≈ ${q >= 1 ? q.toFixed(2) : q.toFixed(5)} ${curAsset.unit}`;
      }
    };
    const qbUsdInput = container.querySelector('#tr-qb-usd');
    if (qbUsdInput) qbUsdInput.oninput = updateQuickEst;
    container.querySelectorAll('[data-qb-preset]').forEach((b) => {
      b.onclick = () => {
        if (qbUsdInput) qbUsdInput.value = b.dataset.qbPreset;
        updateQuickEst();
      };
    });
    const qbMax = container.querySelector('[data-qb-max]');
    if (qbMax) {
      qbMax.onclick = () => {
        const fresh = TV.trading.getPortfolioSnapshot();
        const usable = Math.max(0, Math.floor(fresh.cash * (1 - TV.trading.FEE_RATE - 0.0005) * 100) / 100);
        if (qbUsdInput) qbUsdInput.value = usable;
        updateQuickEst();
      };
    }
    const launchQuickOrder = (side) => {
      const curSym = TV.store.state.selectedSymbol;
      const curAsset = TV.data.getAsset(curSym);
      const fresh = TV.trading.getPortfolioSnapshot();
      const usdVal = Number(container.querySelector('#tr-qb-usd')?.value) || 0;
      if (side === 'BUY') {
        if (usdVal <= 0) { TV.store.toast('Enter a positive practice amount to buy.', 'bear'); return; }
        const maxNotional = fresh.cash / (1 + TV.trading.FEE_RATE);
        const effUsd = Math.min(usdVal, maxNotional);
        if (effUsd <= 0) { TV.store.toast('Insufficient virtual demo cash. Click "+ Add Demo Funds" above.', 'bear'); return; }
        const rawQty = effUsd / curAsset.price;
        const qty = Number((rawQty >= 1 ? Math.floor(rawQty * 10000) / 10000 : Math.floor(rawQty * 1000000) / 1000000));
        orderSide = 'BUY';
        orderType = 'market';
        const params = { symbol: curSym, side: 'BUY', type: 'market', qty, mode: 'demo' };
        openConfirmModal(container, params, TV.trading.previewOrder(params));
      } else {
        // Direct Sell / Short allowed in Demo / Learning mode without prior LONG inventory!
        const longPos = fresh.positions.find((p) => p.symbol === curSym && p.side !== 'SHORT');
        const maxNotional = fresh.cash / (1 + TV.trading.FEE_RATE);
        const effUsd = longPos ? Math.min(usdVal || longPos.qty * curAsset.price, longPos.qty * curAsset.price) : Math.min(usdVal, maxNotional);
        if (effUsd <= 0) {
          TV.store.toast('Insufficient virtual demo margin. Click "+ Add Demo Funds" above.', 'bear');
          return;
        }
        const rawQty = effUsd / curAsset.price;
        const qty = longPos
          ? Number(Math.min(longPos.qty, rawQty).toFixed(6))
          : Number((rawQty >= 1 ? Math.floor(rawQty * 10000) / 10000 : Math.floor(rawQty * 1000000) / 1000000));
        orderSide = 'SELL';
        orderType = 'market';
        const params = { symbol: curSym, side: 'SELL', type: 'market', qty: qty > 0 ? qty : 0.001, mode: 'demo' };
        openConfirmModal(container, params, TV.trading.previewOrder(params));
      }
    };
    const qbBuy = container.querySelector('#tr-qb-buy');
    const qbSell = container.querySelector('#tr-qb-sell');
    if (qbBuy) qbBuy.onclick = () => launchQuickOrder('BUY');
    if (qbSell) qbSell.onclick = () => launchQuickOrder('SELL');

    container.querySelector('#tr-add-demo-btn').onclick = () => openAddDemoFundsModal(container);
    container.querySelector('#tr-live-blocked-btn').onclick = () => {
      try {
        throw TV.trading.rejectRealMoney('Live trading mode');
      } catch (err) {
        TV.store.toast(err.message, 'bear');
        showBlockedModal('Live Trading Blocked', err.message);
      }
    };
    container.querySelectorAll('[data-tr-quick]').forEach((b) => {
      b.onclick = () => {
        TV.store.state.selectedSymbol = b.dataset.trQuick;
        render(container);
      };
    });
    container.querySelector('#tr-ai-analyze').onclick = () => {
      TV.ai.openAnnotatedAnalysisModal(TV.store.state.selectedSymbol, TV.store.state.timeframe, (lv) => {
        if (chartInst) chartInst.setLevels(lv);
      });
    };
    container.querySelector('#tr-sym').onchange = (e) => {
      TV.store.state.selectedSymbol = e.target.value;
      render(container);
    };
    container.querySelectorAll('[data-tr-tf]').forEach((b) => {
      b.onclick = () => {
        TV.store.state.timeframe = b.dataset.trTf;
        render(container);
      };
    });
    container.querySelectorAll('[data-side]').forEach((b) => {
      b.onclick = () => { orderSide = b.dataset.side; render(container); };
    });
    container.querySelectorAll('[data-otype]').forEach((b) => {
      b.onclick = () => { orderType = b.dataset.otype; render(container); };
    });
    container.querySelectorAll('[data-tr-tab]').forEach((b) => {
      b.onclick = () => {
        activeTab = b.dataset.trTab;
        container.querySelectorAll('[data-tr-tab]').forEach((x) => x.classList.toggle('active', x === b));
        renderTabContent(container);
      };
    });
    ['#tr-qty', '#tr-limit-px', '#tr-sl', '#tr-tp'].forEach((id) => {
      const el = container.querySelector(id);
      if (el) el.oninput = () => updateTicketSummary(container);
    });
    container.querySelectorAll('[data-qpct]').forEach((b) => {
      b.onclick = () => {
        const pct = Number(b.dataset.qpct) / 100;
        const fresh = TV.trading.getPortfolioSnapshot();
        const px = orderType === 'limit' ? (Number(container.querySelector('#tr-limit-px').value) || asset.price) : asset.price;
        if (orderSide === 'BUY') {
          const maxCash = fresh.cash * pct * (1 - TV.trading.FEE_RATE - 0.0005);
          const q = px > 0 ? maxCash / px : 0;
          container.querySelector('#tr-qty').value = q >= 1 ? q.toFixed(4) : q.toFixed(6);
        } else {
          const owned = fresh.positions.find((p) => p.symbol === sym)?.qty || 0;
          const q = pct === 1 ? Math.floor(owned * 1e6) / 1e6 : owned * pct;
          container.querySelector('#tr-qty').value = q.toFixed(6);
        }
        updateTicketSummary(container);
      };
    });

    container.querySelector('#tr-order-form').onsubmit = (e) => {
      e.preventDefault();
      const params = readOrderParams(container);
      const pv = TV.trading.previewOrder(params);
      if (pv.errors.length) {
        TV.store.toast(pv.errors[0], 'bear');
        updateTicketSummary(container);
        return;
      }
      openConfirmModal(container, params, pv);
    };

    container.querySelector('#tr-export-csv').onclick = () => {
      TV.trading.exportOrdersCsv();
      TV.store.toast('Order history exported as CSV', 'bull');
    };
    container.querySelector('#tr-reset-acct').onclick = () => {
      if (!confirm('Reset your paper trading sandbox back to $25,000.00 and clear positions/history?')) return;
      TV.trading.resetPaperAccount();
      TV.store.toast('Paper trading sandbox reset to $25,000.00', 'info');
      render(container);
    };
  }

  function suggestDefaultQty(asset, cash) {
    const budget = Math.min(cash * 0.05, 1000);
    const raw = asset.price > 0 ? budget / asset.price : 0;
    return raw >= 1 ? Number(raw.toFixed(2)) : Number(raw.toFixed(4));
  }

  function readOrderParams(container) {
    return {
      symbol: TV.store.state.selectedSymbol,
      side: orderSide,
      type: orderType,
      qty: Number(container.querySelector('#tr-qty')?.value) || 0,
      limitPrice: Number(container.querySelector('#tr-limit-px')?.value) || 0,
      stopLoss: container.querySelector('#tr-sl')?.value ? Number(container.querySelector('#tr-sl').value) : null,
      takeProfit: container.querySelector('#tr-tp')?.value ? Number(container.querySelector('#tr-tp').value) : null
    };
  }

  function updateTicketSummary(container) {
    const box = container.querySelector('#tr-summary-box');
    const alerts = container.querySelector('#tr-ticket-alerts');
    if (!box || !alerts) return;
    const pv = TV.trading.previewOrder(readOrderParams(container));
    box.innerHTML = `
      <div class="row-between"><span class="text-secondary">Execution Price</span><strong class="mono">${TV.data.formatPrice(pv.execPrice, pv.decimals)}</strong></div>
      <div class="row-between"><span class="text-secondary">Est. Value</span><strong class="mono">${TV.data.formatCurrency(pv.notional)}</strong></div>
      <div class="row-between"><span class="text-secondary">Est. Fee (0.10%)</span><strong class="mono">${TV.data.formatCurrency(pv.fee)}</strong></div>
      <div class="row-between" style="border-top:1px solid var(--border-subtle);padding-top:6px"><span style="font-weight:700">${pv.side === 'BUY' ? 'Total Cost' : 'Est. Proceeds'}</span><strong class="mono">${TV.data.formatCurrency(pv.total)}</strong></div>
    `;
    const msgs = [
      ...pv.errors.map((e) => `<div class="banner banner-bear" style="padding:7px 10px;font-size:11.5px">${TV.icon('alert', 13)}<span>${TV.store.escapeHtml(e)}</span></div>`),
      ...pv.warnings.map((w) => `<div class="banner banner-warn" style="padding:7px 10px;font-size:11.5px">${TV.icon('alert', 13)}<span>${TV.store.escapeHtml(w)}</span></div>`)
    ];
    alerts.innerHTML = msgs.join('');
  }

  // Mandatory Manual Order Confirmation Modal
  function openConfirmModal(container, params, pv) {
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.onclick = (e) => { if (e.target === wrap) wrap.remove(); };
    const esc = TV.store.escapeHtml;
    wrap.innerHTML = `
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="cfm-title">
        <div class="modal-header">
          <h3 id="cfm-title">${TV.icon('shield', 16)} Confirm Demo / Virtual ${pv.side} Order</h3>
          <button class="btn-icon" id="cfm-close" aria-label="Cancel">${TV.icon('x', 16)}</button>
        </div>
        <div class="modal-body stack">
          <div class="banner ${pv.side === 'BUY' ? 'banner-bull' : 'banner-bear'}" style="justify-content:space-between;align-items:center">
            <strong>${pv.side} ${pv.qty} ${esc(pv.symbol)}</strong>
            <span class="badge badge-warn">${pv.type.toUpperCase()} · DEMO / VIRTUAL</span>
          </div>
          <div class="stack" style="gap:6px;font-size:13px;background:var(--bg-card);padding:12px;border-radius:var(--radius-md);border:1px solid var(--border-subtle)">
            <div class="row-between"><span class="text-secondary">Account Mode</span><strong style="color:var(--warn)">DEMO / VIRTUAL (NOT REAL MONEY)</strong></div>
            <div class="row-between"><span class="text-secondary">Price Source</span><strong>${pv.isLive ? '● LIVE (' + pv.dataSource + ')' : 'Simulated Demo'}</strong></div>
            <div class="row-between"><span class="text-secondary">Execution Price</span><strong class="mono">${TV.data.formatPrice(pv.execPrice, pv.decimals)}</strong></div>
            <div class="row-between"><span class="text-secondary">Est. Fee (0.10%)</span><strong class="mono">${TV.data.formatCurrency(pv.fee)}</strong></div>
            <div class="row-between"><span class="text-secondary">${pv.side === 'BUY' ? 'Total Cost' : 'Est. Proceeds'}</span><strong class="mono">${TV.data.formatCurrency(pv.total)}</strong></div>
            ${pv.stopLoss ? `<div class="row-between"><span class="text-bear">Protective Stop Loss</span><strong class="mono">${TV.data.formatPrice(pv.stopLoss, pv.decimals)}</strong></div>` : ''}
            ${pv.takeProfit ? `<div class="row-between"><span class="text-bull">Take Profit Target</span><strong class="mono">${TV.data.formatPrice(pv.takeProfit, pv.decimals)}</strong></div>` : ''}
          </div>
          ${pv.warnings.map((w) => `<div class="banner banner-warn" style="padding:8px 10px;font-size:12px">${TV.icon('alert', 14)}<span>${esc(w)}</span></div>`).join('')}
          <label style="display:flex;align-items:flex-start;gap:9px;font-size:12.5px;cursor:pointer;padding:10px;border:1px solid var(--border-default);border-radius:var(--radius-sm);background:var(--bg-input)">
            <input type="checkbox" id="cfm-ack" style="margin-top:2px" />
            <span>I have reviewed the price, quantity, fees, and risks, and I <strong>manually confirm</strong> placing this <strong>DEMO / VIRTUAL</strong> order (no real money involved).</span>
          </label>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn" id="cfm-cancel">Cancel</button>
          <button type="button" class="btn ${pv.side === 'BUY' ? 'btn-bull' : 'btn-bear'}" id="cfm-submit" disabled>Confirm Demo Order</button>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);
    const ack = wrap.querySelector('#cfm-ack');
    const submit = wrap.querySelector('#cfm-submit');
    ack.onchange = () => { submit.disabled = !ack.checked; };
    wrap.querySelector('#cfm-close').onclick = () => wrap.remove();
    wrap.querySelector('#cfm-cancel').onclick = () => wrap.remove();
    submit.onclick = () => {
      try {
        const res = TV.trading.placeOrder({ ...params, mode: 'demo' }, ack.checked === true);
        wrap.remove();
        TV.store.toast(`DEMO / VIRTUAL ${pv.type === 'limit' ? 'Limit Order placed' : 'Order FILLED'}: ${pv.side} ${pv.qty} ${pv.symbol} (${res.id || res.orderId})`, 'bull');
        activeTab = pv.type === 'limit' ? 'open' : 'positions';
        render(container);
        if (res && res.status === 'FILLED') openReceiptModal(res);
      } catch (err) {
        TV.store.toast(err.message, 'bear');
      }
    };
  }

  function showBlockedModal(title, message) {
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.onclick = (e) => { if (e.target === wrap) wrap.remove(); };
    const esc = TV.store.escapeHtml;
    wrap.innerHTML = `
      <div class="modal" role="alertdialog" aria-modal="true" style="max-width:460px">
        <div class="modal-header">
          <h3 style="color:var(--bear)">${TV.icon('alert', 16)} ${esc(title)}</h3>
          <button class="btn-icon" id="blk-close" aria-label="Close">${TV.icon('x', 16)}</button>
        </div>
        <div class="modal-body stack">
          <div class="banner banner-bear"><code>HTTP 403</code> <strong>REAL_MONEY_DISABLED</strong></div>
          <p style="margin:0;font-size:13.5px;color:var(--text-secondary)">${esc(message)}</p>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-primary" id="blk-ok">Continue in Demo / Virtual Mode</button>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);
    wrap.querySelector('#blk-close').onclick = () => wrap.remove();
    wrap.querySelector('#blk-ok').onclick = () => wrap.remove();
  }

  function openAddDemoFundsModal(container) {
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.onclick = (e) => { if (e.target === wrap) wrap.remove(); };
    wrap.innerHTML = `
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="dmf-title" style="max-width:460px">
        <div class="modal-header">
          <h3 id="dmf-title">${TV.icon('plus', 16)} Add Custom Demo / Virtual Funds</h3>
          <button class="btn-icon" id="dmf-close" aria-label="Close">${TV.icon('x', 16)}</button>
        </div>
        <form id="dmf-form" class="modal-body stack">
          <div class="banner banner-info" style="font-size:12px">
            ${TV.icon('shield', 15)}
            <span><strong>DEMO / VIRTUAL ONLY — NOT REAL MONEY.</strong> Enter any positive amount to credit your local virtual balance immediately. Never touches live tables or payment gateways.</span>
          </div>
          <div class="field">
            <label for="dmf-amount">Custom Demo Amount (USD Virtual)</label>
            <input id="dmf-amount" class="input mono" type="number" step="any" min="0.01" placeholder="e.g., 50000" value="10000" required />
            <div class="row" style="gap:6px;margin-top:4px">
              ${[1000, 10000, 100000, 1000000].map((v) => `<button type="button" class="chip" style="flex:1;justify-content:center" data-dmf-preset="${v}">$${v.toLocaleString()}</button>`).join('')}
            </div>
          </div>
          <div class="field">
            <label for="dmf-note">Note (optional)</label>
            <input id="dmf-note" class="input" placeholder="e.g., Testing Gold & Silver position sizing" />
          </div>
          <div class="row" style="justify-content:flex-end;gap:8px;margin-top:4px">
            <button type="button" class="btn" id="dmf-cancel">Cancel</button>
            <button type="submit" class="btn btn-bull">Add Virtual Funds Immediately</button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(wrap);
    wrap.querySelector('#dmf-close').onclick = () => wrap.remove();
    wrap.querySelector('#dmf-cancel').onclick = () => wrap.remove();
    wrap.querySelectorAll('[data-dmf-preset]').forEach((b) => {
      b.onclick = () => { wrap.querySelector('#dmf-amount').value = b.dataset.dmfPreset; };
    });
    wrap.querySelector('#dmf-form').onsubmit = (e) => {
      e.preventDefault();
      try {
        const amt = Number(wrap.querySelector('#dmf-amount').value);
        const note = wrap.querySelector('#dmf-note').value;
        const res = TV.trading.addDemoFunds(amt, note);
        wrap.remove();
        TV.store.toast(`Added ${TV.data.formatCurrency(amt)} DEMO / VIRTUAL funds! New balance: ${TV.data.formatCurrency(res.cash)}`, 'bull');
        render(container);
        openReceiptModal(res.entry);
      } catch (err) {
        TV.store.toast(err.message, 'bear');
      }
    };
  }

  function openReceiptModal(entry) {
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.onclick = (e) => { if (e.target === wrap) wrap.remove(); };
    const esc = TV.store.escapeHtml;
    const isDep = entry.side === 'DEPOSIT';
    const asset = !isDep ? TV.data.getAsset(entry.symbol) : null;
    wrap.innerHTML = `
      <div class="modal" role="dialog" aria-modal="true" style="max-width:440px">
        <div class="modal-header">
          <h3>${TV.icon('check', 16)} Trade Receipt <span class="badge badge-warn" style="margin-left:6px">DEMO / VIRTUAL</span></h3>
          <button class="btn-icon" id="rcp-close" aria-label="Close">${TV.icon('x', 16)}</button>
        </div>
        <div class="modal-body stack" style="gap:10px">
          <div class="banner banner-warn" style="font-size:12px;justify-content:center">
            <strong>DEMO / VIRTUAL RECEIPT — NOT REAL MONEY</strong>
          </div>
          <div style="background:var(--bg-card);border:1px solid var(--border-subtle);border-radius:var(--radius-md);padding:12px;font-size:12.5px" class="stack">
            <div class="row-between"><span class="text-muted">Reference ID</span><strong class="mono">${esc(entry.id)}</strong></div>
            <div class="row-between"><span class="text-muted">Timestamp</span><span class="mono">${new Date(entry.timestamp).toLocaleString()}</span></div>
            <div class="row-between"><span class="text-muted">Action</span><strong>${esc(entry.side)} (${esc(entry.type)})</strong></div>
            <div class="row-between"><span class="text-muted">Asset</span><strong>${esc(entry.symbol)}</strong></div>
            <div class="row-between"><span class="text-muted">Quantity</span><strong class="mono">${entry.qty}</strong></div>
            ${!isDep ? `<div class="row-between"><span class="text-muted">Fill Price</span><strong class="mono">${TV.data.formatPrice(entry.fillPrice, asset ? asset.decimals : 2)}</strong></div>` : ''}
            <div class="row-between"><span class="text-muted">Fee (Demo)</span><strong class="mono">${TV.data.formatCurrency(entry.fee)}</strong></div>
            <div class="row-between" style="border-top:1px solid var(--border-subtle);padding-top:6px"><span><strong>${isDep ? 'Virtual Credit' : 'Total'}</strong></span><strong class="mono">${TV.data.formatCurrency(entry.total)}</strong></div>
            ${entry.side === 'SELL' ? `<div class="row-between"><span class="text-muted">Realized P&L (Demo)</span><strong class="mono ${entry.realizedPnL >= 0 ? 'text-bull' : 'text-bear'}">${TV.data.formatCurrency(entry.realizedPnL)}</strong></div>` : ''}
            <div class="row-between"><span class="text-muted">Mode</span><span class="badge badge-warn">DEMO / VIRTUAL</span></div>
          </div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn btn-primary" id="rcp-ok">Done</button>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);
    wrap.querySelector('#rcp-close').onclick = () => wrap.remove();
    wrap.querySelector('#rcp-ok').onclick = () => wrap.remove();
  }

  function renderTabContent(container) {
    const body = container.querySelector('#tr-tab-body');
    if (!body) return;
    const snap = TV.trading.getPortfolioSnapshot();
    const esc = TV.store.escapeHtml;

    if (activeTab === 'positions') {
      if (!snap.positions.length) {
        body.innerHTML = `<div class="empty-state">No open positions yet. Place a confirmed BUY order above to track live P&L here.</div>`;
        return;
      }
      body.innerHTML = `
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Symbol</th><th>Side</th><th class="text-right">Qty</th><th class="text-right">Avg Entry</th><th class="text-right">Live Price</th><th class="text-right">SL / TP</th><th class="text-right">Unrealized P&L</th><th class="text-right">Action</th></tr></thead>
            <tbody>
              ${snap.positions.map((p) => `
                <tr class="clickable ${p.symbol === TV.store.state.selectedSymbol ? 'selected' : ''}" data-focus-pos="${p.symbol}" title="Click to focus ${p.symbol} markers & SL/TP on chart">
                  <td><strong>${p.symbol}</strong> ${p.isLive ? '<span class="badge badge-bull" style="font-size:9px;padding:1px 5px">LIVE</span>' : ''}</td>
                  <td><span class="badge ${p.side === 'SHORT' ? 'badge-bear' : 'badge-bull'}" style="font-size:9.5px">${p.side || 'LONG'}</span></td>
                  <td class="text-right mono">${p.qty.toFixed(4)}</td>
                  <td class="text-right mono">${TV.data.formatPrice(p.avgEntry, p.decimals)}</td>
                  <td class="text-right mono"><strong>${TV.data.formatPrice(p.marketPrice, p.decimals)}</strong></td>
                  <td class="text-right mono text-secondary" style="font-size:11.5px">${p.stopLoss ? TV.data.formatPrice(p.stopLoss, p.decimals) : '—'} / ${p.takeProfit ? TV.data.formatPrice(p.takeProfit, p.decimals) : '—'}</td>
                  <td class="text-right mono ${p.pnl >= 0 ? 'text-bull' : 'text-bear'}"><strong>${TV.data.formatCurrency(p.pnl)}</strong><div style="font-size:10.5px">${p.pnl >= 0 ? '+' : ''}${p.pnlPct.toFixed(2)}%</div></td>
                  <td class="text-right"><button type="button" class="btn btn-sm btn-bear" data-close-pos="${p.symbol}">Close Trade</button></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
      body.querySelectorAll('[data-focus-pos]').forEach((row) => {
        row.onclick = (e) => {
          if (e.target.closest('[data-close-pos]')) return;
          TV.store.state.selectedSymbol = row.dataset.focusPos;
          render(container);
        };
      });
      body.querySelectorAll('[data-close-pos]').forEach((b) => {
        b.onclick = (e) => {
          e.stopPropagation();
          try {
            const res = TV.trading.closePositionInstant(b.dataset.closePos);
            const sign = res.realizedPnL >= 0 ? '+' : '';
            TV.store.toast(`Closed ${res.symbol} (${res.qty.toFixed(4)}) @ ${TV.data.formatPrice(res.fillPrice, res.symbol)} · P&L ${sign}${TV.data.formatCurrency(res.realizedPnL)}`, res.realizedPnL >= 0 ? 'bull' : 'warn');
            render(container);
          } catch (err) {
            TV.store.toast(err.message || 'Could not close position', 'bear');
          }
        };
      });
    } else if (activeTab === 'open') {
      if (!snap.openOrders.length) {
        body.innerHTML = `<div class="empty-state">No open limit orders. Confirmed Limit orders stay here until cancelled or filled at your target price.</div>`;
        return;
      }
      body.innerHTML = `
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Order ID</th><th>Symbol</th><th>Side</th><th class="text-right">Qty</th><th class="text-right">Limit Price</th><th class="text-right">Live Price</th><th>Status</th><th class="text-right">Action</th></tr></thead>
            <tbody>
              ${snap.openOrders.map((o) => {
                const a = TV.data.getAsset(o.symbol);
                return `
                  <tr>
                    <td class="mono" style="font-size:11.5px">${o.id}</td>
                    <td><strong>${o.symbol}</strong></td>
                    <td><span class="badge ${o.side === 'BUY' ? 'badge-bull' : 'badge-bear'}">${o.side}</span></td>
                    <td class="text-right mono">${o.qty}</td>
                    <td class="text-right mono">${TV.data.formatPrice(o.limitPrice, a.decimals)}</td>
                    <td class="text-right mono">${TV.data.formatPrice(a.price, a.decimals)}</td>
                    <td><span class="badge badge-info">OPEN</span></td>
                    <td class="text-right"><button class="btn btn-sm" data-cancel-ord="${o.id}">Cancel</button></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `;
      body.querySelectorAll('[data-cancel-ord]').forEach((b) => {
        b.onclick = () => {
          TV.trading.cancelOrder(b.dataset.cancelOrd);
          TV.store.toast('Order cancelled', 'info');
          render(container);
        };
      });
    } else if (activeTab === 'history') {
      if (!snap.history.length) {
        body.innerHTML = `<div class="empty-state">No executed or cancelled orders yet.</div>`;
        return;
      }
      body.innerHTML = `
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Time</th><th>Order ID</th><th>Symbol</th><th>Side / Mode</th><th class="text-right">Qty</th><th class="text-right">Price</th><th class="text-right">Fee</th><th class="text-right">Realized P&L</th><th>Status / Receipt</th></tr></thead>
            <tbody>
              ${snap.history.map((h, i) => {
                const isDep = h.side === 'DEPOSIT';
                const a = !isDep ? TV.data.getAsset(h.symbol) : null;
                return `
                  <tr>
                    <td class="mono text-muted" style="font-size:11.5px;white-space:nowrap">${new Date(h.timestamp).toLocaleString()}</td>
                    <td class="mono" style="font-size:11.5px">${esc(h.id)}</td>
                    <td><strong>${esc(h.symbol)}</strong></td>
                    <td><span class="badge ${h.side === 'BUY' || isDep ? 'badge-bull' : 'badge-bear'}">${esc(h.side)}</span> <span class="badge badge-warn" style="font-size:9px;padding:1px 5px">DEMO</span></td>
                    <td class="text-right mono">${isDep ? TV.data.formatCurrency(h.qty) : h.qty}</td>
                    <td class="text-right mono">${isDep ? '—' : TV.data.formatPrice(h.fillPrice, a ? a.decimals : 2)}</td>
                    <td class="text-right mono">${TV.data.formatCurrency(h.fee)}</td>
                    <td class="text-right mono ${h.realizedPnL > 0 ? 'text-bull' : h.realizedPnL < 0 ? 'text-bear' : ''}">${h.side === 'SELL' && h.status === 'FILLED' ? TV.data.formatCurrency(h.realizedPnL) : '—'}</td>
                    <td class="row" style="gap:6px;white-space:nowrap"><span class="badge ${h.status === 'FILLED' || h.status === 'CREDITED' ? 'badge-bull' : 'badge-neutral'}">${esc(h.status)}</span><button type="button" class="btn btn-sm" data-open-rcp="${i}" style="padding:2px 7px;font-size:10.5px">Receipt</button></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `;
      body.querySelectorAll('[data-open-rcp]').forEach((b) => {
        b.onclick = () => openReceiptModal(snap.history[Number(b.dataset.openRcp)]);
      });
    } else if (activeTab === 'exchanges') {
      body.innerHTML = `
        <div class="panel-body stack">
          <div class="banner banner-info" style="font-size:12.5px">
            ${TV.icon('shield', 16)}
            <span><strong>Exchange Security Architecture:</strong> For your protection, this browser app <strong>does NOT ask for or store real API Secret Keys</strong>. Live real-money exchange execution must run through a secure backend server with encrypted secret storage (KMS/AES-256), IP whitelisting, withdrawal permissions <strong>disabled</strong>, and 2FA. Below you can track read-only connection profiles safely.</span>
          </div>
          <div class="grid-3">
            ${TV.trading.SUPPORTED_EXCHANGES.map((ex) => `
              <div style="background:var(--bg-card);border:1px solid var(--border-subtle);border-radius:var(--radius-md);padding:13px">
                <div class="row-between"><strong>${ex.name}</strong><span class="badge badge-bull" style="font-size:10px">Read-Only</span></div>
                <div class="text-secondary" style="font-size:12px;margin-top:5px">${ex.status}</div>
                <div class="text-muted" style="font-size:11px;margin-top:3px">Live Orders: ${ex.liveOrderMode}</div>
              </div>
            `).join('')}
          </div>
          <form id="ex-add-form" class="row" style="align-items:flex-end;background:var(--bg-card);padding:12px;border-radius:var(--radius-md);border:1px solid var(--border-subtle)">
            <div class="field" style="min-width:150px"><label>Exchange</label>
              <select id="ex-sel" class="select">${TV.trading.SUPPORTED_EXCHANGES.map((e) => `<option value="${e.id}">${e.name}</option>`).join('')}</select>
            </div>
            <div class="field" style="flex:1;min-width:150px"><label>Account Label</label><input id="ex-label" class="input" placeholder="e.g., Main Spot Read-Only" /></div>
            <div class="field" style="flex:1;min-width:170px"><label>Public API Key ID (optional, NO secret!)</label><input id="ex-key" class="input mono" placeholder="Masked locally (never sent)" /></div>
            <button type="submit" class="btn btn-primary">${TV.icon('plus', 13)} Save Read-Only Profile</button>
          </form>
          ${snap.connections.length ? `
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>Exchange</th><th>Label</th><th>Key Hint</th><th>Scope</th><th>Added</th><th class="text-right">Action</th></tr></thead>
                <tbody>
                  ${snap.connections.map((c) => `
                    <tr>
                      <td><strong>${esc(c.exchangeName)}</strong></td>
                      <td>${esc(c.label)}</td>
                      <td class="mono">${esc(c.keyHint)}</td>
                      <td><span class="badge badge-cyan">${esc(c.permissions)}</span></td>
                      <td class="mono text-muted" style="font-size:11.5px">${new Date(c.connectedAt).toLocaleDateString()}</td>
                      <td class="text-right"><button class="btn-icon" data-ex-rem="${c.id}" aria-label="Disconnect">${TV.icon('trash', 13)}</button></td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          ` : '<div class="text-muted" style="font-size:12.5px">No exchange profiles linked yet. Paper trading remains active using live Binance market prices.</div>'}
        </div>
      `;
      body.querySelector('#ex-add-form').onsubmit = (e) => {
        e.preventDefault();
        try {
          TV.trading.addExchangeMetadata({
            exchangeId: body.querySelector('#ex-sel').value,
            label: body.querySelector('#ex-label').value,
            publicKeyHint: body.querySelector('#ex-key').value
          });
          TV.store.toast('Saved read-only exchange profile (no secret stored).', 'bull');
          render(container);
        } catch (err) { TV.store.toast(err.message, 'bear'); }
      };
      body.querySelectorAll('[data-ex-rem]').forEach((b) => {
        b.onclick = () => {
          TV.trading.removeExchangeMetadata(b.dataset.exRem);
          TV.store.toast('Exchange profile removed', 'info');
          render(container);
        };
      });
    } else {
      body.innerHTML = `
        <div class="panel-body stack" style="gap:6px;max-height:280px;overflow-y:auto">
          ${snap.auditLog.map((l) => `
            <div class="row-between" style="font-size:12px;padding:6px 10px;background:var(--bg-card);border-radius:var(--radius-sm);border:1px solid var(--border-subtle)">
              <span>${esc(l.event)}</span>
              <span class="mono text-muted" style="font-size:11px;white-space:nowrap">${new Date(l.ts).toLocaleString()}</span>
            </div>
          `).join('')}
        </div>
      `;
    }
  }

  function onTick(container) {
    if (!container || !TV.store.state.user) return;
    const filledEvents = TV.trading.checkConfirmedOrders();
    filledEvents.forEach((ev) => TV.store.toast(ev, 'bull'));

    const asset = TV.data.getAsset(TV.store.state.selectedSymbol);
    const snap = TV.trading.getPortfolioSnapshot();
    const px = container.querySelector('#tr-live-px');
    const chg = container.querySelector('#tr-live-chg');
    const badge = container.querySelector('#tr-src-badge');
    if (px) px.textContent = TV.data.formatPrice(asset.price, asset.decimals);
    const qbPx = container.querySelector('#tr-qb-px');
    if (qbPx) qbPx.textContent = TV.data.formatPrice(asset.price, asset.decimals);
    const qbEst = container.querySelector('#tr-qb-est');
    const qbUsdVal = Number(container.querySelector('#tr-qb-usd')?.value) || 0;
    if (qbEst && asset.price > 0 && qbUsdVal > 0) {
      const estQ = qbUsdVal / asset.price;
      qbEst.textContent = `≈ ${estQ >= 1 ? estQ.toFixed(2) : estQ.toFixed(5)} ${asset.unit}`;
    }
    if (chg) {
      chg.textContent = `${asset.changePct >= 0 ? '+' : ''}${asset.changePct.toFixed(2)}%`;
      chg.className = 'mono ' + (asset.changePct >= 0 ? 'text-bull' : 'text-bear');
    }
    if (badge && asset.isLive) {
      badge.textContent = '● LIVE · ' + (asset.dataSource || 'API');
      badge.className = 'badge badge-bull';
    }
    const eq = container.querySelector('#tr-equity');
    if (eq) {
      eq.textContent = TV.data.formatCurrency(snap.equity);
      container.querySelector('#tr-return').textContent = `${snap.totalReturn >= 0 ? '+' : ''}${TV.data.formatCurrency(snap.totalReturn)} (${snap.totalReturnPct.toFixed(2)}%)`;
      container.querySelector('#tr-cash').textContent = TV.data.formatCurrency(snap.cash);
      const uEl = container.querySelector('#tr-upnl');
      uEl.textContent = TV.data.formatCurrency(snap.unrealizedPnL);
      uEl.className = 'stat-value ' + (snap.unrealizedPnL >= 0 ? 'text-bull' : 'text-bear');
      const rEl = container.querySelector('#tr-rpnl');
      rEl.textContent = TV.data.formatCurrency(snap.realizedPnL);
      rEl.className = 'stat-value ' + (snap.realizedPnL >= 0 ? 'text-bull' : 'text-bear');
    }
    if (chartInst) chartInst.draw();
    if (activeTab === 'positions' || activeTab === 'open') renderTabContent(container);
    updateTicketSummary(container);
  }

  function onCandlesLoaded(container, payload) {
    if (!container || !payload) return;
    if (payload.symbol === TV.store.state.selectedSymbol && payload.timeframe === TV.store.state.timeframe && chartInst) {
      chartInst.draw();
    }
  }

  function destroy() {
    if (chartInst) { chartInst.destroy(); chartInst = null; }
  }

  TV.views = TV.views || {};
  TV.views.trading = { render, onTick, onCandlesLoaded, destroy };
})(window.TV = window.TV || {});
