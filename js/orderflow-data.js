/* NexoPulse – Authentic Real-Time Order Flow Engine (Binance REST + Live WebSocket Depth & aggTrades) */
(function (TV) {
  const MAX_DEPTH_FRAMES = 60;
  const MAX_TRADES = 1600;

  const depthHistory = {}; // symbol -> real timestamped snapshots [{ ts, mid, bids, asks, spread, bidTotal, askTotal, maxBidWall, maxAskWall, source }]
  const tradeBuffers = {}; // symbol -> real aggTrades [{ time, price, qty, isSell, id }]
  const wsHandles = {};    // symbol -> { ws, pair }
  const wsStatus = {};     // symbol -> { connected, depthConnected, tradeCount, lastTradeTs, lastDepthTs, error }
  let streamListeners = [];

  function onStreamUpdate(fn) {
    if (typeof fn === 'function') streamListeners.push(fn);
    return () => { streamListeners = streamListeners.filter((f) => f !== fn); };
  }

  function emit(symbol, kind) {
    streamListeners.forEach((fn) => {
      try { fn(symbol, kind); } catch (_) {}
    });
  }

  function getBinancePair(symbol) {
    if (TV.live && TV.live.CRYPTO_MAP[symbol]) return TV.live.CRYPTO_MAP[symbol].binance;
    if (TV.live && TV.live.GOLD_PROXY && symbol === TV.live.GOLD_PROXY.symbol) return TV.live.GOLD_PROXY.binance;
    return null;
  }

  function ensureStatus(symbol) {
    if (!wsStatus[symbol]) {
      wsStatus[symbol] = { connected: false, depthConnected: false, tradeCount: 0, lastTradeTs: null, lastDepthTs: null, error: null };
    }
    return wsStatus[symbol];
  }

  function bucketSizeFor(price) {
    if (price >= 20000) return 25;
    if (price >= 2000) return 2.5;
    if (price >= 500) return 1.0;
    if (price >= 50) return 0.25;
    if (price >= 10) return 0.05;
    if (price >= 1) return 0.005;
    return 0.0005;
  }

  function snapPrice(price, step) {
    return Math.round(price / step) * step;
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

  function recordRealDepthFrame(symbol, rawBids, rawAsks, sourceLabel) {
    const bids = rawBids.map(([p, q]) => [Number(p), Number(q)]).filter(([p, q]) => p > 0 && q > 0);
    const asks = rawAsks.map(([p, q]) => [Number(p), Number(q)]).filter(([p, q]) => p > 0 && q > 0);
    if (!bids.length || !asks.length) return null;

    bids.sort((a, b) => b[0] - a[0]);
    asks.sort((a, b) => a[0] - b[0]);

    const mid = (bids[0][0] + asks[0][0]) / 2;
    const spread = Math.max(0, asks[0][0] - bids[0][0]);
    let bidTotal = 0, askTotal = 0;
    let maxBidWall = bids[0], maxAskWall = asks[0];
    bids.forEach((b) => { bidTotal += b[1]; if (b[1] > maxBidWall[1]) maxBidWall = b; });
    asks.forEach((a) => { askTotal += a[1]; if (a[1] > maxAskWall[1]) maxAskWall = a; });

    const frame = {
      ts: Date.now(),
      mid,
      spread,
      bids,
      asks,
      bidTotal,
      askTotal,
      imbalancePct: (bidTotal + askTotal) > 0 ? (bidTotal / (bidTotal + askTotal)) * 100 : 50,
      maxBidWall,
      maxAskWall,
      source: sourceLabel
    };

    if (!depthHistory[symbol]) depthHistory[symbol] = [];
    const list = depthHistory[symbol];
    list.push(frame);
    if (list.length > MAX_DEPTH_FRAMES) list.shift();

    const st = ensureStatus(symbol);
    st.depthConnected = true;
    st.lastDepthTs = frame.ts;
    st.error = null;
    return frame;
  }

  // Fetches 100% genuine REST order book snapshot (no fake pre-seeded history!)
  async function fetchOrderBook(symbol) {
    const binPair = getBinancePair(symbol);
    const st = ensureStatus(symbol);
    if (!binPair) {
      st.error = `Live order book is available for crypto pairs & Gold (PAXG).`;
      return { latest: null, history: [], error: st.error };
    }
    try {
      const d = await fetchJson(`https://api.binance.com/api/v3/depth?symbol=${binPair}&limit=50`, 6500);
      if (!d || !Array.isArray(d.bids) || !Array.isArray(d.asks)) throw new Error('Invalid depth response');
      const src = symbol === 'XAU/USD' ? 'Binance PAXG Live Depth' : 'Binance Live Depth';
      const latest = recordRealDepthFrame(symbol, d.bids, d.asks, src);
      return { latest, history: depthHistory[symbol] || [], error: null };
    } catch (err) {
      st.error = 'Unable to reach Binance live order book API. Check internet connection or retry.';
      const existing = depthHistory[symbol] || [];
      return { latest: existing[existing.length - 1] || null, history: existing, error: st.error };
    }
  }

  // Fetches up to 1,000 genuine recent Binance aggregate trades (zero synthetic trades!)
  async function fetchOrderFlow(symbol, barTfMinutes) {
    const binPair = getBinancePair(symbol);
    const st = ensureStatus(symbol);
    if (!binPair) {
      return { error: `Live footprint trades require a Binance-supported crypto pair or Gold (XAU/USD).` };
    }
    try {
      const rows = await fetchJson(`https://api.binance.com/api/v3/aggTrades?symbol=${binPair}&limit=1000`, 7500);
      if (!Array.isArray(rows) || !rows.length) throw new Error('Empty trade response');
      const realTrades = rows.map((r) => ({
        id: Number(r.a),
        time: Number(r.T),
        price: Number(r.p),
        qty: Number(r.q),
        isSell: Boolean(r.m) // m=true means buyer was maker -> taker SOLD aggressively (Bid hit)
      }));
      // Merge with any newer WS trades already buffered
      const existing = tradeBuffers[symbol] || [];
      const seen = new Set(realTrades.map((t) => t.id));
      existing.forEach((t) => { if (!seen.has(t.id)) realTrades.push(t); });
      realTrades.sort((a, b) => a.time - b.time);
      tradeBuffers[symbol] = realTrades.slice(-MAX_TRADES);

      st.tradeCount = tradeBuffers[symbol].length;
      st.lastTradeTs = tradeBuffers[symbol][tradeBuffers[symbol].length - 1].time;
      st.error = null;
      return buildOrderFlowFromTrades(symbol, barTfMinutes);
    } catch (err) {
      st.error = 'Unable to reach Binance live trade stream API. Please retry.';
      if (tradeBuffers[symbol] && tradeBuffers[symbol].length) {
        return buildOrderFlowFromTrades(symbol, barTfMinutes);
      }
      return { error: st.error };
    }
  }

  // Aggregates REAL buffered trades into true time-based Footprint bars, VPVR & CVD
  function buildOrderFlowFromTrades(symbol, barTfMinutes) {
    const trades = tradeBuffers[symbol] || [];
    if (!trades.length) return { error: 'Waiting for real trades from Binance…' };
    const asset = TV.data.getAsset(symbol);
    const prices = trades.map((t) => t.price);
    const minP = Math.min(...prices);
    const maxP = Math.max(...prices);
    const baseStep = bucketSizeFor(asset.price);
    const rangeStep = (maxP - minP) > 0 ? (maxP - minP) / 14 : baseStep;
    const step = Math.max(baseStep * 0.2, rangeStep);

    // True time-bucketed bars (auto-fit to span at least 4–8 bars over the fetched 1,000-trade window!)
    const totalSpanMs = Math.max(60000, trades[trades.length - 1].time - trades[0].time);
    const requestedMs = (barTfMinutes || 1) * 60000;
    const bucketMs = totalSpanMs / requestedMs > 12
      ? Math.max(requestedMs, Math.ceil(totalSpanMs / 9 / 60000) * 60000)
      : totalSpanMs / requestedMs < 3
      ? Math.max(15000, Math.floor(totalSpanMs / 6))
      : requestedMs;

    const barMap = new Map();
    const vpMap = new Map();

    trades.forEach((tr) => {
      const bKey = Math.floor(tr.time / bucketMs) * bucketMs;
      if (!barMap.has(bKey)) {
        barMap.set(bKey, { time: bKey, open: tr.price, high: tr.price, low: tr.price, close: tr.price, buyTotal: 0, sellTotal: 0, tradeCount: 0, buckets: new Map() });
      }
      const b = barMap.get(bKey);
      if (tr.price > b.high) b.high = tr.price;
      if (tr.price < b.low) b.low = tr.price;
      b.close = tr.price;
      b.tradeCount++;

      const bp = snapPrice(tr.price, step);
      if (!b.buckets.has(bp)) b.buckets.set(bp, { price: bp, bid: 0, ask: 0 });
      const cell = b.buckets.get(bp);
      if (!vpMap.has(bp)) vpMap.set(bp, { price: bp, bid: 0, ask: 0, total: 0 });
      const vpCell = vpMap.get(bp);

      if (tr.isSell) {
        cell.bid += tr.qty;
        vpCell.bid += tr.qty;
        b.sellTotal += tr.qty;
      } else {
        cell.ask += tr.qty;
        vpCell.ask += tr.qty;
        b.buyTotal += tr.qty;
      }
      vpCell.total += tr.qty;
    });

    const sortedKeys = Array.from(barMap.keys()).sort((a, b) => a - b).slice(-9);
    const bars = [];
    const cvd = [];
    let cumDelta = 0;

    sortedKeys.forEach((k, idx) => {
      const raw = barMap.get(k);
      const delta = raw.buyTotal - raw.sellTotal;
      cumDelta += delta;
      const levels = Array.from(raw.buckets.values()).sort((a, b) => b.price - a.price);
      let poc = levels[0] || null;
      levels.forEach((lv) => {
        lv.total = lv.bid + lv.ask;
        lv.imbBuy = lv.ask >= Math.max(0.0001, lv.bid * 2.6);
        lv.imbSell = lv.bid >= Math.max(0.0001, lv.ask * 2.6);
        if (poc && lv.total > poc.total) poc = lv;
      });
      bars.push({
        index: idx,
        time: raw.time,
        open: raw.open,
        high: raw.high,
        low: raw.low,
        close: raw.close,
        buyTotal: raw.buyTotal,
        sellTotal: raw.sellTotal,
        delta,
        tradeCount: raw.tradeCount,
        pocPrice: poc ? poc.price : raw.close,
        levels
      });
      cvd.push({ time: raw.time, val: cumDelta, delta });
    });

    // Authentic Volume Profile (POC, VAH, VAL covering 70% of real traded volume)
    const vpLevels = Array.from(vpMap.values()).sort((a, b) => b.price - a.price);
    const totalVpVol = vpLevels.reduce((s, v) => s + v.total, 0) || 1;
    let vpPoc = vpLevels[0] || { price: asset.price, total: 0 };
    vpLevels.forEach((v) => { if (v.total > vpPoc.total) vpPoc = v; });

    const byVol = vpLevels.slice().sort((a, b) => b.total - a.total);
    let acc = 0;
    const vaPrices = [];
    for (const lv of byVol) {
      vaPrices.push(lv.price);
      acc += lv.total;
      if (acc >= totalVpVol * 0.7) break;
    }
    const vah = vaPrices.length ? Math.max(...vaPrices) : asset.price;
    const val = vaPrices.length ? Math.min(...vaPrices) : asset.price;

    return {
      symbol,
      bars,
      bucketSec: Math.round(bucketMs / 1000),
      totalTrades: trades.length,
      vp: { levels: vpLevels, poc: vpPoc.price, vah, val, totalVol: totalVpVol },
      cvd,
      source: symbol === 'XAU/USD' ? 'Binance PAXG Live Trades' : 'Binance Live Trades',
      updatedAt: Date.now(),
      error: null
    };
  }

  // Starts a real combined WebSocket stream (live 1s order book depth + live every-trade aggTrade!)
  function startStream(symbol) {
    const binPair = getBinancePair(symbol);
    if (!binPair || typeof WebSocket === 'undefined') return;
    if (wsHandles[symbol] && wsHandles[symbol].pair === binPair) return;

    stopAllStreams(); // Keep single active high-bandwidth symbol stream for smooth performance
    const lp = binPair.toLowerCase();
    const url = `wss://stream.binance.com:9443/stream?streams=${lp}@depth20@1000ms/${lp}@aggTrade`;
    const st = ensureStatus(symbol);

    let ws;
    try { ws = new WebSocket(url); } catch (_) { return; }
    wsHandles[symbol] = { ws, pair: binPair };

    ws.onopen = () => {
      st.connected = true;
      st.error = null;
      emit(symbol, 'status');
    };

    ws.onmessage = (evt) => {
      if (!TV.store.state.liveRunning) return;
      try {
        const msg = JSON.parse(evt.data);
        const stream = msg.stream || '';
        const d = msg.data;
        if (!d) return;

        if (stream.includes('@depth20') && Array.isArray(d.bids) && Array.isArray(d.asks)) {
          const src = symbol === 'XAU/USD' ? 'Binance PAXG Live WS' : 'Binance Live WS';
          recordRealDepthFrame(symbol, d.bids, d.asks, src);
          emit(symbol, 'depth');
        } else if (stream.includes('@aggTrade')) {
          const tr = {
            id: Number(d.a),
            time: Number(d.T),
            price: Number(d.p),
            qty: Number(d.q),
            isSell: Boolean(d.m)
          };
          if (!tradeBuffers[symbol]) tradeBuffers[symbol] = [];
          const buf = tradeBuffers[symbol];
          if (!buf.length || buf[buf.length - 1].id !== tr.id) {
            buf.push(tr);
            if (buf.length > MAX_TRADES) buf.shift();
          }
          st.tradeCount = buf.length;
          st.lastTradeTs = tr.time;
          emit(symbol, 'trade');
        }
      } catch (_) {}
    };

    ws.onclose = () => {
      st.connected = false;
      delete wsHandles[symbol];
      emit(symbol, 'status');
    };

    ws.onerror = () => {
      st.connected = false;
      st.error = 'WebSocket interrupted — using REST snapshots';
      emit(symbol, 'status');
    };
  }

  function stopAllStreams() {
    Object.keys(wsHandles).forEach((sym) => {
      try { wsHandles[sym].ws.close(); } catch (_) {}
      delete wsHandles[sym];
    });
  }

  function getCachedOrderBook(symbol) {
    return depthHistory[symbol] || [];
  }

  function getCachedOrderFlow(symbol, barTfMinutes) {
    if (!tradeBuffers[symbol] || !tradeBuffers[symbol].length) return null;
    return buildOrderFlowFromTrades(symbol, barTfMinutes);
  }

  function getStatus(symbol) {
    return ensureStatus(symbol);
  }

  TV.orderflow = {
    fetchOrderBook,
    fetchOrderFlow,
    getCachedOrderBook,
    getCachedOrderFlow,
    startStream,
    stopAllStreams,
    onStreamUpdate,
    getStatus,
    MAX_DEPTH_FRAMES
  };
})(window.TV = window.TV || {});
