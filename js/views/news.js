/* NexoPulse – View 14: Comprehensive Real-Time Global Trading News & Direct Market Impact */
(function (TV) {
  let catFilter = 'all';
  let impactFilter = 'all';
  let sentFilter = 'all';
  let sortMode = 'latest'; // 'latest' | 'impact'
  let savedOnly = false;
  let searchQ = '';
  let autoTimer = null;

  async function render(container) {
    if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
    // Show fast initial content immediately (cached or curated), then fetch live global wires
    if (!TV.news.state.items.length) {
      TV.news.state.items = TV.news.getCuratedFallback();
      draw(container, true);
      await TV.news.refresh(true);
      if (TV.store.state.route === 'news') draw(container, false);
    } else {
      draw(container, false);
      // Background refresh if older than 60s
      if (!TV.news.state.lastFetch || Date.now() - TV.news.state.lastFetch > 60000) {
        TV.news.refresh(false).then(() => {
          if (TV.store.state.route === 'news') draw(container, false);
        });
      }
    }

    // Periodic auto-refresh every 90 seconds while viewing News
    autoTimer = setInterval(async () => {
      if (TV.store.state.route !== 'news' || !TV.store.state.liveRunning) return;
      await TV.news.refresh(true);
      if (TV.store.state.route === 'news') draw(container, false);
    }, 90000);
  }

  function getFilteredItems() {
    const q = searchQ.trim().toLowerCase();
    return TV.news.state.items
      .filter((it) => TV.news.matchesCategory ? TV.news.matchesCategory(it, catFilter) : (catFilter === 'all' || it.category === catFilter))
      .filter((it) => impactFilter === 'all' || it.impact === impactFilter)
      .filter((it) => sentFilter === 'all' || it.sentiment === sentFilter)
      .filter((it) => !savedOnly || TV.store.state.bookmarks.includes(it.id))
      .filter((it) => !q || (it.title + ' ' + it.summary + ' ' + it.source + ' ' + it.tickers.join(' ')).toLowerCase().includes(q))
      .sort((a, b) => sortMode === 'impact' ? (b.impactScore - a.impactScore || b.timestamp - a.timestamp) : b.timestamp - a.timestamp);
  }

  function draw(container, isFetching) {
    const pulse = TV.news.getMarketPulse();
    const list = getFilteredItems();
    const breaking = TV.news.state.items.filter((i) => i.impact === 'high').slice(0, 3);
    const liveSources = TV.news.state.sourcesLive;
    const isLive = liveSources.length > 0;
    const lastStr = TV.news.state.lastFetch ? new Date(TV.news.state.lastFetch).toLocaleTimeString() : 'Syncing…';
    const esc = TV.store.escapeHtml;

    container.innerHTML = `
      <div class="stack">
        <!-- Feed Status & Global Market Pulse KPIs -->
        <div class="grid-4">
          <div class="stat-card">
            <div class="stat-label">Wire Status <span class="badge ${isLive ? 'badge-bull' : 'badge-warn'}">${isFetching ? 'SYNCING…' : isLive ? '● LIVE' : 'CURATED'}</span></div>
            <div class="stat-value">${pulse.total} <span style="font-size:13px;font-weight:500;color:var(--text-muted)">stories</span></div>
            <div class="stat-meta" style="font-size:11.5px">${isLive ? esc(liveSources.join(' · ')) : 'Updated ' + lastStr}</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">High-Impact Alerts <span class="badge badge-bear">MOVERS</span></div>
            <div class="stat-value text-bear">${pulse.high}</div>
            <div class="stat-meta">Macro, ETF, rate & volatility catalysts</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Bullish vs Bearish</div>
            <div class="stat-value ${pulse.bullPct >= pulse.bearPct ? 'text-bull' : 'text-bear'}">${pulse.bullPct}% / ${pulse.bearPct}%</div>
            <div class="rr-visual" style="height:10px;margin-top:2px">
              <div style="width:${pulse.bullPct}%;background:var(--bull)"></div>
              <div style="width:${pulse.neutPct}%;background:var(--warn)"></div>
              <div style="width:${pulse.bearPct}%;background:var(--bear)"></div>
            </div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Saved Headlines</div>
            <div class="stat-value">${TV.store.state.bookmarks.length}</div>
            <div class="stat-meta">Last synced: <span class="mono">${lastStr}</span></div>
          </div>
        </div>

        ${TV.news.state.error ? `<div class="banner banner-warn" style="font-size:12px">${TV.icon('alert', 15)}<span>${esc(TV.news.state.error)}</span></div>` : ''}

        <!-- Breaking / High-Impact Spotlight -->
        ${breaking.length ? `
          <section class="panel" style="border-top:3px solid var(--bear)">
            <div class="panel-header">
              <h2 class="panel-title">${TV.icon('signal', 16)} High-Impact Market Movers</h2>
              <button class="btn btn-sm" id="nw-refresh-top">${TV.icon('refresh', 13)} ${isFetching ? 'Refreshing…' : 'Refresh Live News'}</button>
            </div>
            <div class="panel-body">
              <div class="grid-3">
                ${breaking.map((b) => `
                  <article style="background:var(--bg-card);border:1px solid var(--border-subtle);border-radius:var(--radius-md);padding:12px;display:flex;flex-direction:column;gap:7px">
                    <div class="row-between">
                      <span class="badge badge-bear">HIGH IMPACT · ${b.impactScore}</span>
                      <span class="text-muted mono" style="font-size:11px">${TV.news.relativeTime(b.timestamp)}</span>
                    </div>
                    <strong style="font-size:13.5px;line-height:1.35">${esc(b.title)}</strong>
                    <div class="text-secondary" style="font-size:11.5px;flex:1">${esc(b.impactNote)}</div>
                    <div class="row" style="gap:5px">
                      ${b.tickers.slice(0, 3).map((sym) => renderTickerBadge(sym)).join('')}
                    </div>
                  </article>
                `).join('')}
              </div>
            </div>
          </section>
        ` : ''}

        <!-- Main Grid: Filterable News Feed + Impact Sidebar -->
        <div class="grid-dash" style="align-items:start">
          <section class="panel">
            <div class="panel-header" style="gap:10px">
              <div class="row" style="gap:8px;flex:1;min-width:220px">
                <input id="nw-search" class="input" type="search" placeholder="Search headlines, Fed, BTC, Gold, NVDA..." value="${esc(searchQ)}" style="max-width:280px;padding:6px 11px;font-size:12.5px" aria-label="Search trading news" />
                <div class="seg-group">
                  ${[['all', 'All'], ['crypto', 'Crypto'], ['stocks', 'Stocks'], ['forex', 'Forex'], ['commodities', 'Commodities'], ['macro', 'Macro']].map(([k, l]) => {
                    const cnt = TV.news.state.items.filter((it) => TV.news.matchesCategory(it, k)).length;
                    return `<button class="seg-btn ${catFilter === k ? 'active' : ''}" data-nw-cat="${k}">${l}${cnt ? ` <span style="opacity:0.72;font-size:10.5px">(${cnt})</span>` : ''}</button>`;
                  }).join('')}
                </div>
              </div>
              <div class="row" style="gap:7px">
                <div class="seg-group">
                  ${[['all', 'All Impact'], ['high', 'High'], ['medium', 'Med'], ['low', 'Low']].map(([k, l]) =>
                    `<button class="seg-btn ${impactFilter === k ? 'active' : ''}" data-nw-imp="${k}">${l}</button>`
                  ).join('')}
                </div>
                <select id="nw-sent" class="select" style="width:auto;padding:5px 9px;font-size:12px" aria-label="Filter sentiment">
                  <option value="all" ${sentFilter === 'all' ? 'selected' : ''}>All Sentiment</option>
                  <option value="bullish" ${sentFilter === 'bullish' ? 'selected' : ''}>Bullish</option>
                  <option value="bearish" ${sentFilter === 'bearish' ? 'selected' : ''}>Bearish</option>
                  <option value="neutral" ${sentFilter === 'neutral' ? 'selected' : ''}>Neutral</option>
                </select>
                <select id="nw-sort" class="select" style="width:auto;padding:5px 9px;font-size:12px" aria-label="Sort news">
                  <option value="latest" ${sortMode === 'latest' ? 'selected' : ''}>Latest First</option>
                  <option value="impact" ${sortMode === 'impact' ? 'selected' : ''}>Highest Impact</option>
                </select>
                <button class="chip ${savedOnly ? 'active' : ''}" id="nw-saved-btn">${TV.icon('bookmark', 12)} Saved</button>
              </div>
            </div>

            <div id="nw-list">
              ${list.length ? list.map((it) => renderNewsCard(it)).join('') : `<div class="empty-state">No headlines match your filters. Try resetting filters or clicking <strong>Refresh Live News</strong>.</div>`}
            </div>
          </section>

          <!-- Right Sidebar: Most Impacted Assets + Upcoming Macro Preview -->
          <aside class="stack">
            <section class="panel">
              <div class="panel-header">
                <h3 class="panel-title">${TV.icon('trendUp', 15)} Most Impacted Assets</h3>
              </div>
              <div class="panel-body stack" style="gap:8px">
                ${pulse.topMovers.map((m) => {
                  const a = TV.data.getAsset(m.symbol);
                  const up = a.changePct >= 0;
                  const bias = m.bull > m.bear ? 'badge-bull' : m.bear > m.bull ? 'badge-bear' : 'badge-neutral';
                  const biasTxt = m.bull > m.bear ? 'Bullish' : m.bear > m.bull ? 'Bearish' : 'Mixed';
                  return `
                    <div class="row-between" style="padding:8px 10px;background:var(--bg-card);border:1px solid var(--border-subtle);border-radius:var(--radius-sm);cursor:pointer" data-nw-goto="${a.symbol}">
                      <div>
                        <strong style="font-size:13px">${a.symbol}</strong>
                        <div class="text-muted" style="font-size:11px">${m.count} stories · ${m.high} high-impact</div>
                      </div>
                      <div class="text-right">
                        <span class="badge ${bias}" style="font-size:9.5px">${biasTxt}</span>
                        <div class="mono ${up ? 'text-bull' : 'text-bear'}" style="font-size:11px;margin-top:2px">${TV.data.formatPrice(a.price, a.decimals)} (${up ? '+' : ''}${a.changePct.toFixed(2)}%)</div>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            </section>

            <section class="panel">
              <div class="panel-header">
                <h3 class="panel-title">${TV.icon('calendar', 15)} Next High-Impact Events</h3>
                <button class="btn btn-sm btn-ghost" id="nw-open-cal">View All</button>
              </div>
              <div class="panel-body stack" style="gap:8px">
                ${TV.data.ECONOMIC_EVENTS.filter((e) => e.impact === 'high').slice(0, 4).map((ev) => `
                  <div style="font-size:12px;padding:7px 9px;background:var(--bg-card);border-radius:var(--radius-sm);border-left:3px solid var(--bear)">
                    <div class="row-between"><strong>${ev.flag} ${esc(ev.region)}</strong><span class="mono text-muted" style="font-size:10.5px">${new Date(ev.datetime).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span></div>
                    <div style="font-weight:600;margin-top:2px">${esc(ev.title)}</div>
                    <div class="text-muted mono" style="font-size:10.5px">Forecast: ${esc(ev.forecast)} · Prev: ${esc(ev.previous)}</div>
                  </div>
                `).join('')}
              </div>
            </section>
          </aside>
        </div>
      </div>
    `;

    // Wire events
    const refTop = container.querySelector('#nw-refresh-top');
    if (refTop) refTop.onclick = async () => {
      TV.store.toast('Refreshing live global trading news…', 'info');
      await TV.news.refresh(true);
      if (TV.store.state.route === 'news') draw(container, false);
    };

    const si = container.querySelector('#nw-search');
    si.oninput = () => {
      searchQ = si.value;
      const listEl = container.querySelector('#nw-list');
      const filtered = getFilteredItems();
      listEl.innerHTML = filtered.length ? filtered.map((it) => renderNewsCard(it)).join('') : `<div class="empty-state">No headlines match "${esc(searchQ)}".</div>`;
      bindCardEvents(container);
    };

    container.querySelectorAll('[data-nw-cat]').forEach((b) => { b.onclick = () => { catFilter = b.dataset.nwCat; draw(container, false); }; });
    container.querySelectorAll('[data-nw-imp]').forEach((b) => { b.onclick = () => { impactFilter = b.dataset.nwImp; draw(container, false); }; });
    container.querySelector('#nw-sent').onchange = (e) => { sentFilter = e.target.value; draw(container, false); };
    container.querySelector('#nw-sort').onchange = (e) => { sortMode = e.target.value; draw(container, false); };
    container.querySelector('#nw-saved-btn').onclick = () => { savedOnly = !savedOnly; draw(container, false); };
    const calBtn = container.querySelector('#nw-open-cal');
    if (calBtn) calBtn.onclick = () => TV.app.navigate('calendar');

    container.querySelectorAll('[data-nw-goto]').forEach((el) => {
      el.onclick = () => {
        TV.store.state.selectedSymbol = el.dataset.nwGoto;
        TV.app.navigate('charts');
      };
    });

    bindCardEvents(container);
  }

  function renderTickerBadge(sym) {
    const a = TV.data.getAsset(sym);
    const up = a.changePct >= 0;
    return `<button type="button" class="chip" style="padding:2px 8px;font-size:11px" data-nw-tick="${a.symbol}">
      <strong>${a.symbol}</strong>
      <span class="mono ${up ? 'text-bull' : 'text-bear'}">${up ? '+' : ''}${a.changePct.toFixed(2)}%</span>
    </button>`;
  }

  function renderNewsCard(it) {
    const esc = TV.store.escapeHtml;
    const saved = TV.store.state.bookmarks.includes(it.id);
    const impCls = it.impact === 'high' ? 'badge-bear' : it.impact === 'medium' ? 'badge-warn' : 'badge-neutral';
    const sentCls = it.sentiment === 'bullish' ? 'badge-bull' : it.sentiment === 'bearish' ? 'badge-bear' : 'badge-neutral';
    const meterCol = it.impact === 'high' ? 'var(--bear)' : it.impact === 'medium' ? 'var(--warn)' : 'var(--accent)';
    const primarySym = it.tickers[0] || 'BTC/USDT';

    return `
      <article class="news-item" style="gap:9px">
        <div class="row-between" style="gap:8px">
          <div class="row" style="gap:6px;flex-wrap:wrap">
            ${it.live ? `<span class="badge badge-bull" style="font-size:9.5px">● LIVE</span>` : `<span class="badge badge-neutral" style="font-size:9.5px">CURATED</span>`}
            <span class="badge badge-info" style="text-transform:uppercase">${esc(it.category)}</span>
            <span class="badge ${impCls}" style="text-transform:uppercase">${it.impact} Impact (${it.impactScore})</span>
            <span class="badge ${sentCls}" style="text-transform:capitalize">${it.sentiment}</span>
            <span class="text-muted" style="font-size:11.5px">${esc(it.source)} · ${TV.news.relativeTime(it.timestamp)}</span>
          </div>
          <button type="button" class="btn-icon" data-nw-book="${it.id}" title="${saved ? 'Remove bookmark' : 'Save story'}" style="color:${saved ? 'var(--accent)' : 'var(--text-muted)'}">${TV.icon('bookmark', 14)}</button>
        </div>

        <div style="display:flex;gap:14px;align-items:flex-start">
          ${it.image ? `<img src="${esc(it.image)}" alt="" loading="lazy" onerror="this.style.display='none'" style="width:94px;height:66px;object-fit:cover;border-radius:8px;border:1px solid var(--border-subtle);flex-shrink:0" />` : ''}
          <div style="flex:1;min-width:0">
            <h3 style="margin:0 0 4px;font-size:14.5px;line-height:1.35">
              ${it.url ? `<a href="${esc(it.url)}" target="_blank" rel="noopener noreferrer" style="color:var(--text-primary)">${esc(it.title)}</a>` : esc(it.title)}
            </h3>
            <p class="text-secondary" style="margin:0;font-size:12.5px;line-height:1.45">${esc(it.summary)}</p>
          </div>
        </div>

        <!-- Direct Market Impact Panel -->
        <div style="background:var(--bg-card);border:1px solid var(--border-subtle);border-left:3px solid ${meterCol};border-radius:var(--radius-sm);padding:8px 11px;display:flex;flex-direction:column;gap:6px">
          <div class="row-between" style="font-size:11.5px;gap:10px">
            <strong style="color:var(--text-primary)">Direct Market Impact</strong>
            <div class="row" style="gap:6px;min-width:120px">
              <div class="progress-track" style="width:76px;height:6px"><div class="progress-fill" style="width:${it.impactScore}%;background:${meterCol}"></div></div>
              <span class="mono text-muted" style="font-size:10.5px">${it.impactScore}/100</span>
            </div>
          </div>
          <div class="text-secondary" style="font-size:12px;line-height:1.4">${esc(it.impactNote)}</div>
          <div class="row-between" style="gap:8px;flex-wrap:wrap;margin-top:2px">
            <div class="row" style="gap:5px;flex-wrap:wrap">
              ${it.tickers.map((sym) => renderTickerBadge(sym)).join('')}
            </div>
            <div class="row" style="gap:6px">
              <button type="button" class="btn btn-sm" data-nw-chart="${primarySym}" style="padding:3px 8px;font-size:11px">${TV.icon('candles', 11)} Chart</button>
              <button type="button" class="btn btn-sm" data-nw-ai="${primarySym}" style="padding:3px 8px;font-size:11px">${TV.icon('sparkle', 11)} AI Analyze</button>
              ${it.url ? `<a href="${esc(it.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-ghost" style="padding:3px 7px;font-size:11px">Source ↗</a>` : ''}
            </div>
          </div>
        </div>
      </article>
    `;
  }

  function bindCardEvents(container) {
    container.querySelectorAll('[data-nw-book]').forEach((b) => {
      b.onclick = () => {
        TV.store.toggleBookmark(b.dataset.nwBook);
        draw(container, false);
      };
    });
    container.querySelectorAll('[data-nw-tick]').forEach((b) => {
      b.onclick = () => {
        TV.store.state.selectedSymbol = b.dataset.nwTick;
        TV.app.navigate('charts');
      };
    });
    container.querySelectorAll('[data-nw-chart]').forEach((b) => {
      b.onclick = () => {
        TV.store.state.selectedSymbol = b.dataset.nwChart;
        TV.app.navigate('charts');
      };
    });
    container.querySelectorAll('[data-nw-ai]').forEach((b) => {
      b.onclick = () => {
        TV.ai.openAnnotatedAnalysisModal(b.dataset.nwAi, TV.store.state.timeframe);
      };
    });
  }

  function destroy() {
    if (autoTimer) { clearInterval(autoTimer); autoTimer = null; }
  }

  TV.views = TV.views || {};
  TV.views.news = { render, destroy };
})(window.TV = window.TV || {});
