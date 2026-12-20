/* NexoPulse – Secure Paper Trading & Order Management Engine (No Browser Secret Storage) */
(function (TV) {
  const FEE_RATE = 0.001; // 0.10% spot simulation fee
  const DEFAULT_CASH = 25000;
  const KEY_PREFIX = 'tv_trade_acct_';

  const SUPPORTED_EXCHANGES = [
    { id: 'binance', name: 'Binance', status: 'Live Market Feed Connected', supportsReadOnly: true, liveOrderMode: 'Requires Backend Proxy' },
    { id: 'coinbase', name: 'Coinbase Advanced', status: 'Public Fallback Supported', supportsReadOnly: true, liveOrderMode: 'Requires Backend Proxy' },
    { id: 'kraken', name: 'Kraken', status: 'API Spec Ready', supportsReadOnly: true, liveOrderMode: 'Requires Backend Proxy' }
  ];

  function storageKey() {
    const uid = TV.store.state.user ? TV.store.state.user.id : 'guest';
    return KEY_PREFIX + uid;
  }

  function defaultAccount() {
    return {
      cash: DEFAULT_CASH,
      startingCash: DEFAULT_CASH,
      positions: [], // { symbol, qty, avgEntry, stopLoss, takeProfit, openedAt }
      openOrders: [], // { id, symbol, side, type, qty, limitPrice, stopLoss, takeProfit, estFee, createdAt, confirmedByUser: true }
      history: [], // { id, symbol, side, type, qty, fillPrice, fee, total, realizedPnL, status, mode, timestamp, note }
      connections: [], // { id, exchangeId, exchangeName, label, keyHint, permissions: 'Read-Only Metadata', connectedAt } — NEVER stores API secrets!
      auditLog: [
        { ts: new Date().toISOString(), event: 'Paper trading sandbox initialized ($25,000.00 virtual balance). No real funds linked.' }
      ]
    };
  }

  function loadAccount() {
    try {
      const raw = localStorage.getItem(storageKey());
      if (raw) {
        const acct = JSON.parse(raw);
        if (TV.store && TV.store.normalizeSymbol) {
          acct.positions = (acct.positions || []).map((p) => ({ ...p, symbol: TV.store.normalizeSymbol(p.symbol) }));
          acct.openOrders = (acct.openOrders || []).map((o) => ({ ...o, symbol: TV.store.normalizeSymbol(o.symbol) }));
          acct.history = (acct.history || []).map((h) => ({ ...h, symbol: TV.store.normalizeSymbol(h.symbol) }));
        }
        return acct;
      }
    } catch (_) {}
    return defaultAccount();
  }

  function saveAccount(acct) {
    try {
      localStorage.setItem(storageKey(), JSON.stringify(acct));
    } catch (_) {}
  }

  function logAudit(acct, event) {
    acct.auditLog.unshift({ ts: new Date().toISOString(), event });
    if (acct.auditLog.length > 80) acct.auditLog.length = 80;
  }

  function requireAuth() {
    if (!TV.store.state.user) {
      throw new Error('Authentication required. Please sign in before placing or managing orders.');
    }
  }

  function getPortfolioSnapshot() {
    const acct = loadAccount();
    let positionsValue = 0;
    let unrealizedPnL = 0;
    const enrichedPositions = acct.positions.map((p) => {
      const asset = TV.data.getAsset(p.symbol);
      const marketPrice = asset.price;
      const value = p.qty * marketPrice;
      const cost = p.qty * p.avgEntry;
      const pnl = value - cost;
      const pnlPct = cost > 0 ? (pnl / cost) * 100 : 0;
      positionsValue += value;
      unrealizedPnL += pnl;
      return { ...p, marketPrice, value, cost, pnl, pnlPct, decimals: asset.decimals, isLive: Boolean(asset.isLive) };
    });
    const equity = acct.cash + positionsValue;
    const totalReturn = equity - acct.startingCash;
    const totalReturnPct = acct.startingCash > 0 ? (totalReturn / acct.startingCash) * 100 : 0;
    const realizedPnL = acct.history.reduce((s, h) => s + (Number(h.realizedPnL) || 0), 0);

    return {
      ...acct,
      positions: enrichedPositions,
      positionsValue,
      unrealizedPnL,
      realizedPnL,
      equity,
      totalReturn,
      totalReturnPct
    };
  }

  // Computes order preview & safety warnings BEFORE user confirms
  function previewOrder({ symbol, side, type, qty, limitPrice, stopLoss, takeProfit }) {
    const asset = TV.data.getAsset(symbol);
    const acct = loadAccount();
    const numQty = Number(qty) || 0;
    const marketPrice = asset.price;
    const execPrice = type === 'limit' ? Number(limitPrice) || 0 : marketPrice;
    const notional = numQty * execPrice;
    const fee = notional * FEE_RATE;
    const totalBuyCost = notional + fee;
    const pos = acct.positions.find((p) => p.symbol === symbol);
    const ownedQty = pos ? pos.qty : 0;
    const warnings = [];
    const errors = [];

    if (numQty <= 0) errors.push('Enter a quantity greater than 0.');
    if (type === 'limit' && execPrice <= 0) errors.push('Enter a valid Limit Price greater than 0.');

    if (side === 'BUY') {
      if (totalBuyCost > acct.cash) {
        errors.push(`Insufficient virtual balance. Need ${TV.data.formatCurrency(totalBuyCost)} (available: ${TV.data.formatCurrency(acct.cash)}).`);
      }
      if (notional > acct.cash * 0.25 && numQty > 0) {
        warnings.push(`Order uses ${((notional / (acct.cash || 1)) * 100).toFixed(1)}% of available cash — consider smaller position sizing.`);
      }
      if (!stopLoss) {
        warnings.push('No Stop Loss set. Adding a stop loss helps define your maximum downside before entering.');
      } else if (Number(stopLoss) >= execPrice) {
        errors.push('For a BUY order, Stop Loss must be below the entry price.');
      }
      if (takeProfit && Number(takeProfit) <= execPrice) {
        errors.push('For a BUY order, Take Profit must be above the entry price.');
      }
    } else {
      if (numQty > ownedQty + 1e-9) {
        errors.push(`Insufficient ${symbol} holdings to sell. Owned: ${ownedQty.toFixed(6)} ${asset.unit}.`);
      }
    }

    if (type === 'limit' && execPrice > 0) {
      const diffPct = ((execPrice - marketPrice) / marketPrice) * 100;
      if (Math.abs(diffPct) > 15) {
        warnings.push(`Limit price is ${Math.abs(diffPct).toFixed(1)}% away from the live market price.`);
      }
    }
    if (!asset.isLive) {
      warnings.push(`${symbol} is currently on simulated demo pricing (non-crypto).`);
    }

    return {
      symbol,
      assetName: asset.name,
      unit: asset.unit,
      decimals: asset.decimals,
      isLive: Boolean(asset.isLive),
      dataSource: asset.dataSource || (asset.isLive ? 'Binance' : 'SIM'),
      side,
      type,
      qty: numQty,
      marketPrice,
      execPrice,
      notional,
      fee,
      total: side === 'BUY' ? totalBuyCost : Math.max(0, notional - fee),
      stopLoss: stopLoss ? Number(stopLoss) : null,
      takeProfit: takeProfit ? Number(takeProfit) : null,
      availableCash: acct.cash,
      ownedQty,
      warnings,
      errors
    };
  }

  function rejectRealMoney(actionLabel) {
    const err = new Error(`403 REAL_MONEY_DISABLED: ${actionLabel || 'Real-money operation'} is disabled. NexoPulse operates strictly in Demo / Virtual mode.`);
    err.status = 403;
    err.code = 'REAL_MONEY_DISABLED';
    return err;
  }

  function addDemoFunds(amount, note) {
    requireAuth();
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      throw new Error('Enter a valid positive amount of Demo / Virtual funds (greater than 0).');
    }
    const acct = loadAccount();
    acct.cash += num;
    acct.startingCash += num;
    const entryId = 'DEMO-' + Date.now().toString().slice(-6) + '-' + Math.floor(Math.random() * 90 + 10);
    const entry = {
      id: entryId,
      symbol: 'USD (DEMO)',
      side: 'DEPOSIT',
      type: 'demo-funds',
      qty: num,
      fillPrice: 1,
      fee: 0,
      total: num,
      realizedPnL: 0,
      status: 'CREDITED',
      mode: 'DEMO / VIRTUAL',
      timestamp: new Date().toISOString(),
      note: (note || 'Custom virtual demo funds added — NOT REAL MONEY').trim()
    };
    acct.history.unshift(entry);
    logAudit(acct, `Added ${TV.data.formatCurrency(num)} DEMO / VIRTUAL funds (${entryId}). No real money or payment gateway touched.`);
    saveAccount(acct);
    return { entry, cash: acct.cash, startingCash: acct.startingCash };
  }

  // Strictly requires explicit user confirmation flag (`confirmed === true`) and blocks live mode
  function placeOrder(params, confirmed) {
    requireAuth();
    if (params && params.mode === 'live') {
      throw rejectRealMoney('Live real-money order');
    }
    if (confirmed !== true) {
      throw new Error('Order blocked: explicit manual user confirmation is required for every trade.');
    }
    const pv = previewOrder(params);
    if (pv.errors.length) {
      throw new Error(pv.errors[0]);
    }
    const acct = loadAccount();
    const orderId = 'ORD-' + Date.now().toString().slice(-6) + '-' + Math.floor(Math.random() * 90 + 10);

    if (pv.type === 'limit') {
      // Reserve funds/qty check; limit order stays open until cancelled or touched
      const shouldReserve = pv.side === 'BUY' ? pv.total : 0;
      if (pv.side === 'BUY') acct.cash -= shouldReserve;
      acct.openOrders.unshift({
        id: orderId,
        symbol: pv.symbol,
        side: pv.side,
        type: 'limit',
        qty: pv.qty,
        limitPrice: pv.execPrice,
        stopLoss: pv.stopLoss,
        takeProfit: pv.takeProfit,
        estFee: pv.fee,
        reservedCash: shouldReserve,
        confirmedByUser: true,
        status: 'OPEN',
        createdAt: new Date().toISOString()
      });
      logAudit(acct, `User confirmed LIMIT ${pv.side} ${pv.qty} ${pv.symbol} @ ${TV.data.formatPrice(pv.execPrice, pv.decimals)} (${orderId})`);
      saveAccount(acct);
      return { orderId, status: 'OPEN' };
    }

    // Immediate Market Fill (Paper Trading)
    const fillResult = executeFill(acct, {
      id: orderId,
      symbol: pv.symbol,
      side: pv.side,
      type: 'market',
      qty: pv.qty,
      fillPrice: pv.marketPrice,
      stopLoss: pv.stopLoss,
      takeProfit: pv.takeProfit,
      note: 'User-confirmed market paper trade'
    });
    saveAccount(acct);
    return fillResult;
  }

  function executeFill(acct, { id, symbol, side, type, qty, fillPrice, stopLoss, takeProfit, note, preReservedCash }) {
    const asset = TV.data.getAsset(symbol);
    const notional = qty * fillPrice;
    const fee = notional * FEE_RATE;
    let realizedPnL = 0;

    if (side === 'BUY') {
      const totalCost = notional + fee;
      if (preReservedCash) {
        const diff = preReservedCash - totalCost;
        acct.cash += diff; // refund any difference if filled better
      } else {
        acct.cash = Math.max(0, acct.cash - totalCost);
      }
      const existing = acct.positions.find((p) => p.symbol === symbol);
      if (existing) {
        const newQty = existing.qty + qty;
        existing.avgEntry = (existing.avgEntry * existing.qty + fillPrice * qty) / newQty;
        existing.qty = newQty;
        if (stopLoss) existing.stopLoss = stopLoss;
        if (takeProfit) existing.takeProfit = takeProfit;
      } else {
        acct.positions.push({
          symbol,
          qty,
          avgEntry: fillPrice,
          stopLoss: stopLoss || null,
          takeProfit: takeProfit || null,
          openedAt: new Date().toISOString()
        });
      }
    } else {
      const existing = acct.positions.find((p) => p.symbol === symbol);
      if (!existing || existing.qty + 1e-9 < qty) {
        throw new Error(`Insufficient ${symbol} position to execute SELL.`);
      }
      const sellQty = Math.min(qty, existing.qty);
      const costBasis = sellQty * existing.avgEntry;
      const proceeds = sellQty * fillPrice - fee;
      realizedPnL = proceeds - costBasis;
      acct.cash += proceeds;
      existing.qty -= sellQty;
      if (existing.qty <= 1e-8) {
        acct.positions = acct.positions.filter((p) => p.symbol !== symbol);
      }
    }

    const entry = {
      id,
      symbol,
      side,
      type,
      qty,
      fillPrice: Number(fillPrice.toFixed(asset.decimals)),
      fee: Number(fee.toFixed(2)),
      total: Number((notional + (side === 'BUY' ? fee : -fee)).toFixed(2)),
      realizedPnL: Number(realizedPnL.toFixed(2)),
      status: 'FILLED',
      mode: 'DEMO / VIRTUAL',
      timestamp: new Date().toISOString(),
      note: note || ''
    };
    acct.history.unshift(entry);
    logAudit(acct, `FILLED ${side} ${qty} ${symbol} @ ${TV.data.formatPrice(fillPrice, asset.decimals)} (${id})${side === 'SELL' ? ` · P&L ${TV.data.formatCurrency(realizedPnL)}` : ''}`);
    return entry;
  }

  function cancelOrder(orderId) {
    requireAuth();
    const acct = loadAccount();
    const ord = acct.openOrders.find((o) => o.id === orderId);
    if (!ord) return;
    if (ord.reservedCash) acct.cash += ord.reservedCash;
    acct.openOrders = acct.openOrders.filter((o) => o.id !== orderId);
    acct.history.unshift({
      id: ord.id,
      symbol: ord.symbol,
      side: ord.side,
      type: ord.type,
      qty: ord.qty,
      fillPrice: ord.limitPrice,
      fee: 0,
      total: ord.qty * ord.limitPrice,
      realizedPnL: 0,
      status: 'CANCELLED',
      mode: 'DEMO / VIRTUAL',
      timestamp: new Date().toISOString(),
      note: 'Cancelled by user'
    });
    logAudit(acct, `Cancelled open order ${ord.id} (${ord.side} ${ord.qty} ${ord.symbol})`);
    saveAccount(acct);
  }

  // Called on live ticks ONLY to process orders that the user ALREADY explicitly confirmed
  function checkConfirmedOrders() {
    if (!TV.store.state.user) return [];
    const acct = loadAccount();
    const events = [];
    let changed = false;

    // Check previously confirmed open Limit orders
    const remainingOrders = [];
    for (const ord of acct.openOrders) {
      if (!ord.confirmedByUser) { remainingOrders.push(ord); continue; }
      const asset = TV.data.getAsset(ord.symbol);
      const hit = (ord.side === 'BUY' && asset.price <= ord.limitPrice) ||
                  (ord.side === 'SELL' && asset.price >= ord.limitPrice);
      if (hit) {
        try {
          executeFill(acct, {
            id: ord.id,
            symbol: ord.symbol,
            side: ord.side,
            type: 'limit',
            qty: ord.qty,
            fillPrice: ord.limitPrice,
            stopLoss: ord.stopLoss,
            takeProfit: ord.takeProfit,
            note: 'Confirmed Limit order filled at target',
            preReservedCash: ord.reservedCash
          });
          events.push(`Limit ${ord.side} filled: ${ord.qty} ${ord.symbol} @ ${TV.data.formatPrice(ord.limitPrice, asset.decimals)}`);
          changed = true;
        } catch (_) {
          remainingOrders.push(ord);
        }
      } else {
        remainingOrders.push(ord);
      }
    }
    acct.openOrders = remainingOrders;

    // Check user-configured protective Stop Loss / Take Profit on open positions
    for (const pos of acct.positions.slice()) {
      const asset = TV.data.getAsset(pos.symbol);
      if (pos.stopLoss && asset.price <= pos.stopLoss) {
        executeFill(acct, {
          id: 'SL-' + Date.now().toString().slice(-5),
          symbol: pos.symbol,
          side: 'SELL',
          type: 'stop-loss',
          qty: pos.qty,
          fillPrice: asset.price,
          note: 'Protective Stop Loss triggered (set by user)'
        });
        events.push(`Stop Loss triggered: Sold ${pos.qty} ${pos.symbol} @ ${TV.data.formatPrice(asset.price, asset.decimals)}`);
        changed = true;
      } else if (pos.takeProfit && asset.price >= pos.takeProfit) {
        executeFill(acct, {
          id: 'TP-' + Date.now().toString().slice(-5),
          symbol: pos.symbol,
          side: 'SELL',
          type: 'take-profit',
          qty: pos.qty,
          fillPrice: asset.price,
          note: 'Take Profit triggered (set by user)'
        });
        events.push(`Take Profit hit: Sold ${pos.qty} ${pos.symbol} @ ${TV.data.formatPrice(asset.price, asset.decimals)}`);
        changed = true;
      }
    }

    if (changed) saveAccount(acct);
    return events;
  }

  // Safely registers ONLY read-only metadata (explicitly rejects secret keys!)
  function addExchangeMetadata({ exchangeId, label, publicKeyHint }) {
    requireAuth();
    const ex = SUPPORTED_EXCHANGES.find((e) => e.id === exchangeId);
    if (!ex) throw new Error('Unsupported exchange.');
    const acct = loadAccount();
    const hint = (publicKeyHint || '').trim();
    const masked = hint.length >= 6 ? hint.slice(0, 4) + '••••' + hint.slice(-4) : (hint ? '••••' : 'Demo Profile');
    const conn = {
      id: 'EX-' + Date.now().toString().slice(-5),
      exchangeId: ex.id,
      exchangeName: ex.name,
      label: (label || ex.name + ' Read-Only').trim(),
      keyHint: masked,
      permissions: 'Read-Only Metadata (No Secret Stored)',
      connectedAt: new Date().toISOString()
    };
    acct.connections.unshift(conn);
    logAudit(acct, `Saved read-only exchange connection profile: ${ex.name} (${conn.label}) — no secret key stored in browser.`);
    saveAccount(acct);
    return conn;
  }

  function removeExchangeMetadata(id) {
    requireAuth();
    const acct = loadAccount();
    const found = acct.connections.find((c) => c.id === id);
    acct.connections = acct.connections.filter((c) => c.id !== id);
    if (found) logAudit(acct, `Removed exchange profile: ${found.exchangeName} (${found.label})`);
    saveAccount(acct);
  }

  function resetPaperAccount() {
    requireAuth();
    const fresh = defaultAccount();
    logAudit(fresh, 'Paper trading account reset to $25,000.00 by user.');
    saveAccount(fresh);
    return fresh;
  }

  function exportOrdersCsv() {
    const acct = loadAccount();
    const rows = [['Timestamp', 'OrderID', 'Symbol', 'Side', 'Type', 'Qty', 'FillPrice', 'Fee', 'Total', 'RealizedPnL', 'Status', 'Mode', 'Note']];
    acct.history.forEach((h) => {
      rows.push([h.timestamp, h.id, h.symbol, h.side, h.type, h.qty, h.fillPrice, h.fee, h.total, h.realizedPnL, h.status, h.mode, (h.note || '').replace(/"/g, '""')]);
    });
    const csv = rows.map((r) => r.map((v) => `"${v}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'nexopulse-demo-orders.csv';
    a.click();
  }

  TV.trading = {
    FEE_RATE,
    REAL_MONEY_DISABLED: true,
    SUPPORTED_EXCHANGES,
    getPortfolioSnapshot,
    previewOrder,
    placeOrder,
    addDemoFunds,
    rejectRealMoney,
    cancelOrder,
    checkConfirmedOrders,
    addExchangeMetadata,
    removeExchangeMetadata,
    resetPaperAccount,
    exportOrdersCsv
  };
})(window.TV = window.TV || {});
