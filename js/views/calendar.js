/* NexoPulse – View 8: Economic Calendar & Market News */
(function (TV) {
  let newsCat = 'all';
  let newsSent = 'all';
  let newsSavedOnly = false;
  let ecImpact = 'all';
  let ecCat = 'all';
  let useUtc = false;
  let corrLookback = 60;

  const CORR_ASSETS = [
    { symbol: 'BTC/USDT', label: 'BTC' },
    { symbol: 'ETH/USDT', label: 'ETH' },
    { symbol: 'XAU/USD', label: 'GOLD' },
    { symbol: 'XAG/USD', label: 'SILVER' },
    { symbol: 'WTI', label: 'OIL' },
    { symbol: 'EUR/USD', label: 'EUR/USD' },
    { symbol: 'USD/JPY', label: 'USD/JPY' },
    { symbol: 'SPY', label: 'S&P 500' }
  ];

  function dailyReturns(symbol, lookback) {
    const candles = TV.data.getCandles(symbol, '1D') || [];
    const slice = candles.slice(-(lookback + 1));
    const rets = [];
    for (let i = 1; i < slice.length; i++) {
      const prev = slice[i - 1].close || 1;
      rets.push((slice[i].close - prev) / prev);
    }
    return rets;
  }

  function pearson(a, b) {
    const n = Math.min(a.length, b.length);
    if (n < 5) return 0;
    const xs = a.slice(-n);
    const ys = b.slice(-n);
    const mx = xs.reduce((s, v) => s + v, 0) / n;
    const my = ys.reduce((s, v) => s + v, 0) / n;
    let num = 0, dx = 0, dy = 0;
    for (let i = 0; i < n; i++) {
      const a0 = xs[i] - mx;
      const b0 = ys[i] - my;
      num += a0 * b0;
      dx += a0 * a0;
      dy += b0 * b0;
    }
    const denom = Math.sqrt(dx * dy);
    return denom > 0 ? Math.max(-1, Math.min(1, num / denom)) : 0;
  }

  function corrStyle(r, isDiag) {
    if (isDiag) return '';
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    const mag = Math.abs(r);
    if (mag < 0.08) {
      return `background:var(--bg-card);color:var(--text-secondary);`;
    }
    if (r > 0) {
      const alpha = (0.16 + mag * 0.62).toFixed(2);
      const fg = mag > 0.55 ? '#ffffff' : (isLight ? '#065f46' : '#a7f3d0');
      return `background:rgba(16,185,129,${alpha});color:${fg};`;
    }
    const alpha = (0.16 + mag * 0.62).toFixed(2);
    const fg = mag > 0.55 ? '#ffffff' : (isLight ? '#991b1b' : '#fecaca');
    return `background:rgba(239,68,68,${alpha});color:${fg};`;
  }

  function describeCorr(r) {
    const a = Math.abs(r);
    const strength = a >= 0.7 ? 'strong' : a >= 0.4 ? 'moderate' : a >= 0.15 ? 'weak' : 'minimal';
    const dir = r > 0.08 ? 'positive' : r < -0.08 ? 'inverse' : 'flat';
    return `${strength} ${dir} correlation`;
  }

  function render(container) {
    const retMap = {};
    CORR_ASSETS.forEach((a) => { retMap[a.symbol] = dailyReturns(a.symbol, corrLookback); });
    const esc = TV.store.escapeHtml;
    const events = TV.data.ECONOMIC_EVENTS.filter((ev) =>
      (ecImpact === 'all' || ev.impact === ecImpact) &&
      (ecCat === 'all' || ev.category === ecCat)
    ).sort((a, b) => (a.datetime > b.datetime ? 1 : -1));

    const newsSource = (TV.news && TV.news.state.items && TV.news.state.items.length)
      ? TV.news.state.items
      : TV.data.NEWS_ITEMS;
    const news = newsSource.filter((n) =>
      (TV.news && TV.news.matchesCategory ? TV.news.matchesCategory(n, newsCat) : (newsCat === 'all' || n.category === newsCat)) &&
      (newsSent === 'all' || n.sentiment === newsSent) &&
      (!newsSavedOnly || TV.store.state.bookmarks.includes(n.id))
    );

    const fmtEvTime = (iso) => {
      const d = new Date(iso);
      if (useUtc) {
        return d.toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
      }
      return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    };

    container.innerHTML = `
      <div class="stack">
        <!-- Macro-Economic Correlation Heatmap (Responsive Grid) -->
        <section class="panel" aria-label="Macro-Economic Correlation Heatmap">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">${TV.icon('chart', 16)} Macro-Economic Correlation Heatmap</h2>
              <div class="panel-subtitle">Rolling ${corrLookback}-day Pearson correlation across Crypto, Metals, Energy, FX &amp; Equities (live crypto/gold proxy + simulated macro closes).</div>
            </div>
            <div class="row" style="gap:10px;flex-wrap:wrap">
              <div class="corr-legend" aria-hidden="true">
                <span>−1.0 Inverse</span>
                <span class="corr-legend-bar"></span>
                <span>+1.0 Positive</span>
              </div>
              <div class="seg-group" role="group" aria-label="Correlation lookback">
                ${[30, 60, 90].map((d) => `<button type="button" class="seg-btn ${corrLookback === d ? 'active' : ''}" data-corr-lb="${d}">${d}D</button>`).join('')}
              </div>
            </div>
          </div>
          <div class="corr-scroll">
            <div class="corr-grid" role="table" aria-label="Asset correlation matrix">
              <div class="corr-corner" role="columnheader">Asset</div>
              ${CORR_ASSETS.map((a) => `<div class="corr-col-head" role="columnheader" title="${esc(a.symbol)}">${esc(a.label)}</div>`).join('')}
              ${CORR_ASSETS.map((row) => `
                <div class="corr-row-head" role="rowheader" title="${esc(row.symbol)}">${esc(row.label)}</div>
                ${CORR_ASSETS.map((col) => {
                  const isDiag = row.symbol === col.symbol;
                  const val = isDiag ? 1 : pearson(retMap[row.symbol], retMap[col.symbol]);
                  const txt = isDiag ? '1.00' : (val >= 0 ? '+' : '') + val.toFixed(2);
                  const tip = isDiag ? `${row.label} self-correlation (1.00)` : `${row.label} vs ${col.label}: ${txt} — ${describeCorr(val)}`;
                  return `<div class="corr-cell ${isDiag ? 'diag' : ''}" role="cell" style="${corrStyle(val, isDiag)}" title="${esc(tip)}">${txt}</div>`;
                }).join('')}
              `).join('')}
            </div>
          </div>
        </section>

        <!-- Economic Calendar -->
        <section class="panel">
          <div class="panel-header">
            <div>
              <h2 class="panel-title">${TV.icon('calendar', 16)} Economic Calendar</h2>
              <div class="panel-subtitle">High-impact macro announcements and market-moving schedules (curated demo schedule).</div>
            </div>
            <div class="row">
              <div class="seg-group">
                ${[['all', 'All Impact'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']].map(([k, l]) =>
                  `<button class="seg-btn ${ecImpact === k ? 'active' : ''}" data-ec-imp="${k}">${l}</button>`
                ).join('')}
              </div>
              <div class="seg-group">
                ${[['all', 'All'], ['stocks', 'Stocks'], ['forex', 'Forex'], ['crypto', 'Crypto'], ['commodities', 'Commodities']].map(([k, l]) =>
                  `<button class="seg-btn ${ecCat === k ? 'active' : ''}" data-ec-cat="${k}">${l}</button>`
                ).join('')}
              </div>
              <button class="btn btn-sm" id="ec-tz-btn">${useUtc ? 'UTC' : 'Local Time'}</button>
            </div>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Date & Time</th>
                  <th>Region</th>
                  <th>Event & Market Context</th>
                  <th>Impact</th>
                  <th class="text-right">Forecast</th>
                  <th class="text-right">Previous</th>
                  <th class="text-right">Actual</th>
                </tr>
              </thead>
              <tbody>
                ${events.map((ev) => {
                  const impCls = ev.impact === 'high' ? 'badge-bear' : ev.impact === 'medium' ? 'badge-warn' : 'badge-neutral';
                  return `
                    <tr>
                      <td class="mono" style="font-size:12px;white-space:nowrap">${fmtEvTime(ev.datetime)}</td>
                      <td style="white-space:nowrap">${ev.flag} <strong>${ev.region}</strong></td>
                      <td>
                        <strong style="font-size:13px">${esc(ev.title)}</strong>
                        <div class="text-muted" style="font-size:11.5px">${esc(ev.note)}</div>
                      </td>
                      <td><span class="badge ${impCls}" style="text-transform:uppercase">${ev.impact}</span></td>
                      <td class="text-right mono">${esc(ev.forecast)}</td>
                      <td class="text-right mono text-secondary">${esc(ev.previous)}</td>
                      <td class="text-right mono"><strong>${esc(ev.actual)}</strong></td>
                    </tr>
                  `;
                }).join('') || '<tr><td colspan="7" class="empty-state">No economic events match these filters.</td></tr>'}
              </tbody>
            </table>
          </div>
        </section>

        <!-- Financial News Feed -->
        <section class="panel">
          <div class="panel-header">
            <div class="row">
              <h2 class="panel-title">${TV.icon('globe', 16)} Market News Headlines</h2>
              <div class="seg-group">
                ${[['all', 'All'], ['stocks', 'Stocks'], ['forex', 'Forex'], ['crypto', 'Crypto'], ['commodities', 'Commodities']].map(([k, l]) =>
                  `<button class="seg-btn ${newsCat === k ? 'active' : ''}" data-ncat="${k}">${l}</button>`
                ).join('')}
              </div>
            </div>
            <div class="row">
              <div class="seg-group">
                ${[['all', 'All Sentiment'], ['bullish', 'Bullish'], ['bearish', 'Bearish'], ['neutral', 'Neutral']].map(([k, l]) =>
                  `<button class="seg-btn ${newsSent === k ? 'active' : ''}" data-nsent="${k}">${l}</button>`
                ).join('')}
              </div>
              <button class="chip ${newsSavedOnly ? 'active' : ''}" id="news-saved-btn">${TV.icon('bookmark', 12)} Saved (${TV.store.state.bookmarks.length})</button>
            </div>
          </div>
          <div>
            ${news.map((n) => {
              const saved = TV.store.state.bookmarks.includes(n.id);
              const sCls = n.sentiment === 'bullish' ? 'badge-bull' : n.sentiment === 'bearish' ? 'badge-bear' : 'badge-neutral';
              return `
                <article class="news-item">
                  <div class="row-between">
                    <div class="row" style="gap:7px">
                      <span class="badge badge-info" style="text-transform:uppercase">${n.category}</span>
                      <span class="badge ${sCls}" style="text-transform:capitalize">${n.sentiment}</span>
                      <span class="text-muted" style="font-size:11.5px">${esc(n.source)} · ${esc(n.time || (n.timestamp && TV.news ? TV.news.relativeTime(n.timestamp) : 'Live'))}</span>
                    </div>
                    <button class="btn-icon" data-nbook="${n.id}" title="${saved ? 'Remove bookmark' : 'Save headline'}" style="color:${saved ? 'var(--accent)' : 'var(--text-muted)'}">${TV.icon('bookmark', 14)}</button>
                  </div>
                  <h3 style="margin:0;font-size:14.5px;line-height:1.35">${esc(n.title)}</h3>
                  <p class="text-secondary" style="margin:0;font-size:12.5px">${esc(n.summary)}</p>
                  <div class="row" style="gap:6px;margin-top:2px">
                    ${n.tickers.map((tk) => `<button class="chip" style="padding:2px 8px;font-size:11px" data-ntick="${tk}">${tk}</button>`).join('')}
                  </div>
                </article>
              `;
            }).join('') || '<div class="empty-state">No headlines match your current filters.</div>'}
          </div>
        </section>
      </div>
    `;

    container.querySelectorAll('[data-corr-lb]').forEach((b) => { b.onclick = () => { corrLookback = Number(b.dataset.corrLb); render(container); }; });
    container.querySelectorAll('[data-ec-imp]').forEach((b) => { b.onclick = () => { ecImpact = b.dataset.ecImp; render(container); }; });
    container.querySelectorAll('[data-ec-cat]').forEach((b) => { b.onclick = () => { ecCat = b.dataset.ecCat; render(container); }; });
    container.querySelector('#ec-tz-btn').onclick = () => { useUtc = !useUtc; render(container); };

    container.querySelectorAll('[data-ncat]').forEach((b) => { b.onclick = () => { newsCat = b.dataset.ncat; render(container); }; });
    container.querySelectorAll('[data-nsent]').forEach((b) => { b.onclick = () => { newsSent = b.dataset.nsent; render(container); }; });
    container.querySelector('#news-saved-btn').onclick = () => { newsSavedOnly = !newsSavedOnly; render(container); };
    container.querySelectorAll('[data-nbook]').forEach((b) => {
      b.onclick = () => {
        TV.store.toggleBookmark(b.dataset.nbook);
        render(container);
      };
    });
    container.querySelectorAll('[data-ntick]').forEach((b) => {
      b.onclick = () => {
        TV.store.state.selectedSymbol = b.dataset.ntick;
        TV.app.navigate('technical');
      };
    });
  }

  TV.views = TV.views || {};
  TV.views.calendar = { render };
})(window.TV = window.TV || {});
