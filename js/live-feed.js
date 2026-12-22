/* NexoPulse – Real-Time Multi-Asset OHLCV Feed
 * Crypto: Binance Data Vision WS/REST (fallback: Binance main, Coinbase, CoinGecko)
 * Metals (XAU/USD, XAG/USD): Bybit V5 Public Linear WS/REST (genuine XAUUSDT & XAGUSDT OHLCV + 24h tickers)
 */
(function (TV) {
  const CRYPTO_MAP = {
    'BTC/USDT':  { binance: 'BTCUSDT',  coinbase: 'BTC-USD',  coingecko: 'bitcoin' },
    'ETH/USDT':  { binance: 'ETHUSDT',  coinbase: 'ETH-USD',  coingecko: 'ethereum' },
    'SOL/USDT':  { binance: 'SOLUSDT',  coinbase: 'SOL-USD',  coingecko: 'solana' },
    'BNB/USDT':  { binance: 'BNBUSDT',  coinbase: null,       coingecko: 'binancecoin' },
    'XRP/USDT':  { binance: 'XRPUSDT',  coinbase: 'XRP-USD',  coingecko: 'ripple' },
    'DOGE/USDT': { binance: 'DOGEUSDT', coinbase: 'DOGE-USD', coingecko: 'dogecoin' },
    'ADA/USDT':  { binance: 'ADAUSDT',  coinbase: 'ADA-USD',  coingecko: 'cardano' },
    'AVAX/USDT': { binance: 'AVAXUSDT', coinbase: 'AVAX-USD', coingecko: 'avalanche-2' }
  };

  // Genuine Gold & Silver OHLCV via Bybit V5 Public Linear (NO crypto-token PAXG proxy, NO fake PRNG bars)
  const METALS_MAP = {
    'XAU/USD': { bybit: 'XAUUSDT', goldApi: 'XAU', label: 'Bybit XAUUSDT' },
    'XAG/USD': { bybit: 'XAGUSDT', goldApi: 'XAG', label: 'Bybit XAGUSDT' }
  };

  const BINANCE_REST_BASES = [
    'https://data-api.binance.vision',
    'https://api.binance.com'
  ];
  const BINANCE_WS_BASES = [
    'wss://data-stream.binance.vision:9443/stream',
    'wss://stream.binance.com:9443/stream'
  ];
  const BYBIT_REST_BASE = 'https://api.bybit.com';
  const BYBIT_WS_URL = 'wss://stream.bybit.com/v5/public/linear';

  const BINANCE_INTERVAL = { '1m': '1m', '5m': '5m', '10m': '5m', '15m': '15m', '1H': '1h', '4H': '4h', '1D': '1d', '1W': '1w', '1M': '1M' };
  const BINANCE_REV_TF = { '1m': '1m', '5m': '5m', '15m': '15m', '1h': '1H', '4h': '4H', '1d': '1D', '1w': '1W', '1M': '1M' };
  const BYBIT_INTERVAL = { '1m': '1', '5m': '5', '10m': '5', '15m': '15', '1H': '60', '4H': '240', '1D': 'D', '1W': 'W', '1M': 'M' };
  const BYBIT_REV_TF = { '1': '1m', '5': '5m', '15': '15m', '60': '1H', '240': '4H', 'D': '1D', 'W': '1W', 'M': '1M' };
  const COINBASE_GRAN = { '1m': 60, '5m': 300, '10m': 300, '15m': 900, '1H': 3600, '4H': 21600, '1D': 86400, '1W': 86400, '1M': 86400 };
  const TF_MS = { '1m': 60000, '5m': 300000, '10m': 600000, '15m': 900000, '1H': 3600000, '4H': 14400000, '1D': 86400000, '1W': 604800000, '1M': 2592000000 };

  // Configurable max historical candles held in memory per timeframe (no premature 180/260-bar truncation!)
  const MAX_HISTORY_BY_TF = {
    '1m': 3000,
    '5m': 3000,
    '10m': 2500,
    '15m': 3000,
    '1H': 4000,
    '4H': 3000,
    '1D': 2500,
    '1W': 1000,
    '1M': 600
  };
  const INITIAL_FETCH_LIMIT = 500;
  const BACKFILL_PAGE_LIMIT = 500;

  function getMaxHistory(tf) {
    return MAX_HISTORY_BY_TF[tf || '1H'] || 3000;
  }

  function setMaxHistory(tf, limit) {
    const n = Math.max(200, Math.min(20000, Math.round(Number(limit) || 0)));
    if (tf && MAX_HISTORY_BY_TF[tf] !== undefined) MAX_HISTORY_BY_TF[tf] = n;
    return getMaxHistory(tf);
  }

  // Merge incoming candles into existing history, deduplicated by timestamp & sorted ascending
  function mergeBars(existing, incoming, tf, maxBars) {
    const map = new Map();
    if (Array.isArray(existing)) {
      for (let i = 0; i < existing.length; i++) {
        const nb = normalizeBar(existing[i], tf);
        if (nb) map.set(nb.time, nb);
      }
    }
    if (Array.isArray(incoming)) {
      for (let i = 0; i < incoming.length; i++) {
        const nb = normalizeBar(incoming[i], tf);
        if (nb) map.set(nb.time, nb);
      }
    }
    const merged = Array.from(map.values()).sort((a, b) => a.time - b.time);
    const cap = maxBars || getMaxHistory(tf);
    return merged.length > cap ? merged.slice(merged.length - cap) : merged;
  }

  function monthStartUtc(ts) {
    const d = new Date(ts);
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
  }

  function bucketTime(ts, tf) {
    if (tf === '1M') return monthStartUtc(ts);
    const step = TF_MS[tf] || 3600000;
    return Math.floor(ts / step) * step;
  }

  function normalizeBar(raw, tf) {
    const time = Number(raw.time);
    const open = Number(raw.open);
    const high = Number(raw.high);
    const low = Number(raw.low);
    const close = Number(raw.close);
    const volume = Math.max(0, Math.round(Number(raw.volume) || 0));
    if (!isFinite(time) || time <= 0) return null;
    if (!isFinite(open) || !isFinite(high) || !isFinite(low) || !isFinite(close)) return null;
    if (open <= 0 || high <= 0 || low <= 0 || close <= 0) return null;
    return {
      time: tf ? bucketTime(time, tf) : time,
      open,
      high: Math.max(high, open, close),
      low: Math.min(low, open, close),
      close,
      volume
    };
  }

  function aggregateCandles(raw, tf) {
    const map = new Map();
    raw.forEach((c) => {
      const nb = normalizeBar(c, tf);
      if (!nb) return;
      const existing = map.get(nb.time);
      if (!existing) {
        map.set(nb.time, { ...nb });
      } else {
        if (nb.high > existing.high) existing.high = nb.high;
        if (nb.low < existing.low) existing.low = nb.low;
        existing.close = nb.close;
        existing.volume += nb.volume;
      }
    });
    return Array.from(map.values()).sort((a, b) => a.time - b.time);
  }

  function dedupeBars(raw, tf) {
    const map = new Map();
    raw.forEach((c) => {
      const nb = normalizeBar(c, tf);
      if (!nb) return;
      map.set(nb.time, nb);
    });
    return Array.from(map.values()).sort((a, b) => a.time - b.time);
  }

  const status = {
    connected: false,
    source: 'connecting', // 'live-ws' | 'binance-ws' | 'binance-rest' | 'bybit-ws' | 'coinbase' | 'coingecko' | 'fallback' | 'connecting'
    lastUpdate: null,
    error: null,
    wsOpen: false,          // Crypto WS
    metalsWsOpen: false,    // Bybit Metals WS
    stale: false,
    activeKlineStream: null,
    reconnectCount: 0,
    klineBarUpdates: 0,
    lastKlineAt: null,
    lastKlineSymbol: null
  };

  let binWs = null;
  let binWsIdx = 0;
  let binReconnectTimer = null;
  let binReconnectAttempt = 0;

  let bybitWs = null;
  let bybitPingTimer = null;
  let bybitReconnectTimer = null;
  let bybitReconnectAttempt = 0;

  let restPollTimer = null;
  let wsMsgSeq = 1;
  let dirty = false;
  let listeners = [];

  // Multi-chart subscription registry so Dashboard (BTC + Gold + Silver) all receive simultaneous live WS klines!
  const desiredBinKlines = new Map();   // streamName -> { symbol, timeframe, binSym, isTenMin }
  const subscribedBinKlines = new Set();
  const desiredBybitKlines = new Map(); // topic -> { symbol, timeframe, bybitSym, isTenMin }
  const subscribedBybitKlines = new Set();
  let primaryTarget = { symbol: 'BTC/USDT', timeframe: '1H' };
  const refCounts = new Map();          // `${symbol}__${timeframe}` -> count

  // Bump cache key to v2 & remove legacy v1 cache (which held PAXG gold proxy & stretched metal arrays)
  const CACHE_KEY = 'np_kline_cache_v2';
  const LEGACY_CACHE_KEYS = ['np_kline_cache_v1'];
  const CACHE_MAX_SERIES = 32;
  let candleFetchInFlight = {};
  const backfillInFlight = {};     // key -> Promise
  const historyExhausted = {};     // key -> boolean (true only when API genuinely returns no earlier candles)
  const backfillCooldownUntil = {}; // key -> timestamp ms (rate-limit / error backoff)
  const realCandlesLoaded = {}; // key: sym__tf -> timestamp fetched from verified exchange API/WS
  const candleSource = {};      // key: sym__tf -> label
  const cacheMeta = {};
  let initialReadyPromise = null;

  function purgeLegacyCache() {
    LEGACY_CACHE_KEYS.forEach((k) => {
      try { localStorage.removeItem(k); } catch (_) {}
    });
  }

  function hydrateCache() {
    purgeLegacyCache();
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return;
      const store = JSON.parse(raw);
      if (!store || typeof store !== 'object') return;
      Object.keys(store).forEach((key) => {
        const entry = store[key];
        if (!entry || !Array.isArray(entry.rows) || entry.rows.length < 5) return;
        const [sym, tf] = key.split('__');
        if (!isLiveSymbol(sym)) return;
        const candles = dedupeBars(
          entry.rows.map((r) => ({ time: r[0], open: r[1], high: r[2], low: r[3], close: r[4], volume: r[5] })),
          tf
        );
        if (candles.length < 5) return;
        TV.data.market.candles[key] = candles;
        realCandlesLoaded[key] = entry.ts || 1;
        candleSource[key] = entry.src || 'Cached Live';
        cacheMeta[key] = entry.ts || 1;
        const asset = TV.data.getAsset(sym);
        const last = candles[candles.length - 1];
        if (asset && last && !asset.isLive) {
          asset.price = Number(last.close.toFixed(asset.decimals));
          asset.prevClose = asset.prevClose || Number(candles[Math.max(0, candles.length - 2)].close.toFixed(asset.decimals));
          asset.change = asset.price - asset.prevClose;
          asset.changePct = asset.prevClose ? (asset.change / asset.prevClose) * 100 : 0;
          asset.dataSource = entry.src || 'Cached Live';
        }
      });
    } catch (_) {}
  }

  let cacheSaveTimer = null;
  function persistCandleSeries(key, candles, src) {
    if (!Array.isArray(candles) || !candles.length) return;
    realCandlesLoaded[key] = Date.now();
    candleSource[key] = src || candleSource[key] || 'Live';
    cacheMeta[key] = Date.now();
    if (cacheSaveTimer) clearTimeout(cacheSaveTimer);
    cacheSaveTimer = setTimeout(() => {
      try {
        const existing = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
        existing[key] = {
          ts: cacheMeta[key],
          src: candleSource[key],
          rows: candles.slice(-300).map((c) => [c.time, c.open, c.high, c.low, c.close, c.volume])
        };
        const keys = Object.keys(existing).sort((a, b) => (existing[b].ts || 0) - (existing[a].ts || 0));
        const trimmed = {};
        keys.slice(0, CACHE_MAX_SERIES).forEach((k) => { trimmed[k] = existing[k]; });
        localStorage.setItem(CACHE_KEY, JSON.stringify(trimmed));
      } catch (_) {}
    }, 350);
  }

  hydrateCache();

  function isCryptoSymbol(symbol) {
    return Object.prototype.hasOwnProperty.call(CRYPTO_MAP, symbol);
  }

  function isMetalSymbol(symbol) {
    return Object.prototype.hasOwnProperty.call(METALS_MAP, symbol);
  }

  function isLiveSymbol(symbol) {
    return isCryptoSymbol(symbol) || isMetalSymbol(symbol);
  }

  function onUpdate(fn) {
    if (typeof fn === 'function') listeners.push(fn);
  }

  function emit(type, payload) {
    listeners.forEach((fn) => {
      try { fn(type, payload); } catch (_) {}
    });
  }

  function refreshConnectionStatus() {
    if (status.wsOpen && status.metalsWsOpen) status.source = 'binance-ws';
    else if (status.wsOpen) status.source = 'binance-ws';
    else if (status.metalsWsOpen) status.source = 'bybit-ws';
    else if (status.connected) status.source = status.source === 'coinbase' || status.source === 'coingecko' ? status.source : 'binance-rest';
    emit('status', { ...status });
  }

  // Simple GET fetch — NO `cache: 'no-store'` header so browsers don't trigger blocked CORS preflight OPTIONS!
  async function fetchJson(url, timeoutMs) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const t = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs || 6500) : null;
    try {
      const res = await fetch(url, { signal: ctrl ? ctrl.signal : undefined });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } finally {
      if (t) clearTimeout(t);
    }
  }

  // Apply ticker/24h snapshot WITHOUT fabricating/stretching OHLC series.
  // Only updates an existing live candle's close/high/low if that timeframe isn't currently receiving direct WS klines.
  function applyLivePrice(symbol, price, open24h, high24h, low24h, vol24h, sourceLabel, isFromTicker) {
    const asset = TV.data.getAsset(symbol);
    if (!asset || !isFinite(price) || price <= 0) return;

    const oldPrice = asset.price;
    const dec = asset.decimals;
    asset.price = Number(price.toFixed(dec));
    if (isFinite(open24h) && open24h > 0) {
      asset.prevClose = Number(open24h.toFixed(dec));
    } else if (!isFinite(asset.prevClose) || asset.prevClose <= 0) {
      asset.prevClose = asset.price;
    }
    asset.change = asset.price - asset.prevClose;
    asset.changePct = asset.prevClose ? (asset.change / asset.prevClose) * 100 : 0;
    asset.lastDir = isFinite(oldPrice) && oldPrice > 0
      ? (asset.price > oldPrice ? 1 : asset.price < oldPrice ? -1 : asset.lastDir)
      : 0;
    if (isFinite(high24h) && high24h > 0) asset.high24 = Number(high24h.toFixed(dec));
    else if (!isFinite(asset.high24) || asset.price > asset.high24) asset.high24 = asset.price;
    if (isFinite(low24h) && low24h > 0) asset.low24 = Number(low24h.toFixed(dec));
    else if (!isFinite(asset.low24) || asset.low24 <= 0 || asset.price < asset.low24) asset.low24 = asset.price;
    if (isFinite(vol24h) && vol24h > 0) asset.vol = Math.round(vol24h);
    asset.isLive = true;
    asset.dataSource = sourceLabel || asset.dataSource || status.source;

    // Update live bar close/high/low on already-loaded REAL OHLCV series only (never fabricate empty bars from tickers)
    const now = Date.now();
    Object.keys(TV.data.market.candles).forEach((k) => {
      if (!k.startsWith(symbol + '__') || !realCandlesLoaded[k]) return;
      const tf = k.split('__')[1];
      // If direct WS kline stream is actively feeding this exact series, let kline frames own O/H/L/C/V
      if (isFromTicker && hasActiveKlineStream(symbol, tf)) return;
      const list = TV.data.market.candles[k];
      if (!Array.isArray(list) || !list.length) return;
      const last = list[list.length - 1];
      const nextBucket = bucketTime(now, tf);
      const maxBars = getMaxHistory(tf);
      if (nextBucket > last.time) {
        list.push({
          time: nextBucket,
          open: last.close,
          high: Math.max(last.close, asset.price),
          low: Math.min(last.close, asset.price),
          close: asset.price,
          volume: 0
        });
        if (list.length > maxBars) list.shift();
      } else {
        last.close = asset.price;
        if (asset.price > last.high) last.high = asset.price;
        if (asset.price < last.low) last.low = asset.price;
      }
    });

    status.connected = true;
    status.stale = false;
    status.lastUpdate = now;
    status.error = null;
    dirty = true;
  }

  function hasActiveKlineStream(symbol, tf) {
    if (isCryptoSymbol(symbol) && status.wsOpen) {
      const s = binanceStreamName(symbol, tf);
      return Boolean(s && subscribedBinKlines.has(s));
    }
    if (isMetalSymbol(symbol) && status.metalsWsOpen) {
      const t = bybitKlineTopic(symbol, tf);
      return Boolean(t && subscribedBybitKlines.has(t));
    }
    return false;
  }

  // Upsert a genuine OHLC kline bar directly from exchange WS (creates series if missing — never drops bars!)
  function applyLiveKlineBar(symbol, timeframe, barRaw, isClosed, sourceLabel, isTenMinChunk) {
    if (!symbol || !timeframe || !barRaw) return;
    const targetTf = timeframe;
    const nb = normalizeBar(barRaw, isTenMinChunk ? '10m' : targetTf);
    if (!nb) return;

    const key = symbol + '__' + targetTf;
    let list = TV.data.market.candles[key];
    const wasEmpty = !Array.isArray(list) || list.length === 0;
    if (wasEmpty) {
      list = [nb];
      TV.data.market.candles[key] = list;
    } else {
      const last = list[list.length - 1];
      if (nb.time === last.time) {
        if (isTenMinChunk) {
          // 10m bucket combines two 5m kline streams; preserve open of the first 5m bar, merge H/L/C/V
          last.high = Math.max(last.high, nb.high);
          last.low = Math.min(last.low, nb.low);
          last.close = nb.close;
          last.volume = Math.max(last.volume, nb.volume);
        } else {
          list[list.length - 1] = nb;
        }
      } else if (nb.time > last.time) {
        list.push(nb);
        const maxBars = getMaxHistory(targetTf);
        if (list.length > maxBars) list.shift();
      } else {
        // Out-of-order older bar: merge/ignore safely if already inside history
        const idx = list.findIndex((b) => b.time === nb.time);
        if (idx >= 0 && !isTenMinChunk) list[idx] = nb;
        return;
      }
    }

    realCandlesLoaded[key] = realCandlesLoaded[key] || Date.now();
    candleSource[key] = sourceLabel;
    if (isClosed) persistCandleSeries(key, list, sourceLabel);

    // Sync asset live price readout from the live kline close (without re-touching candle array)
    const asset = TV.data.getAsset(symbol);
    if (asset) {
      const old = asset.price;
      asset.price = Number(nb.close.toFixed(asset.decimals));
      if (!isFinite(asset.prevClose) || asset.prevClose <= 0) asset.prevClose = nb.open;
      asset.change = asset.price - asset.prevClose;
      asset.changePct = asset.prevClose ? (asset.change / asset.prevClose) * 100 : 0;
      asset.lastDir = isFinite(old) && old > 0 ? (asset.price > old ? 1 : asset.price < old ? -1 : asset.lastDir) : 0;
      if (!isFinite(asset.high24) || asset.price > asset.high24) asset.high24 = asset.price;
      if (!isFinite(asset.low24) || asset.low24 <= 0 || asset.price < asset.low24) asset.low24 = asset.price;
      asset.isLive = true;
      asset.dataSource = sourceLabel;
    }

    status.connected = true;
    status.stale = false;
    status.lastUpdate = Date.now();
    status.lastKlineAt = status.lastUpdate;
    status.lastKlineSymbol = `${symbol} (${targetTf})`;
    status.klineBarUpdates++;
    dirty = true;

    if (wasEmpty) {
      emit('candles', { symbol, timeframe: targetTf, source: sourceLabel });
    }
  }

  // ---- REST Tickers ----
  async function fetchBinanceTickers() {
    const binSyms = Object.values(CRYPTO_MAP).map((m) => m.binance);
    const qs = encodeURIComponent(JSON.stringify(binSyms));
    const rev = {};
    Object.keys(CRYPTO_MAP).forEach((s) => { rev[CRYPTO_MAP[s].binance] = s; });

    for (const base of BINANCE_REST_BASES) {
      try {
        const rows = await fetchJson(`${base}/api/v3/ticker/24hr?symbols=${qs}`, 6000);
        if (!Array.isArray(rows) || !rows.length) continue;
        const srcTag = base.includes('vision') ? 'Binance Vision' : 'Binance';
        rows.forEach((r) => {
          const sym = rev[r.symbol];
          if (!sym) return;
          applyLivePrice(
            sym,
            Number(r.lastPrice),
            Number(r.openPrice),
            Number(r.highPrice),
            Number(r.lowPrice),
            Number(r.quoteVolume),
            status.wsOpen ? 'Binance WS' : srcTag,
            true
          );
        });
        status.source = status.wsOpen ? 'binance-ws' : 'binance-rest';
        emit('status', { ...status });
        return true;
      } catch (_) {}
    }
    throw new Error('Binance REST unreachable');
  }

  async function fetchCoinbaseTickers() {
    let okCount = 0;
    const entries = Object.entries(CRYPTO_MAP).filter(([, m]) => Boolean(m.coinbase));
    await Promise.all(entries.map(async ([sym, m]) => {
      try {
        const d = await fetchJson(`https://api.exchange.coinbase.com/products/${m.coinbase}/stats`, 6000);
        const last = Number(d.last);
        if (last > 0) {
          applyLivePrice(sym, last, Number(d.open), Number(d.high), Number(d.low), Number(d.volume) * last, 'Coinbase', true);
          okCount++;
        }
      } catch (_) {}
    }));
    if (okCount === 0) throw new Error('Coinbase unreachable');
    if (!status.wsOpen) status.source = 'coinbase';
    emit('status', { ...status });
    return true;
  }

  async function fetchCoinGeckoTickers() {
    const ids = Object.values(CRYPTO_MAP).map((m) => m.coingecko).join(',');
    const url = `https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=usd&include_24hr_change=true&include_24hr_vol=true`;
    const data = await fetchJson(url, 6500);
    let ok = 0;
    Object.keys(CRYPTO_MAP).forEach((sym) => {
      const item = data[CRYPTO_MAP[sym].coingecko];
      if (!item || !item.usd) return;
      const price = Number(item.usd);
      const chgPct = Number(item.usd_24h_change || 0);
      applyLivePrice(sym, price, price / (1 + chgPct / 100), NaN, NaN, Number(item.usd_24h_vol || 0), 'CoinGecko', true);
      ok++;
    });
    if (ok === 0) throw new Error('CoinGecko empty');
    if (!status.wsOpen) status.source = 'coingecko';
    emit('status', { ...status });
    return true;
  }

  async function fetchBybitMetalsTickers() {
    const entries = Object.entries(METALS_MAP);
    let ok = 0;
    await Promise.all(entries.map(async ([sym, m]) => {
      try {
        const res = await fetchJson(`${BYBIT_REST_BASE}/v5/market/tickers?category=linear&symbol=${m.bybit}`, 6000);
        const item = res && res.retCode === 0 && res.result && Array.isArray(res.result.list) && res.result.list[0];
        if (!item) return;
        const last = Number(item.lastPrice);
        if (!isFinite(last) || last <= 0) return;
        applyLivePrice(
          sym,
          last,
          Number(item.prevPrice24h),
          Number(item.highPrice24h),
          Number(item.lowPrice24h),
          Number(item.turnover24h),
          status.metalsWsOpen ? m.label + ' WS' : m.label,
          true
        );
        ok++;
      } catch (_) {}
    }));
    if (ok > 0) return true;
    // Backup spot quote ONLY if Bybit REST fails (never touches/stretches candles!)
    await Promise.all(entries.map(async ([sym, m]) => {
      try {
        const d = await fetchJson(`https://api.gold-api.com/price/${m.goldApi}?t=${Date.now()}`, 5000);
        const price = Number(d && d.price);
        if (d && String(d.symbol || '').toUpperCase() === m.goldApi && isFinite(price) && price > 0) {
          applyLivePrice(sym, price, NaN, NaN, NaN, NaN, `Gold-API ${m.goldApi}`, true);
          ok++;
        }
      } catch (_) {}
    }));
    return ok > 0;
  }

  async function refreshTickers() {
    const metalsP = fetchBybitMetalsTickers();
    try {
      await fetchBinanceTickers();
      await metalsP;
      return;
    } catch (_) {}
    try {
      await fetchCoinbaseTickers();
      await metalsP;
      return;
    } catch (_) {}
    try {
      await fetchCoinGeckoTickers();
      await metalsP;
      return;
    } catch (_) {
      const mOk = await metalsP;
      if (!mOk) {
        status.connected = false;
        status.source = 'fallback';
        status.error = 'Unable to reach live market APIs';
        emit('status', { ...status });
      }
    }
  }

  // ---- REST Genuine Historical OHLCV Loader ----
  async function loadBybitMetalCandles(symbol, timeframe, key, force) {
    const m = METALS_MAP[symbol];
    if (!m) return false;
    const iv = BYBIT_INTERVAL[timeframe] || '60';
    const limit = timeframe === '10m' ? Math.min(1000, INITIAL_FETCH_LIMIT * 2) : INITIAL_FETCH_LIMIT;
    const bust = force ? `&_ts=${Date.now()}` : '';
    const url = `${BYBIT_REST_BASE}/v5/market/kline?category=linear&symbol=${m.bybit}&interval=${iv}&limit=${limit}${bust}`;
    try {
      const res = await fetchJson(url, 7000);
      const rows = res && res.retCode === 0 && res.result && Array.isArray(res.result.list) ? res.result.list : null;
      if (!rows || rows.length < 5) return false;
      // Bybit returns newest-first: [startTime, open, high, low, close, volume, turnover]
      let incoming = rows
        .slice()
        .reverse()
        .map((k) => ({
          time: Number(k[0]),
          open: Number(k[1]),
          high: Number(k[2]),
          low: Number(k[3]),
          close: Number(k[4]),
          volume: Math.round(Number(k[6]) || Number(k[5]) || 0)
        }));
      incoming = timeframe === '10m'
        ? aggregateCandles(incoming, '10m')
        : dedupeBars(incoming, timeframe);
      if (!incoming.length) return false;
      const merged = mergeBars(TV.data.market.candles[key], incoming, timeframe, getMaxHistory(timeframe));
      TV.data.market.candles[key] = merged;
      persistCandleSeries(key, merged, status.metalsWsOpen ? m.label + ' WS' : m.label);
      const last = merged[merged.length - 1];
      const asset = TV.data.getAsset(symbol);
      if (asset && last && !status.metalsWsOpen) {
        asset.price = Number(last.close.toFixed(asset.decimals));
        asset.isLive = true;
        asset.dataSource = m.label;
      }
      emit('candles', { symbol, timeframe, source: m.label });
      return true;
    } catch (_) {
      return false;
    }
  }

  async function loadCandles(symbol, tf, force) {
    if (!isLiveSymbol(symbol)) return false;
    const timeframe = tf || '1H';
    const key = symbol + '__' + timeframe;
    const loadedAt = realCandlesLoaded[key] || 0;
    const freshTtl = Math.min(Math.max(15000, (TF_MS[timeframe] || 3600000) / 4), 120000);
    if (loadedAt && !force && (Date.now() - loadedAt < freshTtl)) return true;
    if (candleFetchInFlight[key]) return candleFetchInFlight[key];

    const p = (async () => {
      if (isMetalSymbol(symbol)) {
        return await loadBybitMetalCandles(symbol, timeframe, key, force);
      }

      const map = CRYPTO_MAP[symbol];
      const interval = BINANCE_INTERVAL[timeframe] || '1h';
      const limit = timeframe === '10m' ? Math.min(1000, INITIAL_FETCH_LIMIT * 2) : INITIAL_FETCH_LIMIT;
      const bust = force ? `&_ts=${Date.now()}` : '';

      // 1) Binance Data Vision (CORS-open, fast) then Binance main
      for (const base of BINANCE_REST_BASES) {
        try {
          const rows = await fetchJson(`${base}/api/v3/klines?symbol=${map.binance}&interval=${interval}&limit=${limit}${bust}`, 7000);
          if (Array.isArray(rows) && rows.length > 5) {
            let incoming = rows.map((k) => ({
              time: Number(k[0]),
              open: Number(k[1]),
              high: Number(k[2]),
              low: Number(k[3]),
              close: Number(k[4]),
              volume: Math.round(Number(k[7]) || Number(k[5]) || 0)
            }));
            incoming = timeframe === '10m'
              ? aggregateCandles(incoming, '10m')
              : dedupeBars(incoming, timeframe);
            const srcTag = base.includes('vision') ? 'Binance Vision' : 'Binance';
            // Merge into existing history so refreshes never wipe backfilled older candles!
            const merged = mergeBars(TV.data.market.candles[key], incoming, timeframe, getMaxHistory(timeframe));
            TV.data.market.candles[key] = merged;
            persistCandleSeries(key, merged, status.wsOpen ? 'Binance WS' : srcTag);
            const last = merged[merged.length - 1];
            const asset = TV.data.getAsset(symbol);
            if (asset && last && !status.wsOpen) {
              asset.price = Number(last.close.toFixed(asset.decimals));
              asset.isLive = true;
              asset.dataSource = srcTag;
            }
            emit('candles', { symbol, timeframe, source: srcTag });
            return true;
          }
        } catch (_) {}
      }

      // 2) Fallback: Coinbase Exchange genuine OHLCV candles
      if (map.coinbase) {
        try {
          const gran = COINBASE_GRAN[timeframe] || 3600;
          const rows = await fetchJson(`https://api.exchange.coinbase.com/products/${map.coinbase}/candles?granularity=${gran}`, 6500);
          if (Array.isArray(rows) && rows.length > 5) {
            let incoming = rows
              .slice(0, 300)
              .reverse()
              .map((k) => ({
                time: Number(k[0]) * 1000,
                low: Number(k[1]),
                high: Number(k[2]),
                open: Number(k[3]),
                close: Number(k[4]),
                volume: Math.round(Number(k[5]) * Number(k[4]) || 0)
              }));
            incoming = (timeframe === '10m' || timeframe === '1M')
              ? aggregateCandles(incoming, timeframe)
              : dedupeBars(incoming, timeframe);
            const merged = mergeBars(TV.data.market.candles[key], incoming, timeframe, getMaxHistory(timeframe));
            TV.data.market.candles[key] = merged;
            persistCandleSeries(key, merged, 'Coinbase');
            emit('candles', { symbol, timeframe, source: 'Coinbase' });
            return true;
          }
        } catch (_) {}
      }

      return false;
    })();

    candleFetchInFlight[key] = p;
    try {
      return await p;
    } finally {
      delete candleFetchInFlight[key];
    }
  }

  // ---- Lazy Paginated Historical Backfill (loads older bars on scroll left) ----
  async function loadOlderCandles(symbol, tf) {
    if (!isLiveSymbol(symbol)) return { loaded: 0, exhausted: true };
    const timeframe = tf || '1H';
    const key = symbol + '__' + timeframe;
    const existing = TV.data.market.candles[key];
    if (!Array.isArray(existing) || !existing.length) return { loaded: 0, exhausted: false };
    if (historyExhausted[key]) return { loaded: 0, exhausted: true };
    if (backfillInFlight[key]) return backfillInFlight[key];
    if (backfillCooldownUntil[key] && Date.now() < backfillCooldownUntil[key]) {
      return { loaded: 0, exhausted: false };
    }
    const maxBars = getMaxHistory(timeframe);
    if (existing.length >= maxBars) {
      return { loaded: 0, exhausted: false, capped: true };
    }

    const earliestTime = existing[0].time;
    const p = (async () => {
      let older = [];
      let srcTag = '';

      if (isMetalSymbol(symbol)) {
        const m = METALS_MAP[symbol];
        const iv = BYBIT_INTERVAL[timeframe] || '60';
        const limit = timeframe === '10m' ? Math.min(1000, BACKFILL_PAGE_LIMIT * 2) : BACKFILL_PAGE_LIMIT;
        const url = `${BYBIT_REST_BASE}/v5/market/kline?category=linear&symbol=${m.bybit}&interval=${iv}&limit=${limit}&end=${earliestTime - 1}`;
        try {
          const res = await fetchJson(url, 8000);
          const rows = res && res.retCode === 0 && res.result && Array.isArray(res.result.list) ? res.result.list : null;
          if (rows && rows.length > 0) {
            const parsed = rows
              .slice()
              .reverse()
              .map((k) => ({
                time: Number(k[0]),
                open: Number(k[1]),
                high: Number(k[2]),
                low: Number(k[3]),
                close: Number(k[4]),
                volume: Math.round(Number(k[6]) || Number(k[5]) || 0)
              }));
            older = timeframe === '10m' ? aggregateCandles(parsed, '10m') : dedupeBars(parsed, timeframe);
            srcTag = m.label;
          } else if (res && res.retCode === 0) {
            // Genuine start of asset history on Bybit
            historyExhausted[key] = true;
          }
        } catch (_) {
          backfillCooldownUntil[key] = Date.now() + 2000;
          return { loaded: 0, exhausted: false };
        }
      } else {
        const map = CRYPTO_MAP[symbol];
        const interval = BINANCE_INTERVAL[timeframe] || '1h';
        const limit = timeframe === '10m' ? Math.min(1000, BACKFILL_PAGE_LIMIT * 2) : BACKFILL_PAGE_LIMIT;
        let fetchedOk = false;
        for (const base of BINANCE_REST_BASES) {
          try {
            const rows = await fetchJson(`${base}/api/v3/klines?symbol=${map.binance}&interval=${interval}&limit=${limit}&endTime=${earliestTime - 1}`, 8000);
            if (Array.isArray(rows)) {
              fetchedOk = true;
              if (rows.length === 0) {
                historyExhausted[key] = true;
              } else {
                const parsed = rows.map((k) => ({
                  time: Number(k[0]),
                  open: Number(k[1]),
                  high: Number(k[2]),
                  low: Number(k[3]),
                  close: Number(k[4]),
                  volume: Math.round(Number(k[7]) || Number(k[5]) || 0)
                }));
                older = timeframe === '10m' ? aggregateCandles(parsed, '10m') : dedupeBars(parsed, timeframe);
                srcTag = base.includes('vision') ? 'Binance Vision' : 'Binance';
              }
              break;
            }
          } catch (_) {}
        }
        // Fallback: Coinbase Exchange historical window
        if (!fetchedOk && map.coinbase) {
          try {
            const gran = COINBASE_GRAN[timeframe] || 3600;
            const endSec = Math.floor((earliestTime - 1) / 1000);
            const startSec = Math.max(0, endSec - gran * 280);
            const url = `https://api.exchange.coinbase.com/products/${map.coinbase}/candles?granularity=${gran}&start=${new Date(startSec * 1000).toISOString()}&end=${new Date(endSec * 1000).toISOString()}`;
            const rows = await fetchJson(url, 8000);
            if (Array.isArray(rows)) {
              fetchedOk = true;
              if (rows.length === 0) {
                historyExhausted[key] = true;
              } else {
                const parsed = rows
                  .slice()
                  .reverse()
                  .map((k) => ({
                    time: Number(k[0]) * 1000,
                    low: Number(k[1]),
                    high: Number(k[2]),
                    open: Number(k[3]),
                    close: Number(k[4]),
                    volume: Math.round(Number(k[5]) * Number(k[4]) || 0)
                  }));
                older = (timeframe === '10m' || timeframe === '1M') ? aggregateCandles(parsed, timeframe) : dedupeBars(parsed, timeframe);
                srcTag = 'Coinbase';
              }
            }
          } catch (_) {}
        }
        if (!fetchedOk) {
          backfillCooldownUntil[key] = Date.now() + 2000;
          return { loaded: 0, exhausted: false };
        }
      }

      // Strictly keep bars older than earliest currently loaded timestamp
      const strictlyOlder = older.filter((b) => b.time < earliestTime);
      if (!strictlyOlder.length) {
        historyExhausted[key] = true;
        emit('candles', { symbol, timeframe, source: srcTag || candleSource[key], prependedCount: 0, exhausted: true });
        return { loaded: 0, exhausted: true };
      }

      const prevLen = existing.length;
      const merged = mergeBars(strictlyOlder, TV.data.market.candles[key], timeframe, maxBars);
      const prependedCount = Math.max(0, merged.length - prevLen);
      TV.data.market.candles[key] = merged;
      backfillCooldownUntil[key] = Date.now() + 350;
      emit('candles', {
        symbol,
        timeframe,
        source: srcTag || candleSource[key],
        prependedCount,
        earliestTime: merged[0].time,
        exhausted: Boolean(historyExhausted[key])
      });
      return { loaded: prependedCount, exhausted: Boolean(historyExhausted[key]) };
    })();

    backfillInFlight[key] = p;
    try {
      return await p;
    } finally {
      delete backfillInFlight[key];
      emit('backfill', { symbol, timeframe, active: false, exhausted: Boolean(historyExhausted[key]) });
    }
  }

  function isBackfilling(symbol, tf) {
    return Boolean(backfillInFlight[symbol + '__' + (tf || '1H')]);
  }

  function isHistoryExhausted(symbol, tf) {
    return Boolean(historyExhausted[symbol + '__' + (tf || '1H')]);
  }

  function isRealCandles(symbol, tf) {
    return Boolean(realCandlesLoaded[symbol + '__' + (tf || '1H')]);
  }

  // ---- Multi-Stream Subscription Registry ----
  function binanceStreamName(symbol, tf) {
    if (!isCryptoSymbol(symbol)) return null;
    const bin = CRYPTO_MAP[symbol].binance;
    const interval = BINANCE_INTERVAL[tf || '1H'] || '1h';
    return bin.toLowerCase() + '@kline_' + interval;
  }

  function bybitKlineTopic(symbol, tf) {
    if (!isMetalSymbol(symbol)) return null;
    const iv = BYBIT_INTERVAL[tf || '1H'] || '60';
    return `kline.${iv}.${METALS_MAP[symbol].bybit}`;
  }

  function rebuildDesiredStreams() {
    desiredBinKlines.clear();
    desiredBybitKlines.clear();

    const addPair = (symbol, timeframe) => {
      if (!symbol || !timeframe) return;
      if (isCryptoSymbol(symbol)) {
        const sn = binanceStreamName(symbol, timeframe);
        if (sn) {
          if (!desiredBinKlines.has(sn)) desiredBinKlines.set(sn, []);
          const arr = desiredBinKlines.get(sn);
          if (!arr.some((x) => x.symbol === symbol && x.timeframe === timeframe)) {
            arr.push({ symbol, timeframe, isTenMin: timeframe === '10m' });
          }
        }
      } else if (isMetalSymbol(symbol)) {
        const tp = bybitKlineTopic(symbol, timeframe);
        if (tp) {
          if (!desiredBybitKlines.has(tp)) desiredBybitKlines.set(tp, []);
          const arr = desiredBybitKlines.get(tp);
          if (!arr.some((x) => x.symbol === symbol && x.timeframe === timeframe)) {
            arr.push({ symbol, timeframe, isTenMin: timeframe === '10m' });
          }
        }
      }
    };

    if (primaryTarget) addPair(primaryTarget.symbol, primaryTarget.timeframe);
    refCounts.forEach((cnt, k) => {
      if (cnt > 0) {
        const [sym, tf] = k.split('__');
        addPair(sym, tf);
      }
    });

    const allActive = [...desiredBinKlines.keys(), ...desiredBybitKlines.keys()];
    status.activeKlineStream = allActive.join(', ') || null;
  }

  function syncBinanceSubscriptions() {
    if (!binWs || binWs.readyState !== 1) return;
    const toSub = [];
    const toUnsub = [];
    desiredBinKlines.forEach((_, sn) => {
      if (!subscribedBinKlines.has(sn)) toSub.push(sn);
    });
    subscribedBinKlines.forEach((sn) => {
      if (!desiredBinKlines.has(sn)) toUnsub.push(sn);
    });
    try {
      if (toUnsub.length) {
        binWs.send(JSON.stringify({ method: 'UNSUBSCRIBE', params: toUnsub, id: wsMsgSeq++ }));
        toUnsub.forEach((sn) => subscribedBinKlines.delete(sn));
      }
      if (toSub.length) {
        binWs.send(JSON.stringify({ method: 'SUBSCRIBE', params: toSub, id: wsMsgSeq++ }));
        toSub.forEach((sn) => subscribedBinKlines.add(sn));
      }
    } catch (_) {}
  }

  function syncBybitSubscriptions() {
    if (!bybitWs || bybitWs.readyState !== 1) return;
    const toSub = [];
    const toUnsub = [];
    desiredBybitKlines.forEach((_, tp) => {
      if (!subscribedBybitKlines.has(tp)) toSub.push(tp);
    });
    subscribedBybitKlines.forEach((tp) => {
      if (!desiredBybitKlines.has(tp)) toUnsub.push(tp);
    });
    try {
      if (toUnsub.length) {
        bybitWs.send(JSON.stringify({ op: 'unsubscribe', args: toUnsub }));
        toUnsub.forEach((tp) => subscribedBybitKlines.delete(tp));
      }
      if (toSub.length) {
        bybitWs.send(JSON.stringify({ op: 'subscribe', args: toSub }));
        toSub.forEach((tp) => subscribedBybitKlines.add(tp));
      }
    } catch (_) {}
  }

  function subscribeStream(symbol, tf) {
    if (!isLiveSymbol(symbol)) return () => {};
    const timeframe = tf || TV.store.state.timeframe || '1H';
    const k = symbol + '__' + timeframe;
    refCounts.set(k, (refCounts.get(k) || 0) + 1);
    rebuildDesiredStreams();
    syncBinanceSubscriptions();
    syncBybitSubscriptions();
    return function unsubscribe() {
      const next = (refCounts.get(k) || 1) - 1;
      if (next <= 0) refCounts.delete(k);
      else refCounts.set(k, next);
      rebuildDesiredStreams();
      syncBinanceSubscriptions();
      syncBybitSubscriptions();
    };
  }

  function setActiveStream(symbol, tf) {
    const nextTf = tf || TV.store.state.timeframe || '1H';
    primaryTarget = { symbol, timeframe: nextTf };
    rebuildDesiredStreams();
    syncBinanceSubscriptions();
    syncBybitSubscriptions();
  }

  // ---- WebSocket 1: Crypto (Binance Data Vision WS with main Binance fallback) ----
  function connectWebSocket() {
    if (typeof WebSocket === 'undefined') return;
    if (binWs) {
      try { binWs.close(); } catch (_) {}
      binWs = null;
    }
    subscribedBinKlines.clear();

    const tickerStreams = Object.values(CRYPTO_MAP).map((m) => m.binance.toLowerCase() + '@miniTicker');
    rebuildDesiredStreams();
    const klineStreams = Array.from(desiredBinKlines.keys());
    const allStreams = [...tickerStreams, ...klineStreams];
    const wsBase = BINANCE_WS_BASES[binWsIdx % BINANCE_WS_BASES.length];
    const rev = {};
    Object.keys(CRYPTO_MAP).forEach((s) => { rev[CRYPTO_MAP[s].binance] = s; });

    try {
      binWs = new WebSocket(`${wsBase}?streams=${allStreams.join('/')}`);
    } catch (_) {
      return;
    }

    binWs.onopen = () => {
      binReconnectAttempt = 0;
      klineStreams.forEach((sn) => subscribedBinKlines.add(sn));
      status.wsOpen = true;
      status.connected = true;
      status.stale = false;
      status.error = null;
      syncBinanceSubscriptions();
      refreshConnectionStatus();
    };

    binWs.onmessage = (evt) => {
      if (!TV.store.state.liveRunning) return;
      try {
        const msg = JSON.parse(evt.data);
        const d = msg && msg.data;
        if (!d) return;
        if (d.e === 'kline' && d.k) {
          const sym = rev[d.s];
          if (!sym) return;
          const nativeTf = BINANCE_REV_TF[d.k.i];
          const barRaw = {
            time: Number(d.k.t),
            open: Number(d.k.o),
            high: Number(d.k.h),
            low: Number(d.k.l),
            close: Number(d.k.c),
            volume: Number(d.k.q) || Number(d.k.v) || 0
          };
          // Deliver directly to the native timeframe AND any subscribed 10m aggregator for this symbol
          if (nativeTf) {
            applyLiveKlineBar(sym, nativeTf, barRaw, Boolean(d.k.x), 'Binance WS', false);
          }
          if (d.k.i === '5m') {
            const targets = desiredBinKlines.get(binanceStreamName(sym, '10m'));
            if (targets && targets.some((t) => t.isTenMin)) {
              applyLiveKlineBar(sym, '10m', barRaw, Boolean(d.k.x), 'Binance WS', true);
            }
          }
          return;
        }
        if (!d.s) return;
        const sym = rev[d.s];
        if (!sym) return;
        applyLivePrice(
          sym,
          Number(d.c),
          Number(d.o),
          Number(d.h),
          Number(d.l),
          Number(d.q),
          'Binance WS',
          true
        );
      } catch (_) {}
    };

    binWs.onerror = () => {
      status.wsOpen = false;
    };

    binWs.onclose = () => {
      status.wsOpen = false;
      subscribedBinKlines.clear();
      refreshConnectionStatus();
      if (binReconnectTimer) clearTimeout(binReconnectTimer);
      binReconnectAttempt = Math.min(binReconnectAttempt + 1, 5);
      // Try alternate WS host on reconnect if primary dropped
      binWsIdx = (binWsIdx + 1) % BINANCE_WS_BASES.length;
      status.reconnectCount++;
      const delayMs = Math.min(30000, Math.round(1800 * Math.pow(2, binReconnectAttempt - 1) + Math.random() * 500));
      binReconnectTimer = setTimeout(() => {
        if (TV.store.state.liveRunning) connectWebSocket();
      }, delayMs);
    };
  }

  // ---- WebSocket 2: Genuine Gold & Silver OHLCV (Bybit V5 Public Linear WS) ----
  function connectMetalsWebSocket() {
    if (typeof WebSocket === 'undefined') return;
    if (bybitWs) {
      try { bybitWs.close(); } catch (_) {}
      bybitWs = null;
    }
    if (bybitPingTimer) { clearInterval(bybitPingTimer); bybitPingTimer = null; }
    subscribedBybitKlines.clear();

    const rev = {};
    Object.keys(METALS_MAP).forEach((s) => { rev[METALS_MAP[s].bybit] = s; });

    try {
      bybitWs = new WebSocket(BYBIT_WS_URL);
    } catch (_) {
      return;
    }

    bybitWs.onopen = () => {
      bybitReconnectAttempt = 0;
      status.metalsWsOpen = true;
      status.connected = true;
      status.stale = false;
      status.error = null;
      rebuildDesiredStreams();
      const baseTopics = Object.values(METALS_MAP).map((m) => `tickers.${m.bybit}`);
      const klineTopics = Array.from(desiredBybitKlines.keys());
      try {
        bybitWs.send(JSON.stringify({ op: 'subscribe', args: [...baseTopics, ...klineTopics] }));
        klineTopics.forEach((tp) => subscribedBybitKlines.add(tp));
      } catch (_) {}
      bybitPingTimer = setInterval(() => {
        if (bybitWs && bybitWs.readyState === 1) {
          try { bybitWs.send(JSON.stringify({ op: 'ping' })); } catch (_) {}
        }
      }, 20000);
      refreshConnectionStatus();
    };

    bybitWs.onmessage = (evt) => {
      if (!TV.store.state.liveRunning) return;
      try {
        const msg = JSON.parse(evt.data);
        if (!msg || !msg.topic || !msg.data) return;

        // Live OHLCV kline bar updates: kline.<interval>.<XAUUSDT|XAGUSDT>
        if (msg.topic.startsWith('kline.')) {
          const parts = msg.topic.split('.');
          const iv = parts[1];
          const bybitSym = parts[2];
          const sym = rev[bybitSym];
          if (!sym) return;
          const nativeTf = BYBIT_REV_TF[iv];
          const label = METALS_MAP[sym].label + ' WS';
          const items = Array.isArray(msg.data) ? msg.data : [msg.data];
          items.forEach((k) => {
            const barRaw = {
              time: Number(k.start),
              open: Number(k.open),
              high: Number(k.high),
              low: Number(k.low),
              close: Number(k.close),
              volume: Number(k.turnover) || Number(k.volume) || 0
            };
            if (nativeTf) {
              applyLiveKlineBar(sym, nativeTf, barRaw, Boolean(k.confirm), label, false);
            }
            if (iv === '5') {
              const targets = desiredBybitKlines.get(bybitKlineTopic(sym, '10m'));
              if (targets && targets.some((t) => t.isTenMin)) {
                applyLiveKlineBar(sym, '10m', barRaw, Boolean(k.confirm), label, true);
              }
            }
          });
          return;
        }

        // Live 24h ticker snapshots/deltas: tickers.<XAUUSDT|XAGUSDT>
        if (msg.topic.startsWith('tickers.')) {
          const bybitSym = msg.topic.split('.')[1];
          const sym = rev[bybitSym];
          if (!sym) return;
          const d = msg.data;
          const label = METALS_MAP[sym].label + ' WS';
          const last = Number(d.lastPrice);
          const asset = TV.data.getAsset(sym);
          if (isFinite(last) && last > 0) {
            applyLivePrice(
              sym,
              last,
              d.prevPrice24h !== undefined ? Number(d.prevPrice24h) : NaN,
              d.highPrice24h !== undefined ? Number(d.highPrice24h) : NaN,
              d.lowPrice24h !== undefined ? Number(d.lowPrice24h) : NaN,
              d.turnover24h !== undefined ? Number(d.turnover24h) : NaN,
              label,
              true
            );
          } else if (asset && asset.isLive) {
            // Bybit delta frames may omit unchanged lastPrice while updating high/low/turnover
            if (d.prevPrice24h !== undefined && Number(d.prevPrice24h) > 0) {
              asset.prevClose = Number(Number(d.prevPrice24h).toFixed(asset.decimals));
              asset.change = asset.price - asset.prevClose;
              asset.changePct = asset.prevClose ? (asset.change / asset.prevClose) * 100 : 0;
            }
            if (d.highPrice24h !== undefined && Number(d.highPrice24h) > 0) asset.high24 = Number(Number(d.highPrice24h).toFixed(asset.decimals));
            if (d.lowPrice24h !== undefined && Number(d.lowPrice24h) > 0) asset.low24 = Number(Number(d.lowPrice24h).toFixed(asset.decimals));
            if (d.turnover24h !== undefined && Number(d.turnover24h) > 0) asset.vol = Math.round(Number(d.turnover24h));
            dirty = true;
          }
        }
      } catch (_) {}
    };

    bybitWs.onerror = () => {
      status.metalsWsOpen = false;
    };

    bybitWs.onclose = () => {
      status.metalsWsOpen = false;
      subscribedBybitKlines.clear();
      if (bybitPingTimer) { clearInterval(bybitPingTimer); bybitPingTimer = null; }
      refreshConnectionStatus();
      if (bybitReconnectTimer) clearTimeout(bybitReconnectTimer);
      bybitReconnectAttempt = Math.min(bybitReconnectAttempt + 1, 5);
      status.reconnectCount++;
      const delayMs = Math.min(30000, Math.round(1800 * Math.pow(2, bybitReconnectAttempt - 1) + Math.random() * 500));
      bybitReconnectTimer = setTimeout(() => {
        if (TV.store.state.liveRunning) connectMetalsWebSocket();
      }, delayMs);
    };
  }

  function getPipelineStats() {
    const lastAgo = status.lastUpdate ? Math.max(0, Date.now() - status.lastUpdate) : null;
    const stale = Boolean(lastAgo !== null && lastAgo > 20000);
    status.stale = stale;
    return {
      wsOpen: status.wsOpen,
      metalsWsOpen: status.metalsWsOpen,
      connected: status.connected,
      source: status.source,
      stale,
      lastMsgAgoMs: lastAgo,
      activeKlineStream: status.activeKlineStream,
      subscribedCryptoKlines: Array.from(subscribedBinKlines),
      subscribedMetalsKlines: Array.from(subscribedBybitKlines),
      tickerStreamCount: Object.keys(CRYPTO_MAP).length + Object.keys(METALS_MAP).length,
      cachedSeries: Object.keys(cacheMeta).length,
      reconnectCount: status.reconnectCount,
      klineBarUpdates: status.klineBarUpdates,
      lastKlineAt: status.lastKlineAt,
      lastKlineSymbol: status.lastKlineSymbol
    };
  }

  function prefetch(symbol, tf) {
    if (!isLiveSymbol(symbol)) return;
    loadCandles(symbol, tf || TV.store.state.timeframe || '1H', false);
  }

  function prefetchAllTimeframes(symbol) {
    if (!isLiveSymbol(symbol)) return;
    const tfs = Object.keys(BINANCE_INTERVAL);
    const activeTf = TV.store.state.timeframe || '1H';
    tfs.filter((t) => t !== activeTf).forEach((t, i) => {
      setTimeout(() => { loadCandles(symbol, t, false); }, 140 * (i + 1));
    });
  }

  function whenInitialReady(timeoutMs) {
    const wait = timeoutMs || 1800;
    if (!initialReadyPromise) return Promise.resolve(false);
    return Promise.race([
      initialReadyPromise,
      new Promise((resolve) => setTimeout(() => resolve(false), wait))
    ]);
  }

  function start() {
    const initSym = TV.store.state.selectedSymbol || 'BTC/USDT';
    const initTf = TV.store.state.timeframe || '1H';
    primaryTarget = { symbol: initSym, timeframe: initTf };

    // 1. Open both real-time OHLCV WebSockets & kick off priority REST loads in parallel
    connectWebSocket();
    connectMetalsWebSocket();
    const tickersP = refreshTickers();
    const activeCandlesP = loadCandles(initSym, initTf, true);
    const goldP = loadCandles('XAU/USD', '1H', true);
    const silverP = loadCandles('XAG/USD', '1H', true);

    initialReadyPromise = Promise.allSettled([tickersP, activeCandlesP, goldP, silverP]).then(() => true);

    // 2. Stagger-prefetch remaining timeframes & pairs
    activeCandlesP.finally(() => {
      prefetchAllTimeframes(initSym);
      const secondary = [...Object.keys(METALS_MAP), ...Object.keys(CRYPTO_MAP)].filter((s) => s !== initSym);
      secondary.forEach((s, idx) => {
        setTimeout(() => {
          loadCandles(s, '1H', false);
          loadCandles(s, '1D', false);
        }, 280 + idx * 140);
      });
    });

    // REST heartbeat fallback (every 8s if either WS is down, every 32s sanity sync when healthy)
    if (restPollTimer) clearInterval(restPollTimer);
    let count = 0;
    restPollTimer = setInterval(() => {
      if (!TV.store.state.liveRunning) return;
      count++;
      if (!status.wsOpen || !status.metalsWsOpen || count % 4 === 0) {
        refreshTickers();
      }
      // If active metals WS is down, keep real OHLCV candles fresh via REST polling
      if (!status.metalsWsOpen) {
        refCounts.forEach((cnt, k) => {
          if (cnt <= 0) return;
          const [s, t] = k.split('__');
          if (isMetalSymbol(s)) loadCandles(s, t, true);
        });
      }
    }, 8000);

    // Snappy throttled UI repaint pulse (~250ms) so live OHLC bars visibly tick in real time
    setInterval(() => {
      if (dirty && TV.store.state.liveRunning) {
        dirty = false;
        emit('tick', { ...status });
      }
    }, 250);
  }

  function sourceLabel() {
    if (status.wsOpen && status.metalsWsOpen) return 'Live · Binance + Bybit WS';
    switch (status.source) {
      case 'binance-ws': return 'Live · Binance WS';
      case 'bybit-ws': return 'Live · Bybit Metals WS';
      case 'binance-rest': return 'Live · Binance API';
      case 'coinbase': return 'Live · Coinbase API';
      case 'coingecko': return 'Live · CoinGecko';
      case 'fallback': return 'Offline Fallback';
      default: return 'Connecting Live…';
    }
  }

  TV.live = {
    CRYPTO_MAP,
    METALS_MAP,
    MAX_HISTORY_BY_TF,
    getMaxHistory,
    setMaxHistory,
    status,
    isCryptoSymbol,
    isMetalSymbol,
    isLiveSymbol,
    isRealCandles,
    loadCandles,
    loadOlderCandles,
    isBackfilling,
    isHistoryExhausted,
    prefetch,
    prefetchAllTimeframes,
    whenInitialReady,
    refreshTickers,
    connectWebSocket,
    connectMetalsWebSocket,
    setActiveStream,
    subscribeStream,
    getPipelineStats,
    start,
    onUpdate,
    sourceLabel
  };
})(window.TV = window.TV || {});
