/* NexoPulse – View 6: Trading Journal & Performance Analytics */
(function (TV) {
  let filterCat = 'all';
  let searchQ = '';

  function render(container) {
    const curr = (TV.store.state.user && TV.store.state.user.currency) || '$';
    const all = TV.store.state.journal.slice().sort((a, b) => (a.date > b.date ? 1 : -1));
    const stats = computeStats(all);

    const visible = TV.store.state.journal
      .filter((t) => (filterCat === 'all' || t.category === filterCat))
      .filter((t) => !searchQ || (t.symbol + ' ' + (t.strategy || '') + ' ' + (t.notes || '')).toLowerCase().includes(searchQ.toLowerCase()))
      .sort((a, b) => (a.date < b.date ? 1 : -1));

    const esc = TV.store.escapeHtml;

    container.innerHTML = `
      <div class="stack">
        <!-- Toolbar -->
        <div class="row-between">
          <div>
            <h2 style="margin:0;font-size:17px">Performance Overview & Trade Log</h2>
            <p class="text-muted" style="margin:2px 0 0;font-size:12.5px">Track execution quality, emotions, screenshots, win rate, and cumulative equity curve.</p>
          </div>
          <div class="row">
            <button class="btn btn-sm" id="j-export-csv">${TV.icon('download', 13)} Export CSV</button>
            <button class="btn btn-sm" id="j-reset-demo">${TV.icon('refresh', 13)} Reset Demo</button>
            <button class="btn btn-primary" id="j-add-btn">${TV.icon('plus', 14)} Log Trade</button>
          </div>
        </div>

        <!-- KPIs -->
        <div class="grid-4">
          <div class="stat-card">
            <div class="stat-label">Net P&L</div>
            <div class="stat-value ${stats.net >= 0 ? 'text-bull' : 'text-bear'}">${TV.data.formatCurrency(stats.net, curr)}</div>
            <div class="stat-meta">${stats.total} closed trade${stats.total === 1 ? '' : 's'}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Win Rate</div>
            <div class="stat-value">${stats.winRate.toFixed(1)}%</div>
            <div class="stat-meta">${stats.wins} W · ${stats.losses} L · PF ${stats.profitFactor === Infinity ? '∞' : stats.profitFactor.toFixed(2)}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Total Profit</div>
            <div class="stat-value text-bull">${TV.data.formatCurrency(stats.totalProfit, curr)}</div>
            <div class="stat-meta">Avg win: ${TV.data.formatCurrency(stats.avgWin, curr)}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Total Loss</div>
            <div class="stat-value text-bear">${TV.data.formatCurrency(-stats.totalLoss, curr)}</div>
            <div class="stat-meta">Max DD: ${TV.data.formatCurrency(-stats.maxDD, curr)}</div>
          </div>
        </div>

        <!-- Charts Row -->
        <div class="grid-2">
          <section class="panel">
            <div class="panel-header"><h3 class="panel-title">Cumulative Equity Curve (Realized P&L)</h3></div>
            <div class="panel-body">${renderEquitySvg(stats.curve, curr)}</div>
          </section>
          <section class="panel">
            <div class="panel-header"><h3 class="panel-title">Per-Trade P&L Distribution</h3></div>
            <div class="panel-body">${renderBarsSvg(all, curr)}</div>
          </section>
        </div>

        <!-- Trade History Table -->
        <section class="panel">
          <div class="panel-header">
            <div class="row">
              <h3 class="panel-title">${TV.icon('journal', 15)} Trading History</h3>
              <div class="seg-group">
                ${[['all', 'All'], ['stocks', 'Stocks'], ['forex', 'Forex'], ['crypto', 'Crypto'], ['commodities', 'Commodities']].map(([k, l]) =>
                  `<button class="seg-btn ${filterCat === k ? 'active' : ''}" data-jcat="${k}">${l}</button>`
                ).join('')}
              </div>
            </div>
            <input id="j-search" class="input" placeholder="Search symbol, strategy, notes..." value="${esc(searchQ)}" style="width:230px;padding:6px 10px" />
          </div>
          <div class="table-wrap">
            ${visible.length ? `
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Date</th><th>Symbol</th><th>Side</th><th class="text-right">Entry</th><th class="text-right">Exit</th>
                    <th class="text-right">Size</th><th class="text-right">Net P&L</th><th>Strategy / Mood</th><th class="text-center">Chart</th><th class="text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  ${visible.map((t) => {
                    const p = TV.store.calcTradePnL(t);
                    const a = TV.data.getAsset(t.symbol);
                    return `
                      <tr>
                        <td class="mono" style="font-size:12px">${esc(t.date)}</td>
                        <td><strong>${esc(t.symbol)}</strong><div class="text-muted" style="font-size:11px;text-transform:capitalize">${esc(t.category)}</div></td>
                        <td><span class="badge ${t.direction === 'Long' ? 'badge-bull' : 'badge-bear'}">${t.direction}</span></td>
                        <td class="text-right mono">${TV.data.formatPrice(t.entry, a.decimals)}</td>
                        <td class="text-right mono">${TV.data.formatPrice(t.exit, a.decimals)}</td>
                        <td class="text-right mono">${t.size}</td>
                        <td class="text-right mono">
                          <strong class="${p.net >= 0 ? 'text-bull' : 'text-bear'}">${TV.data.formatCurrency(p.net, curr)}</strong>
                          <div class="text-muted" style="font-size:10.5px">${p.rMultiple !== null ? (p.rMultiple >= 0 ? '+' : '') + p.rMultiple.toFixed(2) + 'R' : (p.pct >= 0 ? '+' : '') + p.pct.toFixed(2) + '%'}</div>
                        </td>
                        <td style="font-size:12px"><div>${esc(t.strategy || '—')}</div><span class="text-muted">${esc(t.emotion || '')} ${t.rating ? '· ' + '★'.repeat(t.rating) : ''}</span></td>
                        <td class="text-center">${t.screenshot ? `<button class="btn-icon" data-view-img="${t.id}" title="View screenshot">${TV.icon('eye', 14)}</button>` : '<span class="text-muted">—</span>'}</td>
                        <td class="text-right" style="white-space:nowrap">
                          <button class="btn-icon" data-j-edit="${t.id}" aria-label="Edit trade">${TV.icon('edit', 13)}</button>
                          <button class="btn-icon" data-j-del="${t.id}" aria-label="Delete trade">${TV.icon('trash', 13)}</button>
                        </td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            ` : `<div class="empty-state">No trades match your filter. Click <strong>Log Trade</strong> to record a new trade.</div>`}
          </div>
        </section>
      </div>
    `;

    container.querySelector('#j-add-btn').onclick = () => openTradeModal(container, null);
    container.querySelector('#j-reset-demo').onclick = () => {
      TV.store.resetDemoJournal();
      TV.store.toast('Demo trades restored', 'info');
      render(container);
    };
    container.querySelector('#j-export-csv').onclick = exportCsv;
    container.querySelectorAll('[data-jcat]').forEach((b) => {
      b.onclick = () => { filterCat = b.dataset.jcat; render(container); };
    });
    const si = container.querySelector('#j-search');
    si.oninput = () => { searchQ = si.value; render(container); container.querySelector('#j-search').focus(); };
    container.querySelectorAll('[data-j-edit]').forEach((b) => {
      b.onclick = () => openTradeModal(container, TV.store.state.journal.find((t) => t.id === b.dataset.jEdit));
    });
    container.querySelectorAll('[data-j-del]').forEach((b) => {
      b.onclick = () => {
        TV.store.deleteTrade(b.dataset.jDel);
        TV.store.toast('Trade deleted from journal', 'info');
        render(container);
      };
    });
    container.querySelectorAll('[data-view-img]').forEach((b) => {
      b.onclick = () => {
        const t = TV.store.state.journal.find((x) => x.id === b.dataset.viewImg);
        if (t && t.screenshot) openLightbox(t);
      };
    });
  }

  function computeStats(trades) {
    let totalProfit = 0, totalLoss = 0, wins = 0, losses = 0;
    let cum = 0, peak = 0, maxDD = 0;
    const curve = [{ label: 'Start', val: 0 }];
    trades.forEach((t) => {
      const p = TV.store.calcTradePnL(t).net;
      if (p >= 0) { totalProfit += p; wins++; }
      else { totalLoss += Math.abs(p); losses++; }
      cum += p;
      peak = Math.max(peak, cum);
      maxDD = Math.max(maxDD, peak - cum);
      curve.push({ label: t.symbol + ' ' + t.date.slice(5), val: cum });
    });
    const total = trades.length;
    return {
      total, wins, losses, totalProfit, totalLoss,
      net: totalProfit - totalLoss,
      winRate: total ? (wins / total) * 100 : 0,
      avgWin: wins ? totalProfit / wins : 0,
      avgLoss: losses ? totalLoss / losses : 0,
      profitFactor: totalLoss > 0 ? totalProfit / totalLoss : (totalProfit > 0 ? Infinity : 0),
      maxDD, curve
    };
  }

  function renderEquitySvg(curve, curr) {
    if (curve.length < 2) return '<div class="empty-state">Add trades to see your equity curve.</div>';
    const w = 520, h = 190, pl = 56, pr = 16, pt = 14, pb = 24;
    const vals = curve.map((c) => c.val);
    let min = Math.min(0, ...vals), max = Math.max(10, ...vals);
    const pad = (max - min) * 0.12 || 10;
    min -= pad; max += pad;
    const xF = (i) => pl + (i / (curve.length - 1)) * (w - pl - pr);
    const yF = (v) => pt + (1 - (v - min) / (max - min)) * (h - pt - pb);
    const pts = curve.map((c, i) => `${xF(i).toFixed(1)},${yF(c.val).toFixed(1)}`).join(' ');
    const area = `${xF(0).toFixed(1)},${yF(0).toFixed(1)} ${pts} ${xF(curve.length - 1).toFixed(1)},${yF(0).toFixed(1)}`;
    const isUp = vals[vals.length - 1] >= 0;
    const col = isUp ? '#10b981' : '#ef4444';
    return `
      <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block" role="img" aria-label="Equity curve chart">
        <line x1="${pl}" y1="${yF(0)}" x2="${w - pr}" y2="${yF(0)}" stroke="rgba(148,163,184,0.3)" stroke-dasharray="3,3"/>
        <text x="${pl - 6}" y="${yF(max) + 10}" text-anchor="end" font-size="10" fill="#94a3b8">${TV.data.formatCurrency(max, curr)}</text>
        <text x="${pl - 6}" y="${yF(0) + 3}" text-anchor="end" font-size="10" fill="#94a3b8">${curr}0</text>
        <text x="${pl - 6}" y="${yF(min)}" text-anchor="end" font-size="10" fill="#94a3b8">${TV.data.formatCurrency(min, curr)}</text>
        <polygon points="${area}" fill="${isUp ? 'rgba(16,185,129,0.14)' : 'rgba(239,68,68,0.14)'}"/>
        <polyline points="${pts}" fill="none" stroke="${col}" stroke-width="2.2" stroke-linejoin="round"/>
        ${curve.map((c, i) => `<circle cx="${xF(i)}" cy="${yF(c.val)}" r="3.2" fill="${col}"><title>${c.label}: ${TV.data.formatCurrency(c.val, curr)}</title></circle>`).join('')}
        <text x="${xF(0)}" y="${h - 6}" font-size="10" fill="#94a3b8">Start</text>
        <text x="${xF(curve.length - 1)}" y="${h - 6}" text-anchor="end" font-size="10" fill="#94a3b8">Latest</text>
      </svg>
    `;
  }

  function renderBarsSvg(trades, curr) {
    if (!trades.length) return '<div class="empty-state">No trade P&L bars yet.</div>';
    const w = 520, h = 190, pl = 52, pr = 14, pt = 14, pb = 26;
    const pnls = trades.map((t) => TV.store.calcTradePnL(t).net);
    const maxAbs = Math.max(10, ...pnls.map(Math.abs)) * 1.15;
    const zeroY = pt + (h - pt - pb) / 2;
    const halfH = (h - pt - pb) / 2;
    const slotW = (w - pl - pr) / trades.length;
    const barW = Math.min(40, Math.max(8, slotW * 0.65));
    return `
      <svg viewBox="0 0 ${w} ${h}" style="width:100%;height:auto;display:block" role="img" aria-label="Trade P&L bar chart">
        <line x1="${pl}" y1="${zeroY}" x2="${w - pr}" y2="${zeroY}" stroke="rgba(148,163,184,0.35)"/>
        <text x="${pl - 6}" y="${pt + 8}" text-anchor="end" font-size="10" fill="#94a3b8">+${TV.data.formatCompact(maxAbs)}</text>
        <text x="${pl - 6}" y="${zeroY + 3}" text-anchor="end" font-size="10" fill="#94a3b8">0</text>
        <text x="${pl - 6}" y="${h - pb}" text-anchor="end" font-size="10" fill="#94a3b8">-${TV.data.formatCompact(maxAbs)}</text>
        ${trades.map((t, i) => {
          const val = pnls[i];
          const bh = Math.max(2, (Math.abs(val) / maxAbs) * halfH);
          const x = pl + i * slotW + (slotW - barW) / 2;
          const y = val >= 0 ? zeroY - bh : zeroY;
          return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${bh.toFixed(1)}" rx="3" fill="${val >= 0 ? '#10b981' : '#ef4444'}"><title>${t.symbol} (${t.date}): ${TV.data.formatCurrency(val, curr)}</title></rect>
            <text x="${(x + barW / 2).toFixed(1)}" y="${h - 8}" text-anchor="middle" font-size="9.5" fill="#94a3b8">${t.symbol.split('/')[0]}</text>`;
        }).join('')}
      </svg>
    `;
  }

  function openTradeModal(container, trade) {
    const isEdit = Boolean(trade);
    const t = trade || {
      symbol: TV.store.state.selectedSymbol,
      category: TV.data.getAsset(TV.store.state.selectedSymbol).category,
      direction: 'Long',
      entry: TV.data.getAsset(TV.store.state.selectedSymbol).price,
      exit: TV.data.getAsset(TV.store.state.selectedSymbol).price,
      size: 1,
      fees: 0,
      stopLoss: '',
      date: new Date().toISOString().slice(0, 10),
      strategy: 'Breakout & Retest',
      emotion: 'Calm',
      rating: 4,
      notes: '',
      lesson: '',
      screenshot: null
    };
    let uploadedImg = t.screenshot || null;
    const esc = TV.store.escapeHtml;
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.onclick = (e) => { if (e.target === wrap) wrap.remove(); };
    wrap.innerHTML = `
      <div class="modal modal-lg" role="dialog" aria-modal="true">
        <div class="modal-header">
          <h3>${isEdit ? 'Edit Trade Entry' : 'Log New Trade'}</h3>
          <button class="btn-icon" id="tm-close" aria-label="Close">${TV.icon('x', 16)}</button>
        </div>
        <form id="tm-form">
          <div class="modal-body stack">
            <div class="grid-3">
              <div class="field"><label>Symbol</label><input id="t-sym" class="input" value="${esc(t.symbol)}" required /></div>
              <div class="field"><label>Asset Class</label>
                <select id="t-cat" class="select">
                  ${['stocks', 'forex', 'crypto', 'commodities'].map((c) => `<option value="${c}" ${t.category === c ? 'selected' : ''}>${c}</option>`).join('')}
                </select>
              </div>
              <div class="field"><label>Direction</label>
                <select id="t-dir" class="select">
                  <option value="Long" ${t.direction === 'Long' ? 'selected' : ''}>Long</option>
                  <option value="Short" ${t.direction === 'Short' ? 'selected' : ''}>Short</option>
                </select>
              </div>
            </div>
            <div class="grid-4">
              <div class="field"><label>Entry Price</label><input id="t-entry" class="input mono" type="number" step="any" value="${t.entry}" required /></div>
              <div class="field"><label>Exit Price</label><input id="t-exit" class="input mono" type="number" step="any" value="${t.exit}" required /></div>
              <div class="field"><label>Position Size</label><input id="t-size" class="input mono" type="number" step="any" value="${t.size}" required /></div>
              <div class="field"><label>Stop Loss (opt)</label><input id="t-sl" class="input mono" type="number" step="any" value="${t.stopLoss || ''}" /></div>
            </div>
            <div class="grid-4">
              <div class="field"><label>Date</label><input id="t-date" class="input" type="date" value="${esc(t.date)}" required /></div>
              <div class="field"><label>Fees</label><input id="t-fees" class="input mono" type="number" step="any" value="${t.fees || 0}" /></div>
              <div class="field"><label>Strategy</label><input id="t-strat" class="input" value="${esc(t.strategy || '')}" placeholder="e.g., EMA Pullback" /></div>
              <div class="field"><label>Emotion / Rating</label>
                <div class="row" style="flex-wrap:nowrap;gap:6px">
                  <select id="t-emo" class="select">
                    ${['Calm', 'Focused', 'Confident', 'Anxious', 'FOMO', 'Impatient'].map((e) => `<option ${t.emotion === e ? 'selected' : ''}>${e}</option>`).join('')}
                  </select>
                  <select id="t-rate" class="select" style="width:62px">
                    ${[5, 4, 3, 2, 1].map((r) => `<option value="${r}" ${Number(t.rating) === r ? 'selected' : ''}>${r}★</option>`).join('')}
                  </select>
                </div>
              </div>
            </div>
            <div class="field"><label>Decision Notes & Setup Context</label><textarea id="t-notes" class="textarea" placeholder="Why did you take this trade?">${esc(t.notes || '')}</textarea></div>
            <div class="field"><label>Lessons Learned</label><textarea id="t-lesson" class="textarea" style="min-height:54px" placeholder="What would you repeat or improve?">${esc(t.lesson || '')}</textarea></div>
            <div class="field">
              <label>Chart Screenshot (saved locally)</label>
              <div class="row">
                <input id="t-file" type="file" accept="image/*" class="input" style="flex:1" />
                ${uploadedImg ? `<button type="button" class="btn btn-sm" id="t-rem-img">Remove</button>` : ''}
              </div>
              <div id="t-img-prev">${uploadedImg ? `<img src="${uploadedImg}" class="msg-img-thumb" alt="Chart screenshot preview" />` : ''}</div>
            </div>
          </div>
          <div class="modal-footer">
            <button type="button" class="btn" id="tm-cancel">Cancel</button>
            <button type="submit" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Save Trade'}</button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(wrap);
    wrap.querySelector('#tm-close').onclick = () => wrap.remove();
    wrap.querySelector('#tm-cancel').onclick = () => wrap.remove();
    const remBtn = wrap.querySelector('#t-rem-img');
    if (remBtn) remBtn.onclick = () => { uploadedImg = null; wrap.querySelector('#t-img-prev').innerHTML = ''; remBtn.remove(); };

    wrap.querySelector('#t-file').onchange = (e) => {
      const f = e.target.files[0];
      if (!f || !f.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = () => {
        uploadedImg = reader.result;
        wrap.querySelector('#t-img-prev').innerHTML = `<img src="${uploadedImg}" class="msg-img-thumb" alt="Preview" />`;
      };
      reader.readAsDataURL(f);
    };

    wrap.querySelector('#tm-form').onsubmit = (e) => {
      e.preventDefault();
      TV.store.saveTrade({
        id: isEdit ? t.id : undefined,
        symbol: wrap.querySelector('#t-sym').value.trim().toUpperCase(),
        category: wrap.querySelector('#t-cat').value,
        direction: wrap.querySelector('#t-dir').value,
        entry: Number(wrap.querySelector('#t-entry').value),
        exit: Number(wrap.querySelector('#t-exit').value),
        size: Number(wrap.querySelector('#t-size').value),
        stopLoss: wrap.querySelector('#t-sl').value ? Number(wrap.querySelector('#t-sl').value) : null,
        fees: Number(wrap.querySelector('#t-fees').value) || 0,
        date: wrap.querySelector('#t-date').value,
        strategy: wrap.querySelector('#t-strat').value.trim(),
        emotion: wrap.querySelector('#t-emo').value,
        rating: Number(wrap.querySelector('#t-rate').value),
        notes: wrap.querySelector('#t-notes').value.trim(),
        lesson: wrap.querySelector('#t-lesson').value.trim(),
        screenshot: uploadedImg
      });
      TV.store.toast(isEdit ? 'Trade updated' : 'Trade logged in journal', 'bull');
      wrap.remove();
      render(container);
    };
  }

  function openLightbox(t) {
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.onclick = (e) => { if (e.target === wrap) wrap.remove(); };
    wrap.innerHTML = `
      <div class="modal modal-lg">
        <div class="modal-header">
          <h3>${TV.store.escapeHtml(t.symbol)} — ${TV.store.escapeHtml(t.date)}</h3>
          <button class="btn-icon" aria-label="Close">${TV.icon('x', 16)}</button>
        </div>
        <div class="modal-body" style="text-align:center">
          <img src="${t.screenshot}" style="max-width:100%;max-height:68vh;border-radius:8px;border:1px solid var(--border-default)" alt="Trade chart screenshot" />
          ${t.notes ? `<p class="text-secondary" style="margin-top:12px;text-align:left">${TV.store.escapeHtml(t.notes)}</p>` : ''}
        </div>
      </div>
    `;
    wrap.querySelector('.btn-icon').onclick = () => wrap.remove();
    document.body.appendChild(wrap);
  }

  function exportCsv() {
    const rows = [['Date', 'Symbol', 'Category', 'Direction', 'Entry', 'Exit', 'Size', 'Fees', 'NetPnL', 'Strategy', 'Emotion', 'Rating', 'Notes']];
    TV.store.state.journal.forEach((t) => {
      const p = TV.store.calcTradePnL(t);
      rows.push([t.date, t.symbol, t.category, t.direction, t.entry, t.exit, t.size, t.fees || 0, p.net.toFixed(2), t.strategy || '', t.emotion || '', t.rating || '', (t.notes || '').replace(/"/g, '""')]);
    });
    const csv = rows.map((r) => r.map((v) => `"${v}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'nexopulse-journal.csv';
    a.click();
    TV.store.toast('Journal exported as CSV', 'bull');
  }

  TV.views = TV.views || {};
  TV.views.journal = { render };
})(window.TV = window.TV || {});
