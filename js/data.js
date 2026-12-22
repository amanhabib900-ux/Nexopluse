/* NexoPulse – Market Data Engine, News, Economic Calendar & Learning Content */
(function (TV) {
  const ASSETS = [
    // Stocks
    { symbol: 'AAPL', name: 'Apple Inc.', category: 'stocks', price: 229.45, prevClose: 226.10, vol: 54200000, decimals: 2, volFactor: 0.011, drift: 0.0005, unit: 'shares' },
    { symbol: 'NVDA', name: 'NVIDIA Corp.', category: 'stocks', price: 138.72, prevClose: 132.85, vol: 89400000, decimals: 2, volFactor: 0.022, drift: 0.0012, unit: 'shares' },
    { symbol: 'MSFT', name: 'Microsoft Corp.', category: 'stocks', price: 446.18, prevClose: 442.30, vol: 23800000, decimals: 2, volFactor: 0.010, drift: 0.0004, unit: 'shares' },
    { symbol: 'TSLA', name: 'Tesla Inc.', category: 'stocks', price: 268.40, prevClose: 274.90, vol: 76100000, decimals: 2, volFactor: 0.025, drift: -0.0005, unit: 'shares' },
    { symbol: 'AMZN', name: 'Amazon.com Inc.', category: 'stocks', price: 211.30, prevClose: 207.80, vol: 41200000, decimals: 2, volFactor: 0.014, drift: 0.0006, unit: 'shares' },
    { symbol: 'SPY', name: 'SPDR S&P 500 ETF', category: 'stocks', price: 594.80, prevClose: 591.20, vol: 61500000, decimals: 2, volFactor: 0.007, drift: 0.0003, unit: 'shares' },
    // Forex
    { symbol: 'EUR/USD', name: 'Euro / US Dollar', category: 'forex', price: 1.0842, prevClose: 1.0815, vol: 124000000, decimals: 4, volFactor: 0.0032, drift: 0.0001, unit: 'units' },
    { symbol: 'GBP/USD', name: 'British Pound / USD', category: 'forex', price: 1.2935, prevClose: 1.2968, vol: 88300000, decimals: 4, volFactor: 0.0038, drift: -0.0001, unit: 'units' },
    { symbol: 'USD/JPY', name: 'US Dollar / Japanese Yen', category: 'forex', price: 151.64, prevClose: 150.92, vol: 97600000, decimals: 2, volFactor: 0.0042, drift: 0.0002, unit: 'units' },
    { symbol: 'AUD/USD', name: 'Australian Dollar / USD', category: 'forex', price: 0.6628, prevClose: 0.6601, vol: 52400000, decimals: 4, volFactor: 0.0040, drift: 0.0001, unit: 'units' },
    // Crypto — single canonical pair naming (matches live Binance USDT pairs)
    { symbol: 'BTC/USDT', name: 'Bitcoin', category: 'crypto', price: 47200.00, prevClose: 45400.00, vol: 38200000000, decimals: 2, volFactor: 0.021, drift: 0.0010, unit: 'BTC' },
    { symbol: 'ETH/USDT', name: 'Ethereum', category: 'crypto', price: 1565.00, prevClose: 1530.00, vol: 16800000000, decimals: 2, volFactor: 0.024, drift: 0.0008, unit: 'ETH' },
    { symbol: 'SOL/USDT', name: 'Solana', category: 'crypto', price: 60.30, prevClose: 59.10, vol: 6400000000, decimals: 2, volFactor: 0.030, drift: -0.0004, unit: 'SOL' },
    { symbol: 'BNB/USDT', name: 'BNB', category: 'crypto', price: 455.30, prevClose: 448.00, vol: 2150000000, decimals: 2, volFactor: 0.018, drift: 0.0005, unit: 'BNB' },
    { symbol: 'XRP/USDT', name: 'XRP', category: 'crypto', price: 0.7971, prevClose: 0.7810, vol: 4100000000, decimals: 4, volFactor: 0.028, drift: 0.0006, unit: 'XRP' },
    { symbol: 'DOGE/USDT', name: 'Dogecoin', category: 'crypto', price: 0.0503, prevClose: 0.0491, vol: 2800000000, decimals: 4, volFactor: 0.034, drift: 0.0004, unit: 'DOGE' },
    { symbol: 'ADA/USDT', name: 'Cardano', category: 'crypto', price: 0.1341, prevClose: 0.1312, vol: 1450000000, decimals: 4, volFactor: 0.029, drift: 0.0003, unit: 'ADA' },
    { symbol: 'AVAX/USDT', name: 'Avalanche', category: 'crypto', price: 6.13, prevClose: 5.98, vol: 980000000, decimals: 2, volFactor: 0.031, drift: 0.0004, unit: 'AVAX' },
    // Commodities (Gold XAU/USD & Silver XAG/USD live OHLCV via Bybit V5 Public Linear WS/REST)
    { symbol: 'XAU/USD', name: 'Gold Spot', category: 'commodities', price: 3591.34, prevClose: 3591.34, vol: 0, decimals: 2, minTick: 0.01, volFactor: 0.0075, drift: 0.0004, unit: 'oz' },
    { symbol: 'XAG/USD', name: 'Silver Spot', category: 'commodities', price: 41.046, prevClose: 41.046, vol: 0, decimals: 3, minTick: 0.005, volFactor: 0.013, drift: 0.0005, unit: 'oz' },
    { symbol: 'WTI', name: 'Crude Oil WTI', category: 'commodities', price: 71.45, prevClose: 72.88, vol: 31400000, decimals: 2, volFactor: 0.016, drift: -0.0004, unit: 'bbl' },
    { symbol: 'NG', name: 'Natural Gas', category: 'commodities', price: 3.142, prevClose: 3.068, vol: 14700000, decimals: 3, volFactor: 0.025, drift: 0.0003, unit: 'MMBtu' }
  ];

  // Deterministic PRNG for consistent OHLCV histories
  function seededRandom(seed) {
    let s = seed % 2147483647;
    if (s <= 0) s += 2147483646;
    return function () {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  function hashStr(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
  }

  const TF_MINUTES = { '1m': 1, '5m': 5, '10m': 10, '15m': 15, '1H': 60, '4H': 240, '1D': 1440, '1W': 10080, '1M': 43200 };
  const TF_VOL_MULT = { '1m': 0.12, '5m': 0.22, '10m': 0.29, '15m': 0.35, '1H': 0.65, '4H': 1.0, '1D': 1.55, '1W': 2.6, '1M': 4.8 };

  function generateHistory(asset, timeframe, count) {
    const n = count || 180;
    const tfMin = TF_MINUTES[timeframe] || 60;
    const stepMs = tfMin * 60 * 1000;
    const now = Date.now();
    const rand = seededRandom(hashStr(asset.symbol + '_' + timeframe));
    const sigma = asset.volFactor * (TF_VOL_MULT[timeframe] || 1);

    // Generate raw normalized series ending at asset.price
    const closes = new Array(n);
    let val = 1;
    const waveFreq1 = 0.045 + rand() * 0.03;
    const waveFreq2 = 0.13 + rand() * 0.05;
    const phase = rand() * Math.PI * 2;
    for (let i = 0; i < n; i++) {
      const shock = (rand() - 0.5) * 2 * sigma;
      const cycle = Math.sin(i * waveFreq1 + phase) * sigma * 0.38 + Math.cos(i * waveFreq2) * sigma * 0.18;
      val = val * (1 + asset.drift * 0.6 + shock + cycle * 0.5);
      if (val < 0.25) val = 0.25;
      closes[i] = val;
    }

    const scale = asset.price / closes[n - 1];
    const candles = [];
    for (let i = 0; i < n; i++) {
      const close = closes[i] * scale;
      const prev = i > 0 ? closes[i - 1] * scale : close * (1 + (rand() - 0.5) * sigma * 0.4);
      const open = prev;
      const bodyMax = Math.max(open, close);
      const bodyMin = Math.min(open, close);
      const wickUp = Math.abs(rand() * rand()) * sigma * close * 1.45;
      const wickDn = Math.abs(rand() * rand()) * sigma * close * 1.45;
      const high = bodyMax + wickUp;
      const low = Math.max(0.0001, bodyMin - wickDn);
      const baseVol = (asset.vol / 100) * (0.55 + rand() * 0.9);
      const moveBoost = 1 + Math.min(3.5, Math.abs(close - open) / (sigma * close + 1e-9));
      const volume = Math.round(baseVol * moveBoost * (rand() > 0.93 ? 2.15 : 1));
      candles.push({
        time: now - (n - 1 - i) * stepMs,
        open: Number(open.toFixed(asset.decimals + 1)),
        high: Number(high.toFixed(asset.decimals + 1)),
        low: Number(low.toFixed(asset.decimals + 1)),
        close: Number(close.toFixed(asset.decimals + 1)),
        volume
      });
    }
    return candles;
  }

  // Live Market Registry
  const market = {
    assets: ASSETS.map((a) => ({
      ...a,
      change: a.price - a.prevClose,
      changePct: ((a.price - a.prevClose) / a.prevClose) * 100,
      lastDir: 0,
      high24: Number((a.price * (1 + a.volFactor * 1.1)).toFixed(a.decimals)),
      low24: Number((a.price * (1 - a.volFactor * 1.0)).toFixed(a.decimals))
    })),
    candles: {} // key: `${symbol}__${tf}`
  };

  function getAsset(symbol) {
    return market.assets.find((a) => a.symbol === symbol) || market.assets[0];
  }

  function getCandles(symbol, tf) {
    const timeframe = tf || '1H';
    const key = symbol + '__' + timeframe;
    if (!market.candles[key]) {
      // Never synthesize fake PRNG sine-wave candles for live exchange-fed Crypto, Gold, or Silver
      if (TV.live && TV.live.isLiveSymbol && TV.live.isLiveSymbol(symbol)) {
        return [];
      }
      market.candles[key] = generateHistory(getAsset(symbol), timeframe, 180);
    }
    return market.candles[key];
  }

  function tickMarket() {
    const updated = [];
    for (const a of market.assets) {
      // Never overwrite real exchange-fed live assets (Crypto, Gold, Silver) with simulated random ticks
      if (a.isLive) continue;
      if (TV.live && TV.live.isLiveSymbol && TV.live.isLiveSymbol(a.symbol)) continue;
      const rand = Math.random();
      if (rand > 0.72) continue; // natural staggered ticks
      const move = (Math.random() - 0.495) * a.volFactor * 0.22;
      const oldPrice = a.price;
      const next = Math.max(0.0001, a.price * (1 + move));
      a.price = Number(next.toFixed(a.decimals));
      a.change = a.price - a.prevClose;
      a.changePct = (a.change / a.prevClose) * 100;
      a.lastDir = a.price > oldPrice ? 1 : a.price < oldPrice ? -1 : 0;
      a.vol += Math.round(Math.abs(move) * a.vol * 0.08 + Math.random() * 12000);
      if (a.price > a.high24) a.high24 = a.price;
      if (a.price < a.low24) a.low24 = a.price;

      // Update active candles across loaded timeframes
      Object.keys(market.candles).forEach((k) => {
        if (k.startsWith(a.symbol + '__')) {
          const list = market.candles[k];
          const last = list[list.length - 1];
          if (last) {
            last.close = a.price;
            if (a.price > last.high) last.high = a.price;
            if (a.price < last.low) last.low = a.price;
            last.volume += Math.round(Math.random() * (a.vol / 4500));
          }
        }
      });
      updated.push(a.symbol);
    }
    return updated;
  }

  function formatPrice(val, symbolOrDec) {
    if (val === null || val === undefined || isNaN(val)) return '—';
    let dec = 2;
    if (typeof symbolOrDec === 'number') dec = symbolOrDec;
    else if (symbolOrDec) dec = getAsset(symbolOrDec).decimals;
    return Number(val).toLocaleString('en-US', {
      minimumFractionDigits: dec,
      maximumFractionDigits: dec
    });
  }

  function formatCompact(num) {
    if (num === null || num === undefined || isNaN(num)) return '—';
    const abs = Math.abs(num);
    if (abs >= 1e12) return (num / 1e12).toFixed(2) + 'T';
    if (abs >= 1e9) return (num / 1e9).toFixed(2) + 'B';
    if (abs >= 1e6) return (num / 1e6).toFixed(2) + 'M';
    if (abs >= 1e3) return (num / 1e3).toFixed(1) + 'K';
    return num.toFixed(0);
  }

  function formatCurrency(val, sym) {
    const s = sym || '$';
    const sign = val < 0 ? '-' : '';
    return sign + s + Math.abs(Number(val || 0)).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  // Economic Calendar Data (Relative to today so dates are always fresh)
  function relDate(daysOffset, hourUtc, minUtc) {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() + daysOffset);
    d.setUTCHours(hourUtc, minUtc || 0, 0, 0);
    return d.toISOString();
  }

  const ECONOMIC_EVENTS = [
    { id: 'ec1', title: 'FOMC Interest Rate Decision', region: 'USD', flag: '🇺🇸', category: 'forex', impact: 'high', datetime: relDate(1, 19, 0), forecast: '4.25%', previous: '4.50%', actual: 'Pending', note: 'Primary catalyst for USD pairs, gold (XAU/USD), Treasury yields, and growth equities. Watch the dot plot and press conference tone.' },
    { id: 'ec2', title: 'US Consumer Price Index (CPI YoY)', region: 'USD', flag: '🇺🇸', category: 'stocks', impact: 'high', datetime: relDate(0, 13, 30), forecast: '2.7%', previous: '2.6%', actual: '2.7%', note: 'Headline inflation reading directly shifts Federal Reserve rate-cut expectations and equity index volatility.' },
    { id: 'ec3', title: 'Non-Farm Payrolls (NFP)', region: 'USD', flag: '🇺🇸', category: 'forex', impact: 'high', datetime: relDate(3, 13, 30), forecast: '195K', previous: '212K', actual: 'Pending', note: 'Measures US monthly job creation. Large surprises often trigger sharp whipsaws in EUR/USD, USD/JPY, and XAU/USD.' },
    { id: 'ec4', title: 'ECB Monetary Policy Statement', region: 'EUR', flag: '🇪🇺', category: 'forex', impact: 'high', datetime: relDate(2, 13, 15), forecast: '3.00%', previous: '3.25%', actual: 'Pending', note: 'Key driver for EUR/USD and European equity indices. Traders watch forward guidance on inflation convergence.' },
    { id: 'ec5', title: 'EIA Crude Oil Inventories', region: 'USD', flag: '🇺🇸', category: 'commodities', impact: 'medium', datetime: relDate(0, 15, 30), forecast: '-1.4M', previous: '-2.1M', actual: '-1.9M', note: 'Weekly change in commercial US crude barrels. Bigger draws tend to support WTI crude oil prices short term.' },
    { id: 'ec6', title: 'UK Consumer Price Index (YoY)', region: 'GBP', flag: '🇬🇧', category: 'forex', impact: 'high', datetime: relDate(2, 7, 0), forecast: '2.4%', previous: '2.3%', actual: 'Pending', note: 'Influences Bank of England rate path expectations and typically increases GBP/USD intraday spreads.' },
    { id: 'ec7', title: 'Global BTC/USDT Spot ETF Net Flows', region: 'GLB', flag: '🌐', category: 'crypto', impact: 'medium', datetime: relDate(0, 21, 0), forecast: '+$320M', previous: '+$410M', actual: '+$285M', note: 'Institutional inflow/outflow trends provide context for BTC/USDT and broader crypto market sentiment.' },
    { id: 'ec8', title: 'ISM Manufacturing PMI', region: 'USD', flag: '🇺🇸', category: 'stocks', impact: 'medium', datetime: relDate(4, 15, 0), forecast: '49.2', previous: '48.4', actual: 'Pending', note: 'Readings above 50 indicate expansion. Sensitive for industrial stocks, copper, and crude oil demand expectations.' },
    { id: 'ec9', title: 'Bank of Japan Policy Rate', region: 'JPY', flag: '🇯🇵', category: 'forex', impact: 'high', datetime: relDate(5, 3, 0), forecast: '0.25%', previous: '0.25%', actual: 'Pending', note: 'Shifts in BoJ guidance impact USD/JPY carry trades and cross-asset risk appetite globally.' },
    { id: 'ec10', title: 'US Retail Sales (MoM)', region: 'USD', flag: '🇺🇸', category: 'stocks', impact: 'medium', datetime: relDate(1, 13, 30), forecast: '0.5%', previous: '0.4%', actual: 'Pending', note: 'Gauges consumer spending strength, influencing AMZN, retail equities, and GDP growth estimates.' },
    { id: 'ec11', title: 'OPEC+ Monthly Market Report', region: 'GLB', flag: '🛢️', category: 'commodities', impact: 'medium', datetime: relDate(3, 11, 0), forecast: 'Unchanged', previous: 'Output cut', actual: 'Pending', note: 'Provides supply-demand balance revisions and production quota compliance affecting WTI and Brent.' },
    { id: 'ec12', title: 'Ethereum Protocol Upgrade Call', region: 'GLB', flag: '🌐', category: 'crypto', impact: 'low', datetime: relDate(4, 14, 0), forecast: 'Roadmap', previous: 'Devnet ok', actual: 'Pending', note: 'Core developer coordination update on scaling milestones; rarely causes sharp volatility unless dates shift.' },
    { id: 'ec13', title: 'Baker Hughes Rig Count', region: 'USD', flag: '🇺🇸', category: 'commodities', impact: 'low', datetime: relDate(5, 18, 0), forecast: '482', previous: '481', actual: 'Pending', note: 'Tracks active US drilling rigs — a forward indicator of oil and natural gas production capacity.' }
  ];

  // Market News Feed
  const NEWS_ITEMS = [
    { id: 'n1', category: 'stocks', title: 'Semiconductor Leaders Extend Rally as AI Data Center CapEx Beats Forecasts', source: 'MarketDesk Wire', time: '18m ago', sentiment: 'bullish', tickers: ['NVDA', 'MSFT', 'AMZN'], summary: 'Hyperscaler capital expenditure updates pointed to sustained demand for accelerated computing, lifting chipmakers and S&P 500 tech weighting.' },
    { id: 'n2', category: 'crypto', title: 'BTC/USDT Tests Major Overhead Supply Zone Amid Steady Institutional ETF Inflows', source: 'DigitalAsset Pulse', time: '42m ago', sentiment: 'bullish', tickers: ['BTC/USDT', 'ETH/USDT'], summary: 'BTC/USDT continues consolidating near key resistance as spot ETF demand offsets short-term profit-taking from leveraged derivatives desks.' },
    { id: 'n3', category: 'forex', title: 'EUR/USD Edges Higher Ahead of Central Bank Rate Divergence Week', source: 'FX Macro Brief', time: '1h ago', sentiment: 'neutral', tickers: ['EUR/USD', 'GBP/USD', 'USD/JPY'], summary: 'Currency traders remain cautious ahead of back-to-back FOMC and ECB decisions, keeping major pairs within well-defined intraday ranges.' },
    { id: 'n4', category: 'commodities', title: 'Gold Holds Near Cycle Highs as Traders Hedge Macro and Policy Uncertainty', source: 'Commodities Journal', time: '1h ago', sentiment: 'bullish', tickers: ['XAU/USD', 'XAG/USD'], summary: 'Safe-haven demand and softer real yields kept spot gold supported above short-term moving averages while silver tracked higher beta.' },
    { id: 'n5', category: 'commodities', title: 'WTI Crude Retreats as Demand Concerns Counter Inventory Drawdown', source: 'Energy Horizon', time: '2h ago', sentiment: 'bearish', tickers: ['WTI', 'NG'], summary: 'Despite a larger-than-expected US inventory draw, oil prices slipped as traders weighed slower industrial output readings in major importing regions.' },
    { id: 'n6', category: 'stocks', title: 'EV Sector Sees Mixed Flow as Delivery Guidance Diverges Across Automakers', source: 'Equity Ledger', time: '3h ago', sentiment: 'bearish', tickers: ['TSLA', 'SPY'], summary: 'Margin pressure commentary triggered intraday profit-taking in high-beta auto stocks even as the broader S&P 500 remained resilient.' },
    { id: 'n7', category: 'crypto', title: 'SOL/USDT DeFi Volume Consolidates After Strong Multi-Week Momentum Run', source: 'ChainScope Daily', time: '4h ago', sentiment: 'neutral', tickers: ['SOL/USDT', 'BNB/USDT'], summary: 'On-chain DEX activity stays elevated relative to quarterly averages, though funding rates cooled — often reducing overheating risk.' },
    { id: 'n8', category: 'forex', title: 'USD/JPY Re-Approaches Psychological Resistance as Carry Trade Flows Return', source: 'Tokyo FX Desk', time: '5h ago', sentiment: 'bullish', tickers: ['USD/JPY', 'AUD/USD'], summary: 'Yield differentials continue supporting dollar-yen dips, while market participants remain alert to potential central bank commentary.' },
    { id: 'n9', category: 'stocks', title: 'Big Tech Cash Flow Resilience Supports Index Valuation Floor, Analysts Note', source: 'Global Markets Today', time: '6h ago', sentiment: 'bullish', tickers: ['AAPL', 'MSFT', 'SPY'], summary: 'Free-cash-flow margins and share buyback programs continue anchoring mega-cap equities through higher-for-longer rate debates.' },
    { id: 'n10', category: 'commodities', title: 'Natural Gas Volatility Spikes on Shifting Seasonal Weather Models', source: 'Energy Horizon', time: '7h ago', sentiment: 'neutral', tickers: ['NG'], summary: 'Two-week heating demand forecasts turned slightly colder, prompting short-covering rallies and wider intraday trading ranges.' }
  ];

  // Learning Center Lessons (all 7 required categories)
  const LESSONS = [
    {
      id: 'l-beg-1',
      category: 'Beginner Guides',
      level: 'Beginner',
      readTime: '6 min',
      title: 'How Financial Markets Work: Stocks, Forex, Crypto & Commodities',
      summary: 'Understand asset classes, market hours, liquidity, bid-ask spreads, and order types before placing your first trade.',
      takeaways: [
        'Stocks represent company ownership; Forex trades currency pairs; Crypto runs 24/7 on decentralized networks; Commodities track raw materials.',
        'Always account for the bid-ask spread and slippage, especially on fast-moving news releases or thin liquidity sessions.',
        'Market orders execute immediately at the best available price; limit orders execute only at your specified price or better.'
      ],
      body: 'Every market matches buyers (bids) with sellers (asks). Understanding the difference between market orders, limit orders, and stop orders protects you from unintended fills. Beginners should focus on liquid instruments with tight spreads, paper trade first to learn order mechanics, and master position sizing before scaling capital.',
      quiz: {
        q: 'Which order type lets you specify the maximum price you are willing to pay when buying?',
        options: ['Market Order', 'Limit Order', 'Stop-Market Order'],
        answer: 1,
        explain: 'A buy limit order fills only at your chosen price or lower, giving you price control.'
      }
    },
    {
      id: 'l-ta-1',
      category: 'Technical Analysis',
      level: 'Beginner',
      readTime: '8 min',
      title: 'Reading RSI, MACD & Moving Averages Together (Confluence)',
      summary: 'Learn why combining trend, momentum, and mean-reversion indicators reduces false signals.',
      takeaways: [
        'Moving averages (SMA/EMA) identify trend direction and dynamic support/resistance.',
        'RSI above 70 flags stretched momentum (not an automatic sell!); in strong trends RSI can stay elevated.',
        'MACD crossovers work best when aligned with the higher-timeframe trend direction.'
      ],
      body: 'No single indicator predicts the future. Instead, traders stack non-correlated tools: use EMA 20/50 or SMA 200 to establish market regime (trending vs ranging), Bollinger Bands to gauge volatility expansion/contraction, and RSI or MACD to time momentum shifts. Always test rules across multiple regimes.',
      quiz: {
        q: 'In a strong uptrend, what does an RSI reading of 74 usually indicate?',
        options: ['Guaranteed immediate crash', 'Strong bullish momentum — wait for confirmation before fading', 'The market is closed'],
        answer: 1,
        explain: 'Overbought readings show stretched upside momentum and can persist during strong trends.'
      }
    },
    {
      id: 'l-candle-1',
      category: 'Candlestick Patterns',
      level: 'Beginner',
      readTime: '7 min',
      title: 'High-Context Candlestick Patterns: Hammer, Engulfing, Doji & Morning Star',
      summary: 'Visual guide to reading buyer vs seller conviction through wicks, bodies, and location on the chart.',
      diagramType: 'candles',
      takeaways: [
        'A Hammer at support signals rejected lower prices and potential buyer absorption.',
        'Bullish/Bearish Engulfing candles show a decisive shift in session control.',
        'Context matters far more than shape: a Doji in the middle of a range carries less signal than one at major resistance.'
      ],
      body: 'Candlesticks compress the battle between buyers and sellers into four numbers: Open, High, Low, Close. Long wicks represent price rejection. Large bodies represent conviction and urgency. Rather than memorizing dozens of obscure names, focus on where the candle forms (key S/R, Fib 61.8%, or trendline) and follow-through confirmation.',
      quiz: {
        q: 'What makes a candlestick reversal pattern significantly more meaningful?',
        options: ['Forming at a major support/resistance level with volume', 'Appearing on a 1-second chart randomly', 'Having a bright color'],
        answer: 0,
        explain: 'Location and volume confirmation separate actionable context from random noise.'
      }
    },
    {
      id: 'l-pa-1',
      category: 'Price Action Strategies',
      level: 'Intermediate',
      readTime: '9 min',
      title: 'Market Structure: Higher Highs, Breakouts & Retest Entries',
      summary: 'Read clean price charts using swing highs/lows, support-resistance flips, and liquidity sweeps.',
      takeaways: [
        'Uptrends print Higher Highs (HH) and Higher Lows (HL); downtrends print Lower Lows (LL) and Lower Highs (LH).',
        'A broken resistance level frequently flips to act as support on a retest.',
        'Avoid chasing vertical breakout candles; wait for structure pullback or tight consolidation.'
      ],
      body: 'Pure price action focuses on market structure and order flow zones. When price breaks above a well-tested horizontal resistance with elevated volume, short-term bears are trapped and sidelined buyers look for a retest. Defining your invalidation point right below the retest swing low yields structured risk-to-reward.',
      quiz: {
        q: 'What characterizes a healthy uptrend in market structure?',
        options: ['Lower Highs and Lower Lows', 'Higher Highs and Higher Lows', 'Flat sideways candles only'],
        answer: 1,
        explain: 'Consistent HH and HL sequences confirm buyers remain willing to accumulate at higher prices.'
      }
    },
    {
      id: 'l-risk-1',
      category: 'Risk Management',
      level: 'Beginner',
      readTime: '7 min',
      title: 'The 1% Rule, Position Sizing & Asymmetric Risk-to-Reward',
      summary: 'Protect your account from ruin so your edge has room to play out across a large sample of trades.',
      takeaways: [
        'Risk a fixed small percentage (commonly 0.5%–1.5%) of account equity per trade.',
        'A 50% drawdown requires a +100% gain just to get back to break-even.',
        'With a 1:2 risk-to-reward ratio, you only need ~34% wins (before fees) to break even.'
      ],
      body: 'Professional traders think in risk first, reward second. Use Position Size = (Account Balance × Risk %) ÷ |Entry − Stop Loss|. Always place your stop loss where your trade thesis is invalidated—never based solely on how much money you are scared to lose. Cap daily and weekly drawdowns to prevent revenge trading.',
      quiz: {
        q: 'At a 1:3 risk-to-reward ratio (ignoring fees), what is your break-even win rate?',
        options: ['50%', '33%', '25%'],
        answer: 2,
        explain: 'Break-even win rate = 1 / (1 + R:R) = 1 / (1 + 3) = 25%.'
      }
    },
    {
      id: 'l-psy-1',
      category: 'Trading Psychology',
      level: 'Intermediate',
      readTime: '6 min',
      title: 'Mastering Discipline: FOMO, Revenge Trading & Loss Acceptance',
      summary: 'Build repeatable emotional routines and journal triggers that keep execution objective.',
      takeaways: [
        'Individual trade outcomes are probabilistic; judge yourself on process quality, not one result.',
        'Use a mandatory cool-down timer after two consecutive losing trades.',
        'Pre-define entry, stop, and exit BEFORE entering so you never negotiate with an active loss.'
      ],
      body: 'Most trading errors stem from emotional hijacking: chasing green candles (FOMO), doubling down after a loss (revenge trading), or cutting winners too early out of fear. Logging your emotional state inside your Trading Journal reveals patterns—many traders discover 80% of their losses come from just 10% of impulsive trades.',
      quiz: {
        q: 'What is the healthiest way to evaluate a single losing trade?',
        options: ['Check if you followed your written rules and risk limits', 'Immediately double size to win it back', 'Abandon your strategy after one stop-out'],
        answer: 0,
        explain: 'Sound execution over a large sample matters far more than any single random outcome.'
      }
    },
    {
      id: 'l-adv-1',
      category: 'Advanced Strategies',
      level: 'Advanced',
      readTime: '11 min',
      title: 'Multi-Timeframe Alignment, Volatility Squeezes & Fibonacci Confluence',
      summary: 'Combine macro bias on higher timeframes with tactical execution triggers on lower timeframes.',
      takeaways: [
        'Use the 4H/1D chart for bias and major S/R, then drop to 15m/1H for precise entries.',
        'Bollinger Band squeezes indicate low volatility compression that often precedes directional expansion.',
        'Align Fibonacci retracement levels (38.2%–61.8%) with horizontal structure for higher-probability zones.'
      ],
      body: 'Advanced discretionary and systematic traders think in layers: regime detection (trending vs mean-reverting), volatility state (expanding vs contracting), multi-timeframe alignment, and dynamic trade management (scaling out at 1.5R–2R and trailing stops behind market structure). Backtest any strategy across bull, bear, and sideways regimes before risking real capital.',
      quiz: {
        q: 'What does a very narrow Bollinger Band Width (squeeze) typically signal?',
        options: ['Guaranteed upward breakout', 'Low volatility compression that often precedes a larger move', 'A permanent halt in trading'],
        answer: 1,
        explain: 'Volatility is cyclical; tight compression often precedes expansion in either direction.'
      }
    },
    {
      id: 'l-risk-2',
      category: 'Risk Management',
      level: 'Intermediate',
      readTime: '6 min',
      title: 'Understanding Correlation Risk & Portfolio Heat',
      summary: 'Why opening five similar USD or crypto trades at 1% risk is really one 5% leveraged bet.',
      takeaways: [
        'Assets like BTC/ETH/SOL or EUR/USD and GBP/USD often move together during macro shocks.',
        'Cap total open "portfolio heat" (sum of all open stop-loss risks) around 3%–5%.',
        'Reduce position size before major central bank or CPI announcements.'
      ],
      body: 'Diversification disappears during volatility spikes. If you are long EUR/USD, long GBP/USD, and long XAU/USD simultaneously, you hold one giant short-USD exposure. Measure combined risk across correlated positions and track expectancy separately by asset class inside your trading journal.',
      quiz: {
        q: 'If you hold 3 highly correlated long crypto trades at 1.5% risk each, what is your effective shock risk?',
        options: ['1.5%', 'Near 4.5% during a market-wide drop', '0% because they are different coins'],
        answer: 1,
        explain: 'During sell-offs correlations often approach 1.0, turning separate trades into one large exposure.'
      }
    }
  ];

  TV.data = {
    market,
    getAsset,
    getCandles,
    tickMarket,
    formatPrice,
    formatCompact,
    formatCurrency,
    ECONOMIC_EVENTS,
    NEWS_ITEMS,
    LESSONS
  };
})(window.TV = window.TV || {});
