/* NexoPulse – Real-Time Global Trading News Aggregator & Direct Market Impact Engine */
(function (TV) {
  const BULL_WORDS = [
    'surge', 'surges', 'rally', 'rallies', 'soar', 'soars', 'jump', 'jumps', 'gain', 'gains',
    'bullish', 'breakout', 'all-time high', 'ath', 'record high', 'inflow', 'inflows', 'approval',
    'approved', 'adopt', 'adoption', 'upgrade', 'beats', 'beat', 'boost', 'growth', 'cut rates',
    'rate cut', 'dovish', 'recover', 'rebound', 'accumulate', 'institutional buying', 'launch', 'partnership'
  ];
  const BEAR_WORDS = [
    'crash', 'crashes', 'plunge', 'plunges', 'drop', 'drops', 'fall', 'falls', 'slump', 'tumble',
    'bearish', 'selloff', 'sell-off', 'outflow', 'outflows', 'hack', 'hacked', 'exploit', 'lawsuit',
    'sued', 'ban', 'banned', 'crackdown', 'sec charges', 'tariff', 'war', 'miss', 'misses', 'downgrade',
    'liquidation', 'liquidations', 'hawkish', 'rate hike', 'recession', 'inflation rises', 'delay', 'fine', 'default', 'fear'
  ];
  const HIGH_IMPACT_WORDS = [
    'fed', 'fomc', 'cpi', 'inflation', 'non-farm', 'nfp', 'interest rate', 'rate cut', 'rate hike',
    'etf', 'sec', 'treasury', 'ecb', 'boj', 'boe', 'gdp', 'tariff', 'sanction', 'war', 'oil shock',
    'opec', 'hack', 'exploit', 'bankrupt', 'insolvent', 'all-time high', 'crash', 'liquidation',
    'earnings', 'guidance', 'approval', 'halving', 'ban', 'stimulus', 'payroll', 'powell', 'trump'
  ];
  const MED_IMPACT_WORDS = [
    'rally', 'surge', 'drop', 'whale', 'inflow', 'outflow', 'upgrade', 'launch', 'partnership',
    'acquisition', 'volume', 'resistance', 'support', 'forecast', 'analyst', 'report', 'yield',
    'dollar', 'gold', 'silver', 'crude', 'defi', 'staking', 'regulation', 'court'
  ];

  // Keyword -> Canonical NexoPulse symbol map (never creates duplicates)
  const ASSET_MATCHERS = [
    { symbol: 'BTC/USDT', re: /\b(bitcoin|btc|btcusdt|satoshi)\b/i },
    { symbol: 'ETH/USDT', re: /\b(ethereum|ether|eth|ethusdt|vitalik)\b/i },
    { symbol: 'SOL/USDT', re: /\b(solana|sol|solusdt)\b/i },
    { symbol: 'BNB/USDT', re: /\b(binance coin|bnb|bnbusdt)\b/i },
    { symbol: 'XRP/USDT', re: /\b(xrp|ripple)\b/i },
    { symbol: 'DOGE/USDT', re: /\b(dogecoin|doge)\b/i },
    { symbol: 'ADA/USDT', re: /\b(cardano|ada)\b/i },
    { symbol: 'AVAX/USDT', re: /\b(avalanche|avax)\b/i },
    { symbol: 'XAU/USD', re: /\b(gold|bullion|xau|paxg)\b/i },
    { symbol: 'XAG/USD', re: /\b(silver|xag)\b/i },
    { symbol: 'WTI', re: /\b(crude|oil|wti|brent|opec)\b/i },
    { symbol: 'NG', re: /\b(natural gas|lng)\b/i },
    { symbol: 'NVDA', re: /\b(nvidia|nvda|blackwell|jensen)\b/i },
    { symbol: 'AAPL', re: /\b(apple|aapl|iphone)\b/i },
    { symbol: 'MSFT', re: /\b(microsoft|msft|azure)\b/i },
    { symbol: 'TSLA', re: /\b(tesla|tsla|musk)\b/i },
    { symbol: 'AMZN', re: /\b(amazon|amzn|aws)\b/i },
    { symbol: 'SPY', re: /\b(s&p 500|s&p|spy|wall street|nasdaq|dow jones|equities|stocks|stock market)\b/i },
    { symbol: 'EUR/USD', re: /\b(euro|eur\/usd|ecb|eurozone)\b/i },
    { symbol: 'GBP/USD', re: /\b(pound|sterling|gbp|bank of england|boe)\b/i },
    { symbol: 'USD/JPY', re: /\b(yen|jpy|bank of japan|boj)\b/i },
    { symbol: 'AUD/USD', re: /\b(aussie|aud|rba)\b/i }
  ];

  const state = {
    items: [],
    lastFetch: null,
    sourcesLive: [],
    loading: false,
    error: null
  };

  function stripHtml(str) {
    return String(str || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function relativeTime(tsMs) {
    const diffSec = Math.max(0, Math.floor((Date.now() - tsMs) / 1000));
    if (diffSec < 60) return `${diffSec}s ago`;
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    return `${Math.floor(diffSec / 86400)}d ago`;
  }

  const CRYPTO_RE = /\b(crypto|cryptocurrency|cryptocurrencies|bitcoin|btc|ethereum|ether|eth|solana|sol|xrp|ripple|dogecoin|doge|cardano|ada|avalanche|avax|bnb|binance|coinbase|kraken|blockchain|defi|altcoin|altcoins|stablecoin|usdt|usdc|token|tokens|web3|nft|halving|on-chain|memecoin|memecoins|satoshi|vitalik|spot etf|bitcoin etf|ether etf)\b/i;

  function matchesCategory(item, cat) {
    if (!cat || cat === 'all') return true;
    const c = String(cat).toLowerCase();
    if (Array.isArray(item.categories) && item.categories.includes(c)) return true;
    if (String(item.category || '').toLowerCase() === c) return true;
    if (c === 'crypto') {
      const txt = (item.title + ' ' + (item.summary || '') + ' ' + (item.tickers || []).join(' '));
      return CRYPTO_RE.test(txt);
    }
    return false;
  }

  function analyzeImpact(raw) {
    const text = (raw.title + ' ' + (raw.summary || '')).toLowerCase();

    // Detect sentiment
    let bullHits = 0, bearHits = 0;
    BULL_WORDS.forEach((w) => { if (text.includes(w)) bullHits++; });
    BEAR_WORDS.forEach((w) => { if (text.includes(w)) bearHits++; });
    let sentiment = raw.sentiment || 'neutral';
    if (!raw.sentiment) {
      if (bullHits > bearHits) sentiment = 'bullish';
      else if (bearHits > bullHits) sentiment = 'bearish';
      else sentiment = 'neutral';
    }

    // Detect impact level & score (0-100)
    let score = 28;
    const matchedCatalysts = [];
    HIGH_IMPACT_WORDS.forEach((w) => {
      if (text.includes(w)) {
        score += 18;
        if (matchedCatalysts.length < 3) matchedCatalysts.push(w.toUpperCase());
      }
    });
    MED_IMPACT_WORDS.forEach((w) => {
      if (text.includes(w)) score += 9;
    });
    score += Math.min(18, Math.abs(bullHits - bearHits) * 6);
    score = Math.min(96, Math.max(22, score));
    const impact = score >= 64 ? 'high' : score >= 42 ? 'medium' : 'low';

    // Match affected canonical assets
    const tickers = Array.isArray(raw.tickers) ? raw.tickers.slice() : [];
    ASSET_MATCHERS.forEach((m) => {
      if (m.re.test(text) && !tickers.includes(m.symbol)) tickers.push(m.symbol);
    });
    if (!tickers.length) {
      if (raw.category === 'crypto') tickers.push('BTC/USDT');
      else if (raw.category === 'commodities') tickers.push('XAU/USD');
      else if (raw.category === 'forex') tickers.push('EUR/USD');
      else tickers.push('SPY');
    }

    // Multi-tag category classification (so a BTC headline mentioning Fed matches BOTH 'crypto' & 'macro'!)
    const categories = new Set();
    if (raw.category) categories.add(String(raw.category).toLowerCase());
    if (CRYPTO_RE.test(text) || tickers.some((t) => t.endsWith('/USDT'))) categories.add('crypto');
    if (/\b(gold|silver|crude|oil|wti|brent|opec|natural gas|commodit|bullion|xau|xag)\b/i.test(text)) categories.add('commodities');
    if (/\b(fed|fomc|cpi|inflation|payroll|nfp|ecb|boj|boe|interest rate|rate cut|rate hike|gdp|tariff|macro|treasury)\b/i.test(text)) categories.add('macro');
    if (/\b(eur|gbp|jpy|yen|euro|pound|forex|fx|dollar index|dxy|aud\/usd|usd\/jpy)\b/i.test(text)) categories.add('forex');
    if (/\b(stock|stocks|nasdaq|s&p|dow jones|nvidia|nvda|apple|aapl|microsoft|msft|tesla|tsla|amazon|amzn|earnings|wall street|equity|equities)\b/i.test(text)) categories.add('stocks');
    if (!categories.size) categories.add('crypto');

    // Primary display category (preserve explicit source category such as 'crypto')
    let category = raw.category ? String(raw.category).toLowerCase() : Array.from(categories)[0];

    // Plain-English direct market impact statement
    const leadTicker = tickers[0];
    const dirPhrase = sentiment === 'bullish'
      ? 'Upside tailwind — historically supports buyer momentum and breakout retests'
      : sentiment === 'bearish'
      ? 'Downside headwind — raises pullback, volatility, and stop-sweep risk'
      : 'Mixed/balanced driver — watch key S/R levels for directional confirmation';
    const catPhrase = matchedCatalysts.length ? ` (catalyst: ${matchedCatalysts.join(', ')})` : '';
    const impactNote = impact === 'high'
      ? `High-impact market mover${catPhrase}. ${dirPhrase} on ${leadTicker}${tickers[1] ? ` and ${tickers[1]}` : ''}. Expect wider spreads & sharp intraday swings.`
      : impact === 'medium'
      ? `Moderate-impact headline${catPhrase}. ${dirPhrase} across ${tickers.slice(0, 2).join(', ')}.`
      : `Lower-impact informational update. Limited immediate volatility expected on ${leadTicker} unless followed by macro/volume confirmation.`;

    return {
      ...raw,
      category,
      categories: Array.from(categories),
      sentiment,
      impact,
      impactScore: score,
      impactNote,
      tickers: tickers.slice(0, 4),
      catalysts: matchedCatalysts
    };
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

  async function fetchCryptoCompareNews() {
    const d = await fetchJson('https://min-api.cryptocompare.com/data/v2/news/?lang=EN', 7000);
    if (!d || !Array.isArray(d.Data) || !d.Data.length) throw new Error('Empty CryptoCompare feed');
    return d.Data.slice(0, 24).map((it) => analyzeImpact({
      id: 'cc_' + it.id,
      title: stripHtml(it.title),
      summary: stripHtml(it.body).slice(0, 210) + (stripHtml(it.body).length > 210 ? '…' : ''),
      source: it.source_info?.name || it.source || 'Crypto Wire',
      category: 'crypto',
      url: it.url || '',
      image: it.imageurl && it.imageurl.startsWith('http') ? it.imageurl : '',
      timestamp: Number(it.published_on) * 1000,
      live: true
    }));
  }

  async function fetchRssFeed(rssUrl, fallbackCat, sourceLabel) {
    const url = 'https://api.rss2json.com/v1/api.json?rss_url=' + encodeURIComponent(rssUrl);
    const d = await fetchJson(url, 6500);
    if (!d || d.status !== 'ok' || !Array.isArray(d.items)) throw new Error('RSS unavailable');
    return d.items.slice(0, 10).map((it, idx) => {
      const ts = it.pubDate ? Date.parse(it.pubDate) || Date.now() - idx * 600000 : Date.now() - idx * 600000;
      return analyzeImpact({
        id: 'rss_' + (it.guid || idx) + '_' + sourceLabel.replace(/\s+/g, ''),
        title: stripHtml(it.title),
        summary: stripHtml(it.description || it.content || '').slice(0, 200),
        source: sourceLabel,
        category: fallbackCat,
        url: it.link || '',
        image: it.thumbnail && it.thumbnail.startsWith('http') ? it.thumbnail : '',
        timestamp: ts,
        live: true
      });
    });
  }

  function getCuratedFallback() {
    const now = Date.now();
    return TV.data.NEWS_ITEMS.map((n, i) => analyzeImpact({
      ...n,
      timestamp: now - (i + 1) * 28 * 60 * 1000,
      url: '',
      image: '',
      live: false
    }));
  }

  async function refresh(force) {
    if (state.loading && !force) return state.items;
    state.loading = true;
    state.error = null;
    const sourcesLive = [];
    const collected = [];

    const tasks = await Promise.allSettled([
      fetchCryptoCompareNews().then((rows) => { sourcesLive.push('CryptoCompare'); return rows; }),
      fetchRssFeed('https://www.coindesk.com/arc/outboundfeeds/rss/', 'crypto', 'CoinDesk').then((rows) => { sourcesLive.push('CoinDesk'); return rows; }),
      fetchRssFeed('https://feeds.content.dowjones.io/public/rss/mw_topstories', 'stocks', 'MarketWatch').then((rows) => { sourcesLive.push('MarketWatch'); return rows; }),
      fetchRssFeed('https://www.cnbc.com/id/10000664/device/rss/rss.html', 'macro', 'CNBC Markets').then((rows) => { sourcesLive.push('CNBC'); return rows; }),
      fetchRssFeed('https://www.fxstreet.com/rss/news', 'forex', 'FXStreet').then((rows) => { sourcesLive.push('FXStreet'); return rows; })
    ]);

    tasks.forEach((res) => {
      if (res.status === 'fulfilled' && Array.isArray(res.value)) {
        collected.push(...res.value);
      }
    });

    // Deduplicate by normalized title and guarantee every tab has articles (never blank!)
    const seen = new Set();
    const merged = [];
    const curated = getCuratedFallback();
    const pool = collected.length ? collected.slice() : curated.slice();
    if (collected.length) {
      ['crypto', 'stocks', 'forex', 'commodities', 'macro'].forEach((cat) => {
        if (!pool.some((x) => matchesCategory(x, cat))) {
          pool.push(...curated.filter((x) => matchesCategory(x, cat)));
        }
      });
    }

    pool.forEach((item) => {
      const key = item.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 64);
      if (!key || seen.has(key)) return;
      seen.add(key);
      merged.push(item);
    });

    merged.sort((a, b) => b.timestamp - a.timestamp);
    state.items = merged;
    state.sourcesLive = sourcesLive;
    state.lastFetch = Date.now();
    state.loading = false;
    if (!sourcesLive.length) {
      state.error = 'Live external news wires unreachable — showing curated demo market headlines.';
    }
    return state.items;
  }

  function getMarketPulse() {
    const list = state.items.length ? state.items : getCuratedFallback();
    const bull = list.filter((i) => i.sentiment === 'bullish').length;
    const bear = list.filter((i) => i.sentiment === 'bearish').length;
    const neut = list.length - bull - bear;
    const high = list.filter((i) => i.impact === 'high').length;
    const tickerStats = new Map();
    list.forEach((it) => {
      it.tickers.forEach((sym) => {
        if (!tickerStats.has(sym)) tickerStats.set(sym, { symbol: sym, count: 0, bull: 0, bear: 0, high: 0 });
        const st = tickerStats.get(sym);
        st.count++;
        if (it.sentiment === 'bullish') st.bull++;
        else if (it.sentiment === 'bearish') st.bear++;
        if (it.impact === 'high') st.high++;
      });
    });
    const topMovers = Array.from(tickerStats.values()).sort((a, b) => (b.high * 2 + b.count) - (a.high * 2 + a.count)).slice(0, 6);
    return {
      total: list.length,
      bull, bear, neut,
      bullPct: list.length ? Math.round((bull / list.length) * 100) : 0,
      bearPct: list.length ? Math.round((bear / list.length) * 100) : 0,
      neutPct: list.length ? Math.round((neut / list.length) * 100) : 0,
      high,
      topMovers
    };
  }

  TV.news = {
    state,
    refresh,
    matchesCategory,
    relativeTime,
    getMarketPulse,
    getCuratedFallback
  };
})(window.TV = window.TV || {});
