/* NexoPulse – Main Application Shell, Router, Live Feed & Search */
(function (TV) {
  const NAV = [
    { group: 'Markets & AI' },
    { id: 'dashboard', label: 'Dashboard', icon: 'dashboard', title: 'Market Dashboard', sub: 'Live markets, interactive charts & watchlists' },
    { id: 'charts', label: 'Charts', icon: 'candles', badge: 'LIVE', title: 'Live Crypto Charts', sub: 'Search any cryptocurrency and load its dedicated live chart instantly' },
    { id: 'strategy', label: 'Strategy Builder', icon: 'sparkle', badge: 'NEW', title: 'Natural-Language Strategy Builder', sub: 'Plain-English rules, interactive visual node graph & one-click backtest' },
    { id: 'markets', label: 'Markets Hub', icon: 'globe', badge: 'NEW', title: 'Markets Hub — Gold, BTC & Silver', sub: 'Universal selector, dedicated metals/BTC cards, starred favorites & daily live data' },
    { id: 'assistant', label: 'AI Assistant', icon: 'bot', badge: 'AI', title: 'AI Trading Assistant', sub: 'Scenario analysis, Q&A & chart image scanner' },
    { id: 'technical', label: 'Technical Analysis', icon: 'candles', title: 'Technical Analysis Workstation', sub: 'RSI, MACD, MA, Bollinger, Fib, S/R, Trendlines & Volume' },
    { id: 'orderflow', label: 'Order Flow Pro', icon: 'chart', badge: 'PRO', title: 'Order Flow Pro Analytics', sub: 'Live liquidity heatmap, footprint clusters, volume profile, CVD & DOM' },
    { group: 'Execution & Risk' },
    { id: 'wallet', label: 'Demo Wallet', icon: 'shield', badge: 'DEMO', title: 'Demo / Virtual Wallet & Ledger', sub: 'Add custom virtual funds, track crypto/gold/silver & real-money lock (403)' },
    { id: 'trading', label: 'Trade Terminal', icon: 'shield', badge: 'DEMO', title: 'Demo / Virtual Trade Terminal', sub: 'Trade crypto, gold & silver with virtual funds — live orders disabled (403)' },
    { id: 'signals', label: 'Signals & Alerts', icon: 'signal', title: 'Trading Signals & Alerts', sub: 'Rule-based setups with R:R and custom price alerts' },
    { id: 'calculator', label: 'Risk Calculator', icon: 'calc', title: 'Risk Management Calculator', sub: 'Position sizing, R:R & drawdown simulation' },
    { id: 'journal', label: 'Trading Journal', icon: 'journal', title: 'Trading Journal', sub: 'Log trades, screenshots, win rate & equity curve' },
    { group: 'Knowledge & Macro' },
    { id: 'news', label: 'News', icon: 'globe', badge: 'LIVE', title: 'Global Trading News', sub: 'Real-time headlines & direct market impact analysis' },
    { id: 'beginners', label: 'Learning for Beginners', icon: 'sparkle', badge: 'NEW', title: 'Learning for Beginners', sub: 'Interactive candlestick & chart pattern library with visual diagrams & quiz' },
    { id: 'learning', label: 'Learning Center', icon: 'book', title: 'Learning Center', sub: 'Guides, candlestick patterns, psychology & quizzes' },
    { id: 'calendar', label: 'Calendar & News', icon: 'calendar', title: 'Economic Calendar & News', sub: 'Macro events, impact levels & financial headlines' },
    { id: 'contact', label: 'Contact & Inquiries', icon: 'send', title: 'Contact & Inquiries', sub: 'Submit inquiries & configure Supabase backend sync' },
    { id: 'billing', label: 'Plans & Billing', icon: 'sparkle', title: 'Subscription Plans & Billing', sub: 'Upgrade to Pro Order Flow & manage payment methods (Demo Sandbox)' }
  ];

  let tickTimer = null;
  let currentView = null;

  async function init() {
    TV.store.setTheme(TV.store.state.theme);
    renderShell();
    renderTicker();
    renderAuthButton();
    // Restore verified Supabase Auth session & keep profile + Realtime synced across refreshes
    if (TV.supabase && TV.supabase.isConfigured()) {
      try {
        const restored = await TV.supabase.restoreSession();
        if (restored && restored.user) {
          TV.store.setSupabaseSession({ user: restored.user, profile: restored.profile });
          renderAuthButton();
          if (TV.billing && TV.billing.initRealtimeSubscription) TV.billing.initRealtimeSubscription();
        }
        TV.supabase.onAuthStateChange((event, session, profile) => {
          if ((event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') && session && session.user) {
            TV.store.setSupabaseSession({ user: session.user, profile });
            renderAuthButton();
            if (TV.billing && TV.billing.initRealtimeSubscription) TV.billing.initRealtimeSubscription();
          } else if (event === 'SIGNED_OUT') {
            TV.store.logout();
            renderAuthButton();
          }
        });
      } catch (_) {}
    }
    const hashRoute = location.hash.replace('#', '');
    const startRoute = NAV.some((n) => n.id === hashRoute) ? hashRoute : 'dashboard';

    // Register listeners & launch WebSocket + priority REST pre-fetch BEFORE first chart render
    if (TV.live) {
      TV.live.onUpdate((type, payload) => {
        if (type === 'status') updateLivePill();
        if (type === 'candles') {
          if (currentView && currentView.onCandlesLoaded) {
            currentView.onCandlesLoaded(document.getElementById('page-content'), payload);
          } else if (currentView && currentView.onTick) {
            currentView.onTick(document.getElementById('page-content'));
          }
          updateTickerInPlace();
          updateLivePill();
        }
        if (type === 'tick') {
          TV.store.checkAlerts();
          updateAlertBadge();
          updateTickerInPlace();
          updateLivePill();
          if (currentView && currentView.onTick) {
            currentView.onTick(document.getElementById('page-content'));
          }
        }
      });
      TV.live.start();

      // If no cached real candles exist yet for the active pair/TF, wait briefly so first paint is live data
      const sym = TV.store.state.selectedSymbol;
      const tf = TV.store.state.timeframe;
      if (TV.live.isLiveSymbol(sym) && !TV.live.isRealCandles(sym, tf)) {
        const host = document.getElementById('page-content');
        if (host) {
          host.innerHTML = `<div class="panel" style="padding:36px;text-align:center"><div class="text-muted" style="font-size:13px">Pre-fetching live historical market data &amp; opening WebSocket stream…</div></div>`;
        }
        await TV.live.whenInitialReady(1500);
      }
    }

    navigate(startRoute);
    startLiveFeed();
    bindHoverPrefetch();
    window.addEventListener('hashchange', () => {
      const r = location.hash.replace('#', '');
      if (NAV.some((n) => n.id === r) && r !== TV.store.state.route) navigate(r);
    });
  }

  // Hover/focus pre-fetching so clicking any symbol or timeframe renders cached live data instantly
  function bindHoverPrefetch() {
    if (!TV.live || !TV.live.prefetch) return;
    document.addEventListener('pointerenter', (e) => {
      const el = e.target && e.target.closest
        ? e.target.closest('[data-tsym],[data-gsym],[data-tr-quick],[data-tf],[data-ch-tf],[data-mk-tf],[data-ta-tf],[data-tr-tf]')
        : null;
      if (!el) return;
      const sym = el.dataset.tsym || el.dataset.gsym || el.dataset.trQuick || TV.store.state.selectedSymbol;
      const tf = el.dataset.tf || el.dataset.chTf || el.dataset.mkTf || el.dataset.taTf || el.dataset.trTf || TV.store.state.timeframe;
      TV.live.prefetch(sym, tf);
    }, true);
  }

  function renderShell() {
    document.getElementById('app').innerHTML = `
      <div class="app-shell">
        <div class="sidebar-backdrop" id="sb-backdrop"></div>
        <aside class="sidebar" id="sidebar" aria-label="Primary navigation">
          <div class="sidebar-brand">
            <div class="brand-logo" style="padding:0;overflow:hidden;background:#070b14"><img src="assets/favicon-64x64.png" alt="NexoPulse logo" style="width:100%;height:100%;object-fit:cover;display:block" /></div>
            <div class="brand-text">
              <strong>NexoPulse</strong>
              <span>Smart Trading Assistant</span>
            </div>
          </div>
          <nav class="sidebar-nav" id="sidebar-nav">
            ${NAV.map((item) => {
              if (item.group) return `<div class="nav-section-label">${item.group}</div>`;
              return `
                <button class="nav-item" data-route="${item.id}">
                  ${TV.icon(item.icon, 16)}
                  <span>${item.label}</span>
                  ${item.id === 'trading' ? `<span class="nav-badge" id="nav-trade-badge">LOCKED</span>` : ''}
                  ${item.badge && item.id !== 'trading' ? `<span class="nav-badge">${item.badge}</span>` : ''}
                  ${item.id === 'signals' ? `<span class="nav-badge warn" id="nav-alert-cnt" style="display:none"></span>` : ''}
                </button>
              `;
            }).join('')}
          </nav>
          <div class="sidebar-footer">
            <div class="disclaimer-mini">
              <strong style="color:var(--text-secondary)">Educational Support Only</strong><br/>
              Simulated market feed. Never promises guaranteed profits or financial advice.
            </div>
          </div>
        </aside>

        <div class="main-area">
          <div class="ticker-strip" aria-label="Live market ticker">
            <div class="ticker-track" id="ticker-track"></div>
          </div>

          <header class="topbar">
            <button class="menu-toggle" id="menu-toggle" aria-label="Open navigation menu">${TV.icon('menu', 18)}</button>
            <div class="topbar-title">
              <h1 id="page-title">Market Dashboard</h1>
              <p id="page-sub">Live markets, interactive charts & watchlists</p>
            </div>

            <div class="topbar-search">
              <span class="search-icon">${TV.icon('search', 14)}</span>
              <input id="global-search" type="search" placeholder="Jump to symbol (BTC, AAPL, EUR...)" autocomplete="off" aria-label="Search symbols" />
              <div class="search-dropdown" id="search-dropdown" style="display:none"></div>
            </div>

            <div class="topbar-actions">
              <button class="live-pill" id="live-toggle" title="Pause or resume simulated live ticks">
                <span class="live-dot" id="live-dot"></span>
                <span class="live-text" id="live-text">Demo Live</span>
              </button>
              <button class="btn-icon" id="theme-toggle" aria-label="Toggle dark or light theme" title="Toggle theme">
                ${TV.icon(TV.store.state.theme === 'dark' ? 'sun' : 'moon', 16)}
              </button>
              <button class="btn btn-sm" id="plan-chip" title="View plans & billing"></button>
              <div id="auth-slot"></div>
            </div>
          </header>

          <main class="page-content" id="page-content"></main>
        </div>
      </div>
      <div class="toast-container" id="toast-container" aria-live="polite"></div>
    `;

    // Nav listeners
    document.querySelectorAll('[data-route]').forEach((b) => {
      b.onclick = () => {
        navigate(b.dataset.route);
        closeMobileMenu();
      };
    });
    document.getElementById('menu-toggle').onclick = () => {
      document.getElementById('sidebar').classList.toggle('open');
      document.getElementById('sb-backdrop').classList.toggle('open');
    };
    document.getElementById('sb-backdrop').onclick = closeMobileMenu;

    document.getElementById('theme-toggle').onclick = () => {
      const next = TV.store.state.theme === 'dark' ? 'light' : 'dark';
      TV.store.setTheme(next);
      document.getElementById('theme-toggle').innerHTML = TV.icon(next === 'dark' ? 'sun' : 'moon', 16);
      rerender(); // redraw charts with fresh theme colors
    };

    document.getElementById('plan-chip').onclick = () => navigate('billing');
    updatePlanBadge();
    if (TV.billing && TV.billing.initRealtimeSubscription) {
      TV.billing.initRealtimeSubscription();
    }

    document.getElementById('live-toggle').onclick = () => {
      TV.store.state.liveRunning = !TV.store.state.liveRunning;
      updateLivePill();
      if (TV.store.state.liveRunning && TV.live) {
        TV.live.refreshTickers();
        if (!TV.live.status.wsOpen) TV.live.connectWebSocket();
      }
      TV.store.toast(TV.store.state.liveRunning ? 'Live market feed resumed' : 'Market feed paused', 'info');
    };

    // Global symbol search
    const search = document.getElementById('global-search');
    const dd = document.getElementById('search-dropdown');
    search.oninput = () => {
      const q = search.value.trim().toLowerCase();
      if (!q) { dd.style.display = 'none'; return; }
      const hits = TV.data.market.assets.filter((a) =>
        a.symbol.toLowerCase().includes(q) || a.name.toLowerCase().includes(q) || a.category.toLowerCase().includes(q)
      );
      if (!hits.length) {
        dd.innerHTML = `<div class="search-item text-muted">No matching symbols</div>`;
      } else {
        dd.innerHTML = hits.map((a) => `
          <button class="search-item" data-gsym="${a.symbol}">
            <div><strong>${a.symbol}</strong> <span class="text-muted" style="font-size:11.5px">${a.name}</span></div>
            <span class="mono ${a.changePct >= 0 ? 'text-bull' : 'text-bear'}" style="font-size:12px">${TV.data.formatPrice(a.price, a.decimals)}</span>
          </button>
        `).join('');
        dd.querySelectorAll('[data-gsym]').forEach((b) => {
          b.onclick = () => {
            TV.store.state.selectedSymbol = b.dataset.gsym;
            search.value = '';
            dd.style.display = 'none';
            if (TV.store.state.route !== 'dashboard' && TV.store.state.route !== 'charts' && TV.store.state.route !== 'markets' && TV.store.state.route !== 'technical' && TV.store.state.route !== 'assistant' && TV.store.state.route !== 'trading') {
              navigate('charts');
            } else {
              rerender();
            }
          };
        });
      }
      dd.style.display = 'block';
    };
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.topbar-search')) dd.style.display = 'none';
    });
  }

  function closeMobileMenu() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sb-backdrop').classList.remove('open');
  }

  function renderAuthButton() {
    const slot = document.getElementById('auth-slot');
    if (slot) {
      const u = TV.store.state.user;
      if (u) {
        const initials = u.name.split(' ').map((x) => x[0]).join('').slice(0, 2).toUpperCase();
        slot.innerHTML = `<div class="row" style="gap:6px;flex-wrap:nowrap">
          <button class="btn btn-sm btn-bull" id="hdr-start-trade" title="Open Trade Terminal">Start Trading</button>
          <button class="btn btn-sm" id="auth-btn" style="padding:4px 10px 4px 4px;border-radius:99px"><span class="avatar" style="width:24px;height:24px;font-size:10.5px">${TV.store.escapeHtml(initials)}</span><span>${TV.store.escapeHtml(u.name.split(' ')[0])}</span></button>
        </div>`;
        slot.querySelector('#hdr-start-trade').onclick = () => navigate('trading');
        slot.querySelector('#auth-btn').onclick = () => TV.auth.open('profile');
      } else {
        slot.innerHTML = `<div class="row" style="gap:6px;flex-wrap:nowrap">
          <button class="btn btn-sm" id="auth-login-btn">Log In</button>
          <button class="btn btn-sm btn-primary" id="auth-signup-btn">Sign Up</button>
        </div>`;
        slot.querySelector('#auth-login-btn').onclick = () => TV.auth.open('login');
        slot.querySelector('#auth-signup-btn').onclick = () => TV.auth.open('signup');
      }
    }
    const trBadge = document.getElementById('nav-trade-badge');
    if (trBadge) {
      if (TV.store.state.user) {
        trBadge.textContent = 'DEMO';
        trBadge.className = 'nav-badge warn';
      } else {
        trBadge.textContent = 'LOGIN';
        trBadge.className = 'nav-badge warn';
      }
    }
    if (TV.store.state.route === 'trading' || TV.store.state.route === 'dashboard' || TV.store.state.route === 'orderflow' || TV.store.state.route === 'billing') rerender();
  }

  function updatePlanBadge() {
    const el = document.getElementById('plan-chip');
    if (!el || !TV.billing) return;
    const plan = TV.billing.currentPlan();
    if (plan.id === 'pro' || plan.id === 'elite') {
      el.className = 'badge badge-purple';
      el.style.cursor = 'pointer';
      el.style.padding = '5px 10px';
      el.textContent = plan.id === 'elite' ? '★ ELITE' : '★ PRO';
    } else {
      el.className = 'btn btn-sm';
      el.textContent = 'Upgrade';
    }
  }

  function updateLivePill() {
    const dot = document.getElementById('live-dot');
    const txt = document.getElementById('live-text');
    const pill = document.getElementById('live-toggle');
    if (!dot || !txt || !pill) return;
    if (!TV.store.state.liveRunning) {
      dot.classList.add('paused');
      txt.textContent = 'Paused';
      pill.title = 'Click to resume live market feed';
      return;
    }
    const isConnected = TV.live && TV.live.status.connected;
    dot.classList.toggle('paused', !isConnected);
    txt.textContent = TV.live ? TV.live.sourceLabel() : 'Demo Live';
    if (TV.live && TV.live.status.lastUpdate) {
      pill.title = 'Last live update: ' + new Date(TV.live.status.lastUpdate).toLocaleTimeString() + ' — Click to pause/resume';
    }
  }

  function renderTicker() {
    const track = document.getElementById('ticker-track');
    if (!track) return;
    const tickerAssets = [
      TV.data.getAsset('BTC/USDT'),
      TV.data.getAsset('XAU/USD'),
      TV.data.getAsset('XAG/USD'),
      ...TV.data.market.assets.filter((a) => a.category === 'crypto' && a.symbol !== 'BTC/USDT'),
      ...TV.data.market.assets.filter((a) => a.category !== 'crypto' && a.symbol !== 'XAU/USD' && a.symbol !== 'XAG/USD').slice(0, 4)
    ];
    const items = tickerAssets.map((a) => {
      const up = a.changePct >= 0;
      const liveDot = a.isLive ? '<span style="width:5px;height:5px;border-radius:50%;background:var(--bull);display:inline-block" title="Live API"></span>' : '';
      return `<button class="ticker-chip" data-tsym="${a.symbol}">${liveDot}<strong>${a.symbol}</strong><span class="mono" data-tp="${a.symbol}">${TV.data.formatPrice(a.price, a.decimals)}</span><span class="mono ${up ? 'text-bull' : 'text-bear'}" data-tc="${a.symbol}">${up ? '+' : ''}${a.changePct.toFixed(2)}%</span></button>`;
    }).join('');
    // Duplicate track for seamless loop
    track.innerHTML = items + items;
    track.querySelectorAll('[data-tsym]').forEach((b) => {
      b.onclick = () => {
        TV.store.state.selectedSymbol = b.dataset.tsym;
        if (['dashboard', 'technical', 'assistant'].includes(TV.store.state.route)) rerender();
        else navigate('dashboard');
      };
    });
  }

  function updateTickerInPlace() {
    const track = document.getElementById('ticker-track');
    if (!track) return;
    track.querySelectorAll('[data-tp]').forEach((el) => {
      const a = TV.data.getAsset(el.dataset.tp);
      el.textContent = TV.data.formatPrice(a.price, a.decimals);
    });
    track.querySelectorAll('[data-tc]').forEach((el) => {
      const a = TV.data.getAsset(el.dataset.tc);
      const up = a.changePct >= 0;
      el.textContent = `${up ? '+' : ''}${a.changePct.toFixed(2)}%`;
      el.className = 'mono ' + (up ? 'text-bull' : 'text-bear');
    });
  }

  function updateAlertBadge() {
    const el = document.getElementById('nav-alert-cnt');
    if (!el) return;
    const trig = TV.store.state.alerts.filter((a) => a.triggered).length;
    if (trig > 0) { el.style.display = 'inline-block'; el.textContent = trig + '!'; }
    else { el.style.display = 'none'; }
  }

  function navigate(route) {
    // Hard gate: prompt to log in before entering the trading area if signed out
    if (route === 'trading' && !TV.store.state.user) {
      TV.store.toast('Please log in or create an account first to access the trading area.', 'warn');
      TV.auth.open('login');
      // Still allow navigating to #trading so the locked gate screen displays clearly if modal is closed
    }
    const meta = NAV.find((n) => n.id === route) || NAV[1];
    if (currentView && currentView.destroy) currentView.destroy();
    TV.store.state.route = meta.id;
    if (location.hash !== '#' + meta.id) history.replaceState(null, '', '#' + meta.id);

    document.querySelectorAll('[data-route]').forEach((b) => {
      b.classList.toggle('active', b.dataset.route === meta.id);
    });
    document.getElementById('page-title').textContent = meta.title;
    document.getElementById('page-sub').textContent = meta.sub;

    const container = document.getElementById('page-content');
    container.innerHTML = '';
    currentView = TV.views[meta.id];
    if (currentView && currentView.render) currentView.render(container);
    updateAlertBadge();
    window.scrollTo({ top: 0 });
  }

  function rerender() {
    navigate(TV.store.state.route);
  }

  function startLiveFeed() {
    if (tickTimer) clearInterval(tickTimer);
    tickTimer = setInterval(() => {
      if (!TV.store.state.liveRunning) return;
      TV.data.tickMarket();
      TV.store.checkAlerts();
      updateAlertBadge();
      updateTickerInPlace();
      if (currentView && currentView.onTick) {
        currentView.onTick(document.getElementById('page-content'));
      }
    }, 2600);
  }

  TV.app = { init, navigate, rerender, renderAuthButton, updatePlanBadge };
  document.addEventListener('DOMContentLoaded', init);
})(window.TV = window.TV || {});
