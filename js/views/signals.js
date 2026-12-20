/* NexoPulse – View 4: Trading Signals & Custom Price Alerts */
(function (TV) {
  let filterAction = 'ALL';
  let filterCat = 'all';
  let signalTf = '4H';

  function render(container) {
    const signals = TV.data.market.assets.map((a) => TV.ta.buildSignal(a, signalTf));
    const filtered = signals.filter((s) =>
      (filterAction === 'ALL' || s.action === filterAction) &&
      (filterCat === 'all' || s.category === filterCat)
    );
    const buyCnt = signals.filter((s) => s.action === 'BUY').length;
    const sellCnt = signals.filter((s) => s.action === 'SELL').length;
    const holdCnt = signals.filter((s) => s.action === 'HOLD').length;

    container.innerHTML = `
      <div class="stack">
        <div class="banner banner-info">
          ${TV.icon('shield', 16)}
          <span><strong>Strict 1:3 Minimum Risk-Reward Filter Active:</strong> Actionable <strong>BUY / SELL</strong> signals are only generated when the logical target offers at least <strong>1 : 3.0</strong> profit-to-loss potential. Sub-1:3 setups are automatically suppressed to protect capital.</span>
        </div>

        <!-- KPIs -->
        <div class="grid-4">
          <div class="stat-card"><div class="stat-label">Qualified BUY (≥1:3)</div><div class="stat-value text-bull">${buyCnt}</div><div class="stat-meta">Passes strict 1:3 R:R gate</div></div>
          <div class="stat-card"><div class="stat-label">Qualified SELL (≥1:3)</div><div class="stat-value text-bear">${sellCnt}</div><div class="stat-meta">Passes strict 1:3 R:R gate</div></div>
          <div class="stat-card"><div class="stat-label">Suppressed / Hold</div><div class="stat-value text-warn">${holdCnt}</div><div class="stat-meta">${signals.filter((s) => s.suppressed).length} blocked for R:R &lt; 1:3</div></div>
          <div class="stat-card"><div class="stat-label">Price Alerts</div><div class="stat-value">${TV.store.state.alerts.filter((a) => !a.triggered).length}</div><div class="stat-meta">${TV.store.state.alerts.filter((a) => a.triggered).length} triggered</div></div>
        </div>

        <!-- Custom Price Alert Creator & Active List -->
        <section class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">${TV.icon('bell', 16)} Custom Price Alerts</h2>
              <div class="panel-subtitle">Alerts are monitored live against the ticking feed and fire toast notifications.</div>
            </div>
          </div>
          <div class="panel-body stack">
            <form id="alert-form" class="row" style="align-items:flex-end">
              <div class="field" style="min-width:140px;flex:1">
                <label for="al-sym">Symbol</label>
                <select id="al-sym" class="select">
                  ${TV.data.market.assets.map((a) => `<option value="${a.symbol}" ${a.symbol === TV.store.state.selectedSymbol ? 'selected' : ''}>${a.symbol} (${TV.data.formatPrice(a.price, a.decimals)})</option>`).join('')}
                </select>
              </div>
              <div class="field" style="min-width:130px">
                <label for="al-cond">Condition</label>
                <select id="al-cond" class="select">
                  <option value="above">Crosses Above ≥</option>
                  <option value="below">Crosses Below ≤</option>
                </select>
              </div>
              <div class="field" style="min-width:130px;flex:1">
                <label for="al-price">Target Price</label>
                <input id="al-price" class="input mono" type="number" step="any" required />
              </div>
              <div class="field" style="min-width:170px;flex:1.4">
                <label for="al-note">Note (optional)</label>
                <input id="al-note" class="input" placeholder="e.g., Breakout confirmation" />
              </div>
              <button type="submit" class="btn btn-primary">${TV.icon('plus', 14)} Create Alert</button>
            </form>
            <div id="alerts-list"></div>
          </div>
        </section>

        <!-- Signal Filters -->
        <div class="row-between">
          <div class="row">
            <div class="seg-group">
              ${['ALL', 'BUY', 'SELL', 'HOLD'].map((a) => `<button class="seg-btn ${filterAction === a ? 'active' : ''}" data-sig-act="${a}">${a}</button>`).join('')}
            </div>
            <div class="seg-group">
              ${[['all', 'All'], ['stocks', 'Stocks'], ['forex', 'Forex'], ['crypto', 'Crypto'], ['commodities', 'Commodities']].map(([k, l]) =>
                `<button class="seg-btn ${filterCat === k ? 'active' : ''}" data-sig-cat="${k}">${l}</button>`
              ).join('')}
            </div>
          </div>
          <div class="row">
            <span class="text-muted" style="font-size:12px">Scan Timeframe:</span>
            <div class="seg-group">
              ${['1H', '4H', '1D'].map((tf) => `<button class="seg-btn ${signalTf === tf ? 'active' : ''}" data-sig-tf="${tf}">${tf}</button>`).join('')}
            </div>
          </div>
        </div>

        <!-- Signal Cards Grid -->
        <div class="grid-3">
          ${filtered.map((s) => renderSignalCard(s)).join('') || '<div class="empty-state panel" style="grid-column:1/-1">No signals match your current filters.</div>'}
        </div>
      </div>
    `;

    // Pre-fill alert target slightly above current price
    const alSym = container.querySelector('#al-sym');
    const alPrice = container.querySelector('#al-price');
    const syncAlertPrice = () => {
      const a = TV.data.getAsset(alSym.value);
      alPrice.value = (a.price * 1.01).toFixed(a.decimals);
    };
    syncAlertPrice();
    alSym.onchange = syncAlertPrice;

    container.querySelector('#alert-form').onsubmit = (e) => {
      e.preventDefault();
      const target = Number(alPrice.value);
      if (!target || target <= 0) return;
      TV.store.addAlert({
        symbol: alSym.value,
        condition: container.querySelector('#al-cond').value,
        target,
        note: container.querySelector('#al-note').value.trim()
      });
      container.querySelector('#al-note').value = '';
      TV.store.toast(`Price alert created for ${alSym.value}`, 'bull');
      renderAlerts(container);
    };

    renderAlerts(container);

    container.querySelectorAll('[data-sig-act]').forEach((b) => {
      b.onclick = () => { filterAction = b.dataset.sigAct; render(container); };
    });
    container.querySelectorAll('[data-sig-cat]').forEach((b) => {
      b.onclick = () => { filterCat = b.dataset.sigCat; render(container); };
    });
    container.querySelectorAll('[data-sig-tf]').forEach((b) => {
      b.onclick = () => { signalTf = b.dataset.sigTf; render(container); };
    });
    container.querySelectorAll('[data-send-calc]').forEach((b) => {
      b.onclick = () => {
        const payload = JSON.parse(b.dataset.sendCalc);
        TV.store.state.calcPrefill = payload;
        TV.app.navigate('calculator');
      };
    });
    container.querySelectorAll('[data-view-chart]').forEach((b) => {
      b.onclick = () => {
        TV.store.state.selectedSymbol = b.dataset.viewChart;
        TV.store.state.timeframe = signalTf;
        TV.app.navigate('technical');
      };
    });
  }

  function renderSignalCard(s) {
    const a = TV.data.getAsset(s.symbol);
    const cls = s.action.toLowerCase();
    const badgeCls = s.action === 'BUY' ? 'badge-bull' : s.action === 'SELL' ? 'badge-bear' : 'badge-warn';
    const isRange = s.action === 'HOLD';
    const prefill = JSON.stringify({
      symbol: s.symbol,
      direction: s.action === 'SELL' ? 'Short' : 'Long',
      entry: s.entry,
      stopLoss: s.stopLoss,
      takeProfit: s.tp1
    }).replace(/"/g, '&quot;');

    return `
      <article class="signal-card ${cls}">
        <div class="row-between">
          <div>
            <div class="row" style="gap:6px">
              <strong style="font-size:15px">${s.symbol}</strong>
              <span class="badge badge-neutral" style="text-transform:uppercase">${s.category}</span>
            </div>
            <div class="text-muted" style="font-size:11.5px">${s.name} · ${s.timeframe}</div>
          </div>
          <div style="text-align:right">
            <span class="badge ${badgeCls}" style="font-size:11.5px;padding:3px 10px">${s.suppressed ? 'SUPPRESSED' : s.action}</span>
            <div class="text-muted mono" style="font-size:10.5px;margin-top:3px">${s.suppressed ? `R:R 1:${(s.logicalRR || 0).toFixed(2)} < 1:3` : `Agree: ${s.confidence}%`}</div>
          </div>
        </div>

        <div class="signal-levels">
          <div class="level-box">
            <small>${isRange ? 'Spot' : 'Entry'}</small>
            <strong>${TV.data.formatPrice(s.entry, a.decimals)}</strong>
          </div>
          <div class="level-box">
            <small>${isRange ? 'Support' : 'Stop Loss'}</small>
            <strong class="${isRange ? 'text-bull' : 'text-bear'}">${TV.data.formatPrice(s.stopLoss, a.decimals)}</strong>
          </div>
          <div class="level-box">
            <small>${isRange ? 'Resistance' : 'Take Profit'}</small>
            <strong class="${isRange ? 'text-bear' : 'text-bull'}">${TV.data.formatPrice(s.tp1, a.decimals)}</strong>
          </div>
        </div>

        <div class="row-between" style="font-size:12px">
          <span class="text-secondary">Risk : Reward ${s.tp2 ? `(TP2 ${TV.data.formatPrice(s.tp2, a.decimals)})` : ''}</span>
          <strong class="mono ${s.rr ? 'text-cyan' : 'text-muted'}">${s.rr ? '1 : ' + s.rr.toFixed(2) : 'Wait for break'}</strong>
        </div>

        <p style="margin:0;font-size:12px;color:var(--text-secondary)">${s.explanation}</p>
        <div style="font-size:11px;color:var(--text-muted);background:var(--bg-card);padding:7px 9px;border-radius:var(--radius-sm);border:1px solid var(--border-subtle)">
          <strong>Limitation:</strong> ${s.limitation}
        </div>

        <div class="row" style="margin-top:auto">
          <button class="btn btn-sm" style="flex:1" data-view-chart="${s.symbol}">${TV.icon('candles', 12)} Chart</button>
          <button class="btn btn-sm btn-primary" style="flex:1.2" data-send-calc="${prefill}">${TV.icon('calc', 12)} Size Trade</button>
        </div>
      </article>
    `;
  }

  function renderAlerts(container) {
    const el = container.querySelector('#alerts-list');
    if (!el) return;
    const esc = TV.store.escapeHtml;
    const alerts = TV.store.state.alerts;
    if (!alerts.length) {
      el.innerHTML = `<div class="text-muted" style="font-size:12.5px;padding:6px 0">No price alerts configured yet.</div>`;
      return;
    }
    el.innerHTML = `
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Symbol</th><th>Condition</th><th class="text-right">Target</th><th class="text-right">Current</th><th>Note</th><th>Status</th><th class="text-right">Action</th></tr></thead>
          <tbody>
            ${alerts.map((al) => {
              const a = TV.data.getAsset(al.symbol);
              return `
                <tr>
                  <td><strong>${al.symbol}</strong></td>
                  <td style="text-transform:capitalize">${al.condition === 'above' ? 'Above ≥' : 'Below ≤'}</td>
                  <td class="text-right mono">${TV.data.formatPrice(al.target, a.decimals)}</td>
                  <td class="text-right mono">${TV.data.formatPrice(a.price, a.decimals)}</td>
                  <td class="text-secondary" style="font-size:12px">${esc(al.note || '—')}</td>
                  <td><span class="badge ${al.triggered ? 'badge-warn' : 'badge-bull'}">${al.triggered ? 'Triggered' : 'Watching'}</span></td>
                  <td class="text-right" style="white-space:nowrap">
                    ${al.triggered ? `<button class="btn btn-sm" data-al-reset="${al.id}">Reset</button>` : ''}
                    <button class="btn-icon" data-al-del="${al.id}" aria-label="Delete alert">${TV.icon('trash', 13)}</button>
                  </td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      </div>
    `;
    el.querySelectorAll('[data-al-del]').forEach((b) => {
      b.onclick = () => { TV.store.removeAlert(b.dataset.alDel); renderAlerts(container); };
    });
    el.querySelectorAll('[data-al-reset]').forEach((b) => {
      b.onclick = () => { TV.store.resetAlert(b.dataset.alReset); renderAlerts(container); };
    });
  }

  function onTick(container) {
    renderAlerts(container);
  }

  TV.views = TV.views || {};
  TV.views.signals = { render, onTick };
})(window.TV = window.TV || {});
