/* NexoPulse – State Store, LocalStorage Persistence, Auth (SHA-256 Demo), Journal & Alerts */
(function (TV) {
  const KEYS = {
    theme: 'tv_theme',
    watchlist: 'tv_watchlist',
    alerts: 'tv_alerts',
    journal: 'tv_journal',
    progress: 'tv_learning_progress',
    bookmarks: 'tv_news_bookmarks',
    users: 'tv_users',
    session: 'tv_session',
    trendlines: 'tv_trendlines'
  };

  function load(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function save(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (_) {
      // Storage quota fallback silently ignored
    }
  }

  const SYMBOL_MIGRATION = {
    'BTC/USD': 'BTC/USDT',
    'ETH/USD': 'ETH/USDT',
    'SOL/USD': 'SOL/USDT',
    'BNB/USD': 'BNB/USDT',
    'XRP/USD': 'XRP/USDT',
    'DOGE/USD': 'DOGE/USDT',
    'ADA/USD': 'ADA/USDT',
    'AVAX/USD': 'AVAX/USDT'
  };

  function normalizeSymbol(sym) {
    return SYMBOL_MIGRATION[sym] || sym;
  }

  function migrateWatchlist(list) {
    const seen = new Set();
    const out = [];
    (list || []).forEach((s) => {
      const norm = normalizeSymbol(s);
      if (!seen.has(norm)) { seen.add(norm); out.push(norm); }
    });
    return out;
  }

  function migrateAlerts(list) {
    return (list || []).map((a) => ({ ...a, symbol: normalizeSymbol(a.symbol) }));
  }

  function migrateJournal(list) {
    return (list || []).map((t) => ({ ...t, symbol: normalizeSymbol(t.symbol) }));
  }

  const DEFAULT_WATCHLIST = ['BTC/USDT', 'NVDA', 'AAPL', 'EUR/USD', 'XAU/USD', 'ETH/USDT', 'TSLA', 'SPY'];

  const DEFAULT_ALERTS = [
    { id: 'al1', symbol: 'BTC/USDT', condition: 'above', target: 48500, note: 'Major psychological resistance watch', active: true, triggered: false, createdAt: Date.now() - 86400000 },
    { id: 'al2', symbol: 'AAPL', condition: 'below', target: 222.5, note: 'Potential pullback support zone', active: true, triggered: false, createdAt: Date.now() - 43200000 },
    { id: 'al3', symbol: 'XAU/USD', condition: 'above', target: 2740, note: 'Gold breakout continuation level', active: true, triggered: false, createdAt: Date.now() - 21600000 }
  ];

  const DEFAULT_JOURNAL = [
    {
      id: 'tr1', symbol: 'NVDA', category: 'stocks', direction: 'Long',
      entry: 128.40, exit: 136.90, size: 120, fees: 4.50, stopLoss: 124.50,
      date: '2026-12-08', strategy: 'Breakout & Retest', emotion: 'Calm', rating: 5,
      notes: 'Entered after clean 4H retest of 128 support with expanding volume. Scaled out near prior supply.',
      lesson: 'Waiting for the retest gave a much tighter stop than chasing the initial breakout.',
      screenshot: null
    },
    {
      id: 'tr2', symbol: 'BTC/USDT', category: 'crypto', direction: 'Long',
      entry: 44800, exit: 46950, size: 0.15, fees: 12.00, stopLoss: 43900,
      date: '2026-12-11', strategy: 'EMA Trend Pullback', emotion: 'Confident', rating: 4,
      notes: 'Pulled back into 1H EMA 20 inside an established uptrend. RSI held above 45.',
      lesson: 'Partial profits at 2R reduced stress during overnight volatility.',
      screenshot: null
    },
    {
      id: 'tr3', symbol: 'EUR/USD', category: 'forex', direction: 'Short',
      entry: 1.0890, exit: 1.0928, size: 25000, fees: 8.00, stopLoss: 1.0925,
      date: '2026-12-13', strategy: 'Resistance Rejection', emotion: 'Impatient', rating: 2,
      notes: 'Shorted too early right before US CPI data release without waiting for bearish engulfing close.',
      lesson: 'Never enter intraday FX trades minutes before high-impact macro releases.',
      screenshot: null
    },
    {
      id: 'tr4', symbol: 'XAU/USD', category: 'commodities', direction: 'Long',
      entry: 2664.00, exit: 2708.50, size: 8, fees: 6.00, stopLoss: 2642.00,
      date: '2026-12-15', strategy: 'Fib 61.8% Bounce', emotion: 'Calm', rating: 5,
      notes: 'Gold bounced cleanly at 61.8% retracement overlapping horizontal support and falling yields.',
      lesson: 'Confluence setups (Fib + S/R + macro tailwind) deserve A+ patience.',
      screenshot: null
    },
    {
      id: 'tr5', symbol: 'TSLA', category: 'stocks', direction: 'Short',
      entry: 279.00, exit: 268.20, size: 45, fees: 3.50, stopLoss: 284.50,
      date: '2026-12-17', strategy: 'Overbought Fade', emotion: 'Focused', rating: 4,
      notes: 'Bearish divergence on 1H RSI + rejection wick at upper Bollinger Band.',
      lesson: 'Only fade overbought conditions when divergence confirms slowing momentum.',
      screenshot: null
    },
    {
      id: 'tr6', symbol: 'SOL/USDT', category: 'crypto', direction: 'Long',
      entry: 62.50, exit: 59.80, size: 18, fees: 5.00, stopLoss: 59.90,
      date: '2026-12-18', strategy: 'Breakout & Retest', emotion: 'FOMO', rating: 2,
      notes: 'Chased an extended green candle instead of setting a limit order at support.',
      lesson: 'Respect the entry checklist; skipping a chasing trade protects capital.',
      screenshot: null
    }
  ];

  async function hashPassword(pw) {
    if (window.crypto && window.crypto.subtle) {
      const data = new TextEncoder().encode('tv_salt_' + pw);
      const buf = await window.crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
    }
    // Lightweight fallback hash for non-secure contexts
    let h = 5381;
    for (let i = 0; i < pw.length; i++) h = ((h << 5) + h) + pw.charCodeAt(i);
    return 'fb_' + Math.abs(h).toString(16);
  }

  function calcTradePnL(t) {
    const dir = t.direction === 'Short' ? -1 : 1;
    const gross = (Number(t.exit) - Number(t.entry)) * Number(t.size) * dir;
    const net = gross - Number(t.fees || 0);
    const notional = Math.abs(Number(t.entry) * Number(t.size)) || 1;
    const pct = (net / notional) * 100;
    let rMultiple = null;
    if (t.stopLoss && Number(t.stopLoss) !== Number(t.entry)) {
      const risk = Math.abs(Number(t.entry) - Number(t.stopLoss)) * Number(t.size);
      if (risk > 0) rMultiple = net / risk;
    }
    return { gross, net, pct, rMultiple };
  }

  const state = {
    route: 'dashboard',
    selectedSymbol: 'BTC/USDT',
    timeframe: '1H',
    chartType: 'candlestick',
    liveRunning: true,
    theme: load(KEYS.theme, 'dark'),
    watchlist: migrateWatchlist(load(KEYS.watchlist, DEFAULT_WATCHLIST)),
    alerts: migrateAlerts(load(KEYS.alerts, DEFAULT_ALERTS)),
    journal: migrateJournal(load(KEYS.journal, DEFAULT_JOURNAL)),
    learningProgress: load(KEYS.progress, ['l-beg-1']),
    bookmarks: load(KEYS.bookmarks, ['n1']),
    customTrendlines: load(KEYS.trendlines, {}), // keyed by symbol__tf
    user: load(KEYS.session, null),
    calcPrefill: null,
    aiMessages: [],
    toasts: []
  };

  function setTheme(theme) {
    state.theme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    save(KEYS.theme, theme);
  }

  function inferAssetClass(symbol) {
    if (symbol === 'XAU/USD' || symbol === 'XAG/USD') return 'metal';
    const asset = TV.data && TV.data.getAsset ? TV.data.getAsset(symbol) : null;
    const cat = (asset && asset.category || '').toLowerCase();
    if (cat === 'crypto') return 'crypto';
    if (cat === 'forex') return 'forex';
    if (cat === 'commodities' || cat === 'commodity') return 'commodity';
    if (cat === 'stocks' || cat === 'stock') return 'stock';
    return 'crypto';
  }

  async function syncWatchlistStarRemote(symbol, starred, sortOrder) {
    if (!TV.supabase || !TV.supabase.isConfigured()) return;
    try {
      const sb = await TV.supabase.getClient();
      const { data: { user } } = sb ? await sb.auth.getUser() : { data: { user: null } };
      if (!sb || !user) return;
      if (starred) {
        await sb.from('watchlist_stars').upsert({
          user_id: user.id,
          symbol,
          asset_class: inferAssetClass(symbol),
          sort_order: sortOrder || 0
        }, { onConflict: 'user_id,symbol' });
      } else {
        await sb.from('watchlist_stars').delete().eq('user_id', user.id).eq('symbol', symbol);
      }
    } catch (_) {}
  }

  async function syncWatchlistFromSupabase() {
    if (!TV.supabase || !TV.supabase.isConfigured()) return state.watchlist;
    try {
      const sb = await TV.supabase.getClient();
      const { data: { user } } = sb ? await sb.auth.getUser() : { data: { user: null } };
      if (!sb || !user) return state.watchlist;
      const { data, error } = await sb
        .from('watchlist_stars')
        .select('symbol, sort_order')
        .eq('user_id', user.id)
        .order('sort_order', { ascending: true });
      if (!error && Array.isArray(data) && data.length) {
        state.watchlist = migrateWatchlist(data.map((r) => r.symbol));
        save(KEYS.watchlist, state.watchlist);
      }
    } catch (_) {}
    return state.watchlist;
  }

  function isStarred(symbol) {
    return state.watchlist.includes(normalizeSymbol(symbol));
  }

  function toggleWatchlist(symbol) {
    const norm = normalizeSymbol(symbol);
    const idx = state.watchlist.indexOf(norm);
    const adding = idx < 0;
    if (!adding) {
      state.watchlist.splice(idx, 1);
      toast(`Removed ${norm} from watchlist`, 'info');
    } else {
      state.watchlist.unshift(norm);
      toast(`Starred ${norm} in watchlist`, 'bull');
    }
    save(KEYS.watchlist, state.watchlist);
    syncWatchlistStarRemote(norm, adding, 0);
    return adding;
  }

  function addAlert(alert) {
    const item = {
      id: 'al_' + Date.now() + '_' + Math.floor(Math.random() * 999),
      symbol: alert.symbol,
      condition: alert.condition,
      target: Number(alert.target),
      note: alert.note || '',
      active: true,
      triggered: false,
      createdAt: Date.now()
    };
    state.alerts.unshift(item);
    save(KEYS.alerts, state.alerts);
    return item;
  }

  function removeAlert(id) {
    state.alerts = state.alerts.filter((a) => a.id !== id);
    save(KEYS.alerts, state.alerts);
  }

  function resetAlert(id) {
    const a = state.alerts.find((x) => x.id === id);
    if (a) {
      a.triggered = false;
      a.active = true;
      save(KEYS.alerts, state.alerts);
    }
  }

  function checkAlerts() {
    const fired = [];
    for (const a of state.alerts) {
      if (!a.active || a.triggered) continue;
      const asset = TV.data.getAsset(a.symbol);
      if (!asset) continue;
      const hit = (a.condition === 'above' && asset.price >= a.target) ||
                  (a.condition === 'below' && asset.price <= a.target);
      if (hit) {
        a.triggered = true;
        a.triggeredAt = Date.now();
        a.triggeredPrice = asset.price;
        fired.push(a);
        toast(`Alert Triggered: ${a.symbol} ${a.condition} ${TV.data.formatPrice(a.target, a.symbol)} (now ${TV.data.formatPrice(asset.price, a.symbol)})`, 'warn');
      }
    }
    if (fired.length) save(KEYS.alerts, state.alerts);
    return fired;
  }

  function saveTrade(trade) {
    if (trade.id) {
      const idx = state.journal.findIndex((t) => t.id === trade.id);
      if (idx >= 0) state.journal[idx] = trade;
      else state.journal.unshift(trade);
    } else {
      trade.id = 'tr_' + Date.now();
      state.journal.unshift(trade);
    }
    save(KEYS.journal, state.journal);
  }

  function deleteTrade(id) {
    state.journal = state.journal.filter((t) => t.id !== id);
    save(KEYS.journal, state.journal);
  }

  function resetDemoJournal() {
    state.journal = JSON.parse(JSON.stringify(DEFAULT_JOURNAL));
    save(KEYS.journal, state.journal);
  }

  function clearJournal() {
    state.journal = [];
    save(KEYS.journal, state.journal);
  }

  function toggleLessonComplete(id) {
    const i = state.learningProgress.indexOf(id);
    if (i >= 0) state.learningProgress.splice(i, 1);
    else state.learningProgress.push(id);
    save(KEYS.progress, state.learningProgress);
  }

  function toggleBookmark(id) {
    const i = state.bookmarks.indexOf(id);
    if (i >= 0) state.bookmarks.splice(i, 1);
    else state.bookmarks.push(id);
    save(KEYS.bookmarks, state.bookmarks);
  }

  function saveTrendlines(key, lines) {
    state.customTrendlines[key] = lines;
    save(KEYS.trendlines, state.customTrendlines);
  }

  // Demo Authentication (Browser-local storage with SHA-256 hashing)
  async function signup({ name, email, password, experience, currency }) {
    const normEmail = email.trim().toLowerCase();
    const users = load(KEYS.users, []);
    if (users.some((u) => u.email === normEmail)) {
      throw new Error('An account with this email already exists.');
    }
    const pwHash = await hashPassword(password);
    const user = {
      id: 'u_' + Date.now(),
      name: name.trim(),
      email: normEmail,
      pwHash,
      experience: experience || 'Intermediate',
      currency: currency || '$',
      defaultRisk: 1.0,
      createdAt: new Date().toISOString()
    };
    users.push(user);
    save(KEYS.users, users);
    const session = { id: user.id, name: user.name, email: user.email, experience: user.experience, currency: user.currency, defaultRisk: user.defaultRisk };
    state.user = session;
    save(KEYS.session, session);
    syncWatchlistFromSupabase();
    return session;
  }

  async function login({ email, password }) {
    const normEmail = email.trim().toLowerCase();
    // Ensure default demo account works out of the box
    if ((normEmail === 'trader@nexopulse.app' && password === 'NexoPulse2026!') || (normEmail === 'trader@tradevision.app' && password === 'TradeVision2026!')) {
      const demo = { id: 'demo_user', name: 'Alex Morgan', email: normEmail, experience: 'Intermediate', currency: '$', defaultRisk: 1.0 };
      state.user = demo;
      save(KEYS.session, demo);
      return demo;
    }
    const users = load(KEYS.users, []);
    const found = users.find((u) => u.email === normEmail);
    if (!found) throw new Error('No account found for that email.');
    const pwHash = await hashPassword(password);
    if (found.pwHash !== pwHash) throw new Error('Incorrect password. Please try again.');
    const session = { id: found.id, name: found.name, email: found.email, experience: found.experience, currency: found.currency, defaultRisk: found.defaultRisk || 1.0 };
    state.user = session;
    save(KEYS.session, session);
    syncWatchlistFromSupabase();
    return session;
  }

  function setSupabaseSession({ user, profile }) {
    if (!user) return null;
    const um = user.user_metadata || {};
    const session = {
      id: user.id,
      name: (profile && profile.display_name) || um.display_name || (user.email ? user.email.split('@')[0] : 'Trader'),
      email: user.email || '',
      experience: (profile && profile.experience_level) || um.experience_level || 'Intermediate',
      currency: (profile && profile.base_currency) || um.base_currency || '$',
      defaultRisk: Number((profile && profile.default_risk_pct) || 1.0),
      authProvider: 'supabase'
    };
    state.user = session;
    save(KEYS.session, session);
    syncWatchlistFromSupabase();
    return session;
  }

  function updateProfile(patch) {
    if (!state.user) return;
    state.user = { ...state.user, ...patch };
    save(KEYS.session, state.user);
    if (state.user.authProvider === 'supabase' && TV.supabase && TV.supabase.isConfigured()) {
      TV.supabase.updateProfileRow(patch).catch(() => {});
    }
    const users = load(KEYS.users, []);
    const idx = users.findIndex((u) => u.id === state.user.id);
    if (idx >= 0) {
      users[idx] = { ...users[idx], ...patch };
      save(KEYS.users, users);
    }
  }

  function logout() {
    state.user = null;
    try { localStorage.removeItem(KEYS.session); } catch (_) {}
  }

  function toast(message, kind) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const el = document.createElement('div');
    el.className = 'toast ' + (kind || 'info');
    el.innerHTML = `<div style="flex:1">${escapeHtml(message)}</div><button class="btn-ghost" style="padding:0 3px;cursor:pointer" aria-label="Dismiss">${TV.icon('x', 14)}</button>`;
    el.querySelector('button').onclick = () => el.remove();
    container.appendChild(el);
    setTimeout(() => { if (el.parentNode) el.remove(); }, 4600);
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  TV.store = {
    state,
    normalizeSymbol,
    setTheme,
    toggleWatchlist,
    isStarred,
    syncWatchlistFromSupabase,
    addAlert,
    removeAlert,
    resetAlert,
    checkAlerts,
    saveTrade,
    deleteTrade,
    resetDemoJournal,
    clearJournal,
    calcTradePnL,
    toggleLessonComplete,
    toggleBookmark,
    saveTrendlines,
    signup,
    login,
    setSupabaseSession,
    updateProfile,
    logout,
    toast,
    escapeHtml
  };
})(window.TV = window.TV || {});
