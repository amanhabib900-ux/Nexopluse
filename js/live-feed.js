/* NexoPulse – Real-Time Crypto Market Feed (Binance REST+WS, Coinbase & CoinGecko fallbacks) */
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
  // Live spot gold proxy via Binance PAXGUSDT (1 PAXG = 1 troy oz physical gold)
  const GOLD_PROXY = { symbol: 'XAU/USD', binance: 'PAXGUSDT', label: 'Binance PAXG' };

  const BINANCE_INTERVAL = { '1m': '1m', '5m': '5m', '10m': '5m', '15m': '15m', '1H': '1h', '4H': '4h', '1D': '1d', '1W': '1w', '1M': '1M' };
  const COINBASE_GRAN = { '1m': 60, '5m': 300, '10m': 300, '15m': 900, '1H': 3600, '4H': 21600, '1D': 86400, '1W': 86400, '1M': 86400 };
  const TF_MS = { '1m': 60000, '5m': 300000, '10m': 600000, '15m': 900000, '1H': 3600000, '4H': 14400000, '1D': 86400000, '1W': 604800000, '1M': 2592000000 };

  function monthStartUtc(ts) {
    const d = new Date(ts);
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
  }

  function aggregateMonthly(raw) {
    const map = new Map();
    raw.forEach((c) => {
      const bucket = monthStartUtc(c.time);
      const existing = map.get(bucket);
      if (!existing) {
        map.set(bucket, { time: bucket, open: c.open, high: c.high, low: c.low, close: c.close, volume: c.volume });
      } else {
        if (c.high > existing.high) existing.high = c.high;
        if (c.low < existing.low) existing.low = c.low;
        existing.close = c.close;
        existing.volume += c.volume;
      }
    });
    return Array.from(map.values()).sort((a, b) => a.time - b.time);
  }

  // Aggregate consecutive candles into higher timeframe buckets (used for exact 10m OHLCV from 5m)
  function aggregateCandles(raw, bucketMs) {
    const map = new Map();
    raw.forEach((c) => {
      const bucket = Math.floor(c.time / bucketMs) * bucketMs;
      const existing = map.get(bucket);
      if (!existing) {
        map.set(bucket, { time: bucket, open: c.open, high: c.high, low: c.low, close: c.close, volume: c.volume });
      } else {
        if (c.high > existing.high) existing.high = c.high;
        if (c.low < existing.low) existing.low = c.low;
        existing.close = c.close;
        existing.volume += c.volume;
      }
    });
    return Array.from(map.values()).sort((a, b) => a.time - b.time);
  }

  const status = {
    connected: false,
    source: 'connecting', // 'binance-ws' | 'binance-rest' | 'coinbase' | 'coingecko' | 'fallback' | 'connecting'
    lastUpdate: null,
    error: null,
    wsOpen: false,
    stale: false,
    activeKlineStream: null,
    reconnectCount: 0
  };

  let ws = null;
  let restPollTimer = null;
  let reconnectTimer = null;
  let reconnectAttempt = 0;
  let activeKlineKey = null; // e.g. 'btcusdt@kline_1h'
  let activeKlineTarget = null; // { symbol, timeframe }
  let wsMsgSeq = 1;
  let dirty = false;
  let listeners = [];
  const CACHE_KEY = 'np_kline_cache_v1';
  const CACHE_MAX_SERIES = 24;
  let candleFetchInFlight = {};
  const realCandlesLoaded = {}; // key: sym__tf -> timestamp when fetched from live API
  const cacheMeta = {}; // key -> savedAt ms
  let initialReadyPromise = null;
  let initialSymbol = null;
  let initialTf = null;

  // Hydrate previously fetched real OHLCV candles synchronously so frame-1 renders immediately
  function hydrateCache() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      if (!raw) return;
      const store = JSON.parse(raw);
      if (!store || typeof store !== 'object') return;
      Object.keys(store).forEach((key) => {
        const entry = store[key];
        if (entry && Array.isArray(entry.rows) && entry.rows.length > 10) {
          const candles = entry.rows.map((r) => ({
            time: r[0], open: r[1], high: r[2], low: r[3], close: r[4], volume: r[5]
          }));
          TV.data.market.candles[key] = candles;
          realCandlesLoaded[key] = entry.ts || 1;
          cacheMeta[key] = entry.ts || 1;
          const [sym] = key.split('__');
          const asset = TV.data.getAsset(sym);
          const last = candles[candles.length - 1];
          if (asset && last && !asset.isLive) {
            asset.price = Number(last.close.toFixed(asset.decimals));
            asset.isLive = true;
            asset.dataSource = entry.src || 'Cached Live';
          }
        }
      });
    } catch (_) {}
  }

  let cacheSaveTimer = null;
  function persistCandleSeries(key, candles, src) {
    realCandlesLoaded[key] = Date.now();
    cacheMeta[key] = Date.now();
    if (cacheSaveTimer) clearTimeout(cacheSaveTimer);
    cacheSaveTimer = setTimeout(() => {
      try {
        const existing = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
        // Update current key with compact tuple encoding
        existing[key] = {
          ts: cacheMeta[key],
          src: src || 'Binance',
          rows: candles.slice(-180).map((c) => [c.time, c.open, c.high, c.low, c.close, c.volume])
        };
        // Evict oldest series if cache grows beyond limit
        const keys = Object.keys(existing).sort((a, b) => (existing[b].ts || 0) - (existing[a].ts || 0));
        const trimmed = {};
        keys.slice(0, CACHE_MAX_SERIES).forEach((k) => { trimmed[k] = existing[k]; });
        localStorage.setItem(CACHE_KEY, JSON.stringify(trimmed));
      } catch (_) {}
    }, 300);
  }

  hydrateCache();

  function isCryptoSymbol(symbol) {
    return Object.prototype.hasOwnProperty.call(CRYPTO_MAP, symbol);
  }

  function isLiveSymbol(symbol) {
    return isCryptoSymbol(symbol) || symbol === GOLD_PROXY.symbol;
  }

  function onUpdate(fn) {
    if (typeof fn === 'function') listeners.push(fn);
  }

  function emit(type, payload) {
    listeners.forEach((fn) => {
      try { fn(type, payload); } catch (_) {}
    });
  }

  function applyLivePrice(symbol, price, open24h, high24h, low24h, vol24h, sourceLabel) {
    const asset = TV.data.getAsset(symbol);
    if (!asset || !isFinite(price) || price <= 0) return;

    const oldPrice = asset.price;
    const dec = asset.decimals;
    asset.price = Number(price.toFixed(dec));
    if (isFinite(open24h) && open24h > 0) {
      asset.prevClose = Number(open24h.toFixed(dec));
    }
    asset.change = asset.price - asset.prevClose;
    asset.changePct = asset.prevClose ? (asset.change / asset.prevClose) * 100 : 0;
    asset.lastDir = asset.price > oldPrice ? 1 : asset.price < oldPrice ? -1 : asset.lastDir;
    if (isFinite(high24h) && high24h > 0) asset.high24 = Number(high24h.toFixed(dec));
    else if (asset.price > asset.high24) asset.high24 = asset.price;
    if (isFinite(low24h) && low24h > 0) asset.low24 = Number(low24h.toFixed(dec));
    else if (asset.price < asset.low24) asset.low24 = asset.price;
    if (isFinite(vol24h) && vol24h > 0) asset.vol = Math.round(vol24h);
    asset.isLive = true;
    asset.dataSource = sourceLabel || status.source;

    // Update latest candle across all loaded timeframes for this symbol
    const now = Date.now();
    Object.keys(TV.data.market.candles).forEach((k) => {
      if (!k.startsWith(symbol + '__')) return;
      const tf = k.split('__')[1];
      const step = TF_MS[tf] || 3600000;
      const list = TV.data.market.candles[k];
      if (!list || !list.length) return;
      const last = list[list.length - 1];
      const shouldRoll = tf === '1M'
        ? monthStartUtc(now) > monthStartUtc(last.time)
        : now >= last.time + step;
      if (shouldRoll) {
        // Roll over to a brand new candle
        const nextTime = tf === '1M'
          ? monthStartUtc(now)
          : last.time + Math.floor((now - last.time) / step) * step;
        list.push({
          time: nextTime,
          open: last.close,
          high: Math.max(last.close, asset.price),
          low: Math.min(last.close, asset.price),
          close: asset.price,
          volume: 0
        });
        if (list.length > 220) list.shift();
      } else {
        last.close = asset.price;
        if (asset.price > last.high) last.high = asset.price;
        if (asset.price < last.low) last.low = asset.price;
      }
    });

    status.connected = true;
    status.lastUpdate = Date.now();
    status.error = null;
    dirty = true;
  }

  async function fetchJson(url, timeoutMs) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const t = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs || 7000) : null;
    try {
      const res = await fetch(url, { signal: ctrl ? ctrl.signal : undefined, cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } finally {
      if (t) clearTimeout(t);
    }
  }

  // 1) Binance 24hr tickers snapshot
  async function fetchBinanceTickers() {
    const binSyms = [...Object.values(CRYPTO_MAP).map((m) => m.binance), GOLD_PROXY.binance];
    const url = 'https://api.binance.com/api/v3/ticker/24hr?symbols=' + encodeURIComponent(JSON.stringify(binSyms));
    const rows = await fetchJson(url, 6500);
    const rev = {};
    Object.keys(CRYPTO_MAP).forEach((s) => { rev[CRYPTO_MAP[s].binance] = s; });
    rows.forEach((r) => {
      if (r.symbol === GOLD_PROXY.binance) {
        applyLivePrice(GOLD_PROXY.symbol, Number(r.lastPrice), Number(r.openPrice), Number(r.highPrice), Number(r.lowPrice), Number(r.quoteVolume), GOLD_PROXY.label);
        return;
      }
      const sym = rev[r.symbol];
      if (!sym) return;
      const last = Number(r.lastPrice);
      const open = Number(r.openPrice);
      const high = Number(r.highPrice);
      const low = Number(r.lowPrice);
      const qVol = Number(r.quoteVolume); // USD-equivalent 24h volume
      applyLivePrice(sym, last, open, high, low, qVol, 'Binance');
    });
    status.source = status.wsOpen ? 'binance-ws' : 'binance-rest';
    emit('status', { ...status });
    return true;
  }

  // 2) Coinbase fallback tickers (for pairs supported by Coinbase)
  async function fetchCoinbaseTickers() {
    let okCount = 0;
    const entries = Object.entries(CRYPTO_MAP).filter(([, m]) => Boolean(m.coinbase));
    await Promise.all(entries.map(async ([sym, m]) => {
      try {
        const d = await fetchJson(`https://api.exchange.coinbase.com/products/${m.coinbase}/stats`, 6000);
        const last = Number(d.last);
        const open = Number(d.open);
        const high = Number(d.high);
        const low = Number(d.low);
        const volUsd = Number(d.volume) * last;
        if (last > 0) {
          applyLivePrice(sym, last, open, high, low, volUsd, 'Coinbase');
          okCount++;
        }
      } catch (_) {}
    }));
    if (okCount === 0) throw new Error('Coinbase unreachable');
    status.source = 'coinbase';
    emit('status', { ...status });
    return true;
  }

  // 3) CoinGecko fallback tickers
  async function fetchCoinGeckoTickers() {
    const ids = Object.values(CRYPTO_MAP).map((m) => m.coingecko).join(',');
    const url = `https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=usd&include_24hr_change=true&include_24hr_vol=true`;
    const data = await fetchJson(url, 6500);
    let ok = 0;
    Object.keys(CRYPTO_MAP).forEach((sym) => {
      const id = CRYPTO_MAP[sym].coingecko;
      const item = data[id];
      if (!item || !item.usd) return;
      const price = Number(item.usd);
      const chgPct = Number(item.usd_24h_change || 0);
      const open = price / (1 + chgPct / 100);
      applyLivePrice(sym, price, open, NaN, NaN, Number(item.usd_24h_vol || 0), 'CoinGecko');
      ok++;
    });
    if (ok === 0) throw new Error('CoinGecko empty');
    status.source = 'coingecko';
    emit('status', { ...status });
    return true;
  }

  async function refreshTickers() {
    try {
      await fetchBinanceTickers();
      return;
    } catch (_) {}
    try {
      await fetchCoinbaseTickers();
      return;
    } catch (_) {}
    try {
      await fetchCoinGeckoTickers();
      return;
    } catch (err) {
      status.connected = false;
      status.source = 'fallback';
      status.error = 'Unable to reach live crypto APIs';
      emit('status', { ...status });
    }
  }

  // Real OHLCV historical candles loader (supports stale-while-revalidate & instant cache)
  async function loadCandles(symbol, tf, force) {
    const isGoldProxy = symbol === GOLD_PROXY.symbol;
    if (!isCryptoSymbol(symbol) && !isGoldProxy) return false;
    const timeframe = tf || '1H';
    const key = symbol + '__' + timeframe;
    const loadedAt = realCandlesLoaded[key] || 0;
    const freshTtl = Math.min(Math.max(15000, (TF_MS[timeframe] || 3600000) / 4), 120000);
    if (loadedAt && !force && (Date.now() - loadedAt < freshTtl)) return true;
    if (candleFetchInFlight[key]) return candleFetchInFlight[key];

    const map = isGoldProxy ? { binance: GOLD_PROXY.binance, coinbase: null } : CRYPTO_MAP[symbol];
    const srcTag = isGoldProxy ? GOLD_PROXY.label : 'Binance';
    const p = (async () => {
      // Try Binance Klines first (richest OHLCV + exact timeframe match; 10m aggregates 2x5m candles)
      try {
        const interval = BINANCE_INTERVAL[timeframe] || '1h';
        const limit = timeframe === '10m' ? 360 : 180;
        const url = `https://api.binance.com/api/v3/klines?symbol=${map.binance}&interval=${interval}&limit=${limit}`;
        const rows = await fetchJson(url, 7000);
        if (Array.isArray(rows) && rows.length > 10) {
          let candles = rows.map((k) => ({
            time: Number(k[0]),
            open: Number(k[1]),
            high: Number(k[2]),
            low: Number(k[3]),
            close: Number(k[4]),
            volume: Math.round(Number(k[7]) || Number(k[5]) || 0)
          }));
          if (timeframe === '10m') {
            candles = aggregateCandles(candles, TF_MS['10m']).slice(-180);
          }
          TV.data.market.candles[key] = candles;
          persistCandleSeries(key, candles, srcTag);
          const last = candles[candles.length - 1];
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

      // Fallback: Coinbase Exchange candles
      if (map.coinbase) {
        try {
          const gran = COINBASE_GRAN[timeframe] || 3600;
          const url = `https://api.exchange.coinbase.com/products/${map.coinbase}/candles?granularity=${gran}`;
          const rows = await fetchJson(url, 7000);
          if (Array.isArray(rows) && rows.length > 10) {
            let candles = rows
              .slice(0, timeframe === '10m' || timeframe === '1M' ? 300 : 180)
              .reverse()
              .map((k) => ({
                time: Number(k[0]) * 1000,
                low: Number(k[1]),
                high: Number(k[2]),
                open: Number(k[3]),
                close: Number(k[4]),
                volume: Math.round(Number(k[5]) * Number(k[4]) || 0)
              }));
            if (timeframe === '10m') {
              candles = aggregateCandles(candles, TF_MS['10m']).slice(-180);
            } else if (timeframe === '1M') {
              candles = aggregateMonthly(candles).slice(-180);
            }
            TV.data.market.candles[key] = candles;
            persistCandleSeries(key, candles, 'Coinbase');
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

  function isRealCandles(symbol, tf) {
    return Boolean(realCandlesLoaded[symbol + '__' + (tf || '1H')]);
  }

  function binanceStreamName(symbol, tf) {
    if (!symbol) return null;
    const bin = symbol === GOLD_PROXY.symbol ? GOLD_PROXY.binance : (CRYPTO_MAP[symbol] && CRYPTO_MAP[symbol].binance);
    if (!bin) return null;
    const interval = BINANCE_INTERVAL[tf || '1H'] || '1h';
    return bin.toLowerCase() + '@kline_' + interval;
  }

  function applyLiveKline(symbol, timeframe, k) {
    if (!symbol || !k) return;
    const price = Number(k.c);
    if (!isFinite(price) || price <= 0) return;
    const key = symbol + '__' + timeframe;
    const list = TV.data.market.candles[key];
    const barTime = Number(k.t);
    const bar = {
      time: timeframe === '10m' ? Math.floor(barTime / TF_MS['10m']) * TF_MS['10m'] : barTime,
      open: Number(k.o),
      high: Number(k.h),
      low: Number(k.l),
      close: price,
      volume: Math.round(Number(k.q) || Number(k.v) || 0)
    };
    if (Array.isArray(list) && list.length) {
      const last = list[list.length - 1];
      if (bar.time === last.time) {
        if (timeframe === '10m') {
          last.high = Math.max(last.high, bar.high);
          last.low = Math.min(last.low, bar.low);
          last.close = bar.close;
          last.volume = Math.max(last.volume, bar.volume);
        } else {
          list[list.length - 1] = bar;
        }
      } else if (bar.time > last.time) {
        list.push(bar);
        if (list.length > 260) list.shift();
        if (k.x) persistCandleSeries(key, list, symbol === GOLD_PROXY.symbol ? GOLD_PROXY.label + ' WS' : 'Binance WS');
      }
    }
    const asset = TV.data.getAsset(symbol);
    if (asset) {
      const old = asset.price;
      asset.price = Number(price.toFixed(asset.decimals));
      asset.lastDir = asset.price > old ? 1 : asset.price < old ? -1 : asset.lastDir;
      asset.isLive = true;
      asset.dataSource = symbol === GOLD_PROXY.symbol ? GOLD_PROXY.label + ' WS' : 'Binance WS';
    }
    status.connected = true;
    status.stale = false;
    status.lastUpdate = Date.now();
    dirty = true;
  }

  function setActiveStream(symbol, tf) {
    const nextTf = tf || TV.store.state.timeframe || '1H';
    activeKlineTarget = { symbol, timeframe: nextTf };
    const nextStream = binanceStreamName(symbol, nextTf);
    if (nextStream === activeKlineKey) return;
    const prev = activeKlineKey;
    activeKlineKey = nextStream;
    status.activeKlineStream = nextStream;
    if (ws && ws.readyState === 1) {
      try {
        if (prev) ws.send(JSON.stringify({ method: 'UNSUBSCRIBE', params: [prev], id: wsMsgSeq++ }));
        if (nextStream) ws.send(JSON.stringify({ method: 'SUBSCRIBE', params: [nextStream], id: wsMsgSeq++ }));
      } catch (_) {}
    }
  }

  function getPipelineStats() {
    const cachedSeries = Object.keys(cacheMeta).length;
    const lastAgo = status.lastUpdate ? Math.max(0, Date.now() - status.lastUpdate) : null;
    const stale = Boolean(lastAgo !== null && lastAgo > 20000);
    status.stale = stale;
    return {
      wsOpen: status.wsOpen,
      connected: status.connected,
      source: status.source,
      stale,
      lastMsgAgoMs: lastAgo,
      activeKlineStream: activeKlineKey,
      tickerStreamCount: Object.keys(CRYPTO_MAP).length + 1,
      cachedSeries,
      reconnectCount: status.reconnectCount
    };
  }

  // Real-Time Multiplexed Binance WebSocket Stream (all @miniTicker + active @kline_<tf> on 1 socket)
  function connectWebSocket() {
    if (typeof WebSocket === 'undefined') return;
    if (ws) {
      try { ws.close(); } catch (_) {}
      ws = null;
    }
    const tickerStreams = [
      ...Object.values(CRYPTO_MAP).map((m) => m.binance.toLowerCase() + '@miniTicker'),
      GOLD_PROXY.binance.toLowerCase() + '@miniTicker'
    ];
    const initSym = (activeKlineTarget && activeKlineTarget.symbol) || TV.store.state.selectedSymbol || 'BTC/USDT';
    const initTf = (activeKlineTarget && activeKlineTarget.timeframe) || TV.store.state.timeframe || '1H';
    activeKlineKey = binanceStreamName(initSym, initTf);
    activeKlineTarget = { symbol: initSym, timeframe: initTf };
    status.activeKlineStream = activeKlineKey;
    const allStreams = activeKlineKey ? [...tickerStreams, activeKlineKey] : tickerStreams;
    const rev = { [GOLD_PROXY.binance]: GOLD_PROXY.symbol };
    Object.keys(CRYPTO_MAP).forEach((s) => { rev[CRYPTO_MAP[s].binance] = s; });

    try {
      ws = new WebSocket('wss://stream.binance.com:9443/stream?streams=' + allStreams.join('/'));
    } catch (_) {
      return;
    }

    ws.onopen = () => {
      reconnectAttempt = 0;
      status.wsOpen = true;
      status.connected = true;
      status.stale = false;
      status.source = 'binance-ws';
      status.error = null;
      emit('status', { ...status });
    };

    ws.onmessage = (evt) => {
      if (!TV.store.state.liveRunning) return;
      try {
        const msg = JSON.parse(evt.data);
        const d = msg && msg.data;
        if (!d) return;
        if (d.e === 'kline' && d.k) {
          const sym = rev[d.s];
          if (sym && activeKlineTarget) applyLiveKline(sym, activeKlineTarget.timeframe, d.k);
          return;
        }
        if (!d.s) return;
        const sym = rev[d.s];
        if (!sym) return;
        status.stale = false;
        applyLivePrice(
          sym,
          Number(d.c), // close / last price
          Number(d.o), // 24h open
          Number(d.h), // 24h high
          Number(d.l), // 24h low
          Number(d.q), // 24h quote volume
          sym === GOLD_PROXY.symbol ? GOLD_PROXY.label + ' WS' : 'Binance WS'
        );
      } catch (_) {}
    };

    ws.onerror = () => {
      status.wsOpen = false;
    };

    ws.onclose = () => {
      status.wsOpen = false;
      if (status.source === 'binance-ws') {
        status.source = status.connected ? 'binance-rest' : 'connecting';
        emit('status', { ...status });
      }
      if (reconnectTimer) clearTimeout(reconnectTimer);
      reconnectAttempt = Math.min(reconnectAttempt + 1, 5);
      status.reconnectCount++;
      const delayMs = Math.min(30000, Math.round(2000 * Math.pow(2, reconnectAttempt - 1) + Math.random() * 600));
      reconnectTimer = setTimeout(() => {
        if (TV.store.state.liveRunning) connectWebSocket();
      }, delayMs);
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
      setTimeout(() => { loadCandles(symbol, t, false); }, 120 * (i + 1));
    });
  }

  function whenInitialReady(timeoutMs) {
    const wait = timeoutMs || 1500;
    if (!initialReadyPromise) return Promise.resolve(false);
    return Promise.race([
      initialReadyPromise,
      new Promise((resolve) => setTimeout(() => resolve(false), wait))
    ]);
  }

  function start() {
    initialSymbol = TV.store.state.selectedSymbol || 'BTC/USDT';
    initialTf = TV.store.state.timeframe || '1H';

    // 1. Open WebSocket & kick off priority fetches immediately in parallel
    connectWebSocket();
    const tickersP = refreshTickers();
    const activeCandlesP = loadCandles(initialSymbol, initialTf, true);

    initialReadyPromise = Promise.allSettled([tickersP, activeCandlesP]).then(() => true);

    // 2. Stagger-prefetch all timeframes for the active symbol + top pairs right after boot
    activeCandlesP.finally(() => {
      prefetchAllTimeframes(initialSymbol);
      const secondary = [GOLD_PROXY.symbol, ...Object.keys(CRYPTO_MAP)].filter((s) => s !== initialSymbol);
      secondary.forEach((s, idx) => {
        setTimeout(() => {
          loadCandles(s, '1H', false);
          loadCandles(s, '1D', false);
        }, 250 + idx * 140);
      });
    });

    // REST heartbeat fallback (every 8s if WS isn't open, every 30s sanity sync if WS is open)
    if (restPollTimer) clearInterval(restPollTimer);
    let count = 0;
    restPollTimer = setInterval(() => {
      if (!TV.store.state.liveRunning) return;
      count++;
      if (!status.wsOpen || count % 4 === 0) {
        refreshTickers();
      }
    }, 8000);

    // Snappy throttled UI repaint pulse (~400ms) for immediate real-time feel
    setInterval(() => {
      if (dirty && TV.store.state.liveRunning) {
        dirty = false;
        emit('tick', { ...status });
      }
    }, 400);
  }

  function sourceLabel() {
    switch (status.source) {
      case 'binance-ws': return 'Live · Binance WS';
      case 'binance-rest': return 'Live · Binance API';
      case 'coinbase': return 'Live · Coinbase API';
      case 'coingecko': return 'Live · CoinGecko';
      case 'fallback': return 'Offline Fallback';
      default: return 'Connecting Live…';
    }
  }

  TV.live = {
    CRYPTO_MAP,
    GOLD_PROXY,
    status,
    isCryptoSymbol,
    isLiveSymbol,
    isRealCandles,
    loadCandles,
    prefetch,
    prefetchAllTimeframes,
    whenInitialReady,
    refreshTickers,
    connectWebSocket,
    setActiveStream,
    getPipelineStats,
    start,
    onUpdate,
    sourceLabel
  };
})(window.TV = window.TV || {});
