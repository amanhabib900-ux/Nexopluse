/* NexoPulse – Beginner to Intermediate Trading Curriculum (7 Categories, 39 Topics, Quizzes, Exercises & SVG Diagrams) */
(function (TV) {
  const CATEGORIES = [
    { id: 'basics', label: 'Trading Basics', level: 'Beginner', color: '#3b82f6', icon: '🌍', desc: 'Understand markets, Crypto, Bitcoin, Gold, Forex, and how prices move.' },
    { id: 'ta', label: 'Technical Analysis', level: 'Beginner', color: '#10b981', icon: '📈', desc: 'Read charts, support, resistance, trendlines, breakouts, and market structure.' },
    { id: 'liquidity', label: 'Liquidity & Market Concepts', level: 'Intermediate', color: '#8b5cf6', icon: '💧', desc: 'Learn where orders cluster, liquidity sweeps, order blocks, FVGs, and volume.' },
    { id: 'indicators', label: 'Trading Indicators', level: 'Beginner–Int.', color: '#06b6d4', icon: '🎛️', desc: 'Master RSI, MACD, Moving Averages, Bollinger Bands, and VWAP simply.' },
    { id: 'risk', label: 'Risk Management', level: 'Beginner', color: '#f59e0b', icon: '🛡️', desc: 'Protect your capital with stop-loss, R:R ratio, sizing, leverage, and mindset.' },
    { id: 'strategies', label: 'Trading Strategies', level: 'Intermediate', color: '#ec4899', icon: '🧭', desc: 'Compare scalping, day trading, swing trading, trend following, and breakouts.' },
    { id: 'practical', label: 'Practical Learning', level: 'All Levels', color: '#14b8a6', icon: '🧪', desc: 'Practice with real BTC, Gold, and Forex charts, checklists, and exercises.' }
  ];

  // Crisp inline SVG diagram generator tailored per topic concept
  function diagramSvg(kind, color) {
    const col = color || '#3b82f6';
    const bg = `<rect width="260" height="120" rx="10" fill="rgba(148,163,184,0.08)"/>`;
    const grid = `<g stroke="rgba(148,163,184,0.16)" stroke-width="1"><line x1="20" y1="30" x2="240" y2="30"/><line x1="20" y1="60" x2="240" y2="60"/><line x1="20" y1="90" x2="240" y2="90"/></g>`;
    let body = '';
    if (kind === 'bull_bear') {
      body = `<polyline points="20,90 55,68 80,76 118,32" fill="none" stroke="#10b981" stroke-width="3"/><text x="32" y="24" fill="#10b981" font-size="11" font-weight="700">BULLISH ↑</text>
              <polyline points="142,32 175,58 198,48 238,94" fill="none" stroke="#ef4444" stroke-width="3"/><text x="150" y="24" fill="#ef4444" font-size="11" font-weight="700">BEARISH ↓</text>`;
    } else if (kind === 'support' || kind === 'resistance') {
      const y = kind === 'support' ? 88 : 30;
      const lbl = kind === 'support' ? 'SUPPORT FLOOR' : 'RESISTANCE CEILING';
      const sc = kind === 'support' ? '#10b981' : '#ef4444';
      const pts = kind === 'support' ? '20,40 55,86 90,52 130,86 168,46 205,86 240,34' : '20,82 55,32 90,68 130,32 168,74 205,32 240,86';
      body = `<line x1="18" y1="${y}" x2="242" y2="${y}" stroke="${sc}" stroke-width="2.5" stroke-dasharray="5,4"/><polyline points="${pts}" fill="none" stroke="#38bdf8" stroke-width="2.5"/><text x="130" y="${kind === 'support' ? 108 : 20}" text-anchor="middle" fill="${sc}" font-size="10" font-weight="700">${lbl}</text>`;
    } else if (kind === 'trendline') {
      body = `<line x1="20" y1="98" x2="232" y2="28" stroke="#10b981" stroke-width="2.5" stroke-dasharray="5,3"/><polyline points="24,92 52,58 74,78 106,40 132,59 168,26 196,42 230,18" fill="none" stroke="#38bdf8" stroke-width="2.5"/><text x="130" y="110" text-anchor="middle" fill="#10b981" font-size="10" font-weight="700">HIGHER LOWS SUPPORT LINE</text>`;
    } else if (kind === 'breakout') {
      body = `<rect x="24" y="48" width="120" height="42" fill="rgba(59,130,246,0.12)" stroke="#60a5fa" stroke-dasharray="4,3"/><polyline points="26,74 52,52 80,82 108,54 136,80 162,36 184,48 230,20" fill="none" stroke="#10b981" stroke-width="2.8"/><text x="180" y="22" fill="#10b981" font-size="10" font-weight="700">BREAKOUT</text>`;
    } else if (kind === 'hhll') {
      body = `<polyline points="20,94 60,56 90,74 135,34 166,54 220,18" fill="none" stroke="#10b981" stroke-width="2.8"/>
              <text x="52" y="48" fill="#10b981" font-size="9" font-weight="700">HH</text><text x="82" y="88" fill="#38bdf8" font-size="9" font-weight="700">HL</text>
              <text x="128" y="26" fill="#10b981" font-size="9" font-weight="700">HH</text><text x="158" y="68" fill="#38bdf8" font-size="9" font-weight="700">HL</text><text x="210" y="14" fill="#10b981" font-size="9" font-weight="700">HH</text>`;
    } else if (kind === 'sweep') {
      body = `<line x1="20" y1="38" x2="236" y2="38" stroke="#f59e0b" stroke-width="1.8" stroke-dasharray="4,3"/><text x="26" y="30" fill="#f59e0b" font-size="9.5" font-weight="700">BUY-SIDE LIQUIDITY ($$$)</text>
              <polyline points="22,82 65,44 100,66 138,40 162,18 176,58 228,96" fill="none" stroke="#ef4444" stroke-width="2.6"/><circle cx="162" cy="18" r="4.5" fill="#fbbf24"/>`;
    } else if (kind === 'ob') {
      body = `<rect x="78" y="66" width="150" height="24" fill="rgba(16,185,129,0.22)" stroke="#10b981" stroke-width="1.4"/><text x="156" y="82" text-anchor="middle" fill="#10b981" font-size="9.5" font-weight="700">BULLISH ORDER BLOCK</text>
              <polyline points="20,40 58,64 84,84 128,26 170,68 228,22" fill="none" stroke="#38bdf8" stroke-width="2.6"/>`;
    } else if (kind === 'fvg') {
      body = `<rect x="108" y="42" width="124" height="26" fill="rgba(139,92,246,0.24)" stroke="#a78bfa" stroke-dasharray="4,3"/><text x="172" y="59" text-anchor="middle" fill="#a78bfa" font-size="9.5" font-weight="700">FAIR VALUE GAP</text>
              <rect x="64" y="68" width="16" height="28" fill="#10b981"/><rect x="92" y="26" width="16" height="60" fill="#10b981"/><rect x="120" y="18" width="16" height="24" fill="#10b981"/>`;
    } else if (kind === 'rr') {
      body = `<rect x="76" y="18" width="110" height="48" fill="rgba(16,185,129,0.25)" stroke="#10b981"/><text x="131" y="46" text-anchor="middle" fill="#10b981" font-size="11" font-weight="700">REWARD (3R)</text>
              <rect x="76" y="66" width="110" height="22" fill="rgba(239,68,68,0.25)" stroke="#ef4444"/><text x="131" y="81" text-anchor="middle" fill="#ef4444" font-size="10" font-weight="700">RISK (1R)</text>
              <line x1="20" y1="66" x2="240" y2="66" stroke="#38bdf8" stroke-width="2"/><text x="24" y="60" fill="#38bdf8" font-size="9">ENTRY</text>`;
    } else if (kind === 'rsi') {
      body = `<line x1="20" y1="30" x2="240" y2="30" stroke="#ef4444" stroke-dasharray="3,3"/><text x="20" y="24" fill="#ef4444" font-size="9">70 Overbought</text>
              <line x1="20" y1="90" x2="240" y2="90" stroke="#10b981" stroke-dasharray="3,3"/><text x="20" y="106" fill="#10b981" font-size="9">30 Oversold</text>
              <polyline points="20,66 56,48 88,24 128,72 162,96 202,52 238,38" fill="none" stroke="#c084fc" stroke-width="2.6"/>`;
    } else if (kind === 'vol') {
      const bars = [22, 18, 30, 14, 52, 66, 28, 19, 44, 72, 34];
      body = bars.map((bh, i) => `<rect x="${26 + i * 20}" y="${102 - bh}" width="12" height="${bh}" rx="2" fill="${i % 3 === 1 ? '#ef4444' : '#10b981'}" opacity="0.82"/>`).join('');
    } else if (kind === 'ma') {
      body = `<polyline points="20,86 58,72 90,78 130,52 166,46 204,28 238,22" fill="none" stroke="#06b6d4" stroke-width="2.6"/>
              <polyline points="20,94 64,84 106,74 148,62 192,48 238,38" fill="none" stroke="#f59e0b" stroke-width="2.2" stroke-dasharray="4,3"/>
              <text x="26" y="22" fill="#06b6d4" font-size="9.5" font-weight="700">FAST EMA</text><text x="90" y="22" fill="#f59e0b" font-size="9.5" font-weight="700">SLOW EMA</text>`;
    } else {
      body = `<polyline points="20,88 60,64 96,74 134,42 170,54 206,24 238,30" fill="none" stroke="${col}" stroke-width="3"/><circle cx="206" cy="24" r="5" fill="${col}"/><text x="130" y="108" text-anchor="middle" fill="${col}" font-size="10" font-weight="700">CONCEPT VISUAL GUIDE</text>`;
    }
    return `<svg viewBox="0 0 260 120" width="100%" style="max-height:175px;border-radius:10px;display:block" role="img" aria-label="${kind} illustration">${bg}${grid}${body}</svg>`;
  }

  function mk(id, catId, title, level, readMin, svgKind, def, example, pros, cons, mistakes, exercise, q, opts, ans, explain) {
    return { id, catId, title, level, readMin, svgKind, def, example, pros, cons, mistakes, exercise, quiz: { q, opts, ans, explain } };
  }

  const LESSONS = [
    // ---------- 1. TRADING BASICS ----------
    mk('b-what-trading', 'basics', 'What is Trading?', 'Beginner', 3, 'default',
      'Trading simply means buying an asset (like Bitcoin, Gold, or a company share) at one price and selling it later, hoping the price moves in your favor.',
      'If you buy 1 share of a company at $100 and sell it next week at $110, your profit is $10 (minus fees). If it drops to $95, you lose $5.',
      ['Flexible hours across global markets', 'Ability to start learning safely with demo accounts', 'Wide choice of assets from stocks to metals'],
      ['You can lose money quickly without a plan', 'Prices move unpredictably around news', 'Emotional decisions lead to costly errors'],
      ['Expecting guaranteed daily profits', 'Skipping demo practice and risking real savings early', 'Ignoring trading fees and spreads'],
      'Open the Trade Terminal (Demo mode) and place one small practice buy order, then write down why you picked that price.',
      'What is the main goal of learning trading before risking real money?',
      ['To win 100% of every trade', 'To build skill, risk control, and discipline safely', 'To borrow maximum money immediately', 'To follow random social media tips'],
      1, 'No trader wins 100% of trades. Skill, risk management, and discipline protect capital over time.'),

    mk('b-stock-market', 'basics', 'What is the Stock Market?', 'Beginner', 3, 'ma',
      'The stock market is a regulated place where people buy and sell tiny ownership pieces (shares) of public companies like Apple, Microsoft, or Nvidia.',
      'When a company grows earnings and customers trust its future, more buyers want its shares — pushing the price up.',
      ['Backed by real businesses and earnings reports', 'Regulated exchanges with strong transparency', 'Good for both long-term investing and swing trading'],
      ['Main exchanges close overnight and on weekends', 'Surprise earnings news can gap prices sharply', 'Requires patience during slow economic cycles'],
      ['Buying a stock only because it is hyped online', 'Ignoring company earnings dates', 'Putting all your money into one single stock'],
      'Open the Charts view, search for a major stock like AAPL or NVDA, and notice how price behaves on the 1D timeframe.',
      'What do you own when you buy a share of stock?',
      ['A physical gold bar', 'A small ownership stake in that company', 'A government currency bond', 'A guaranteed weekly dividend'],
      1, 'A share represents fractional ownership in a publicly traded company.'),

    mk('b-forex', 'basics', 'What is Forex Trading?', 'Beginner', 4, 'default',
      'Forex (foreign exchange) is the giant global market where currencies are traded in pairs, like EUR/USD (Euro vs. US Dollar).',
      'If EUR/USD rises from 1.0800 to 1.0900, the Euro got stronger compared to the US Dollar. Each tiny tick is called a "pip".',
      ['Open 24 hours a day, Monday to Friday', 'Very high liquidity and tight spreads on major pairs', 'Clear reactions to central bank interest-rate news'],
      ['Big news (CPI, NFP) causes sudden spikes', 'High leverage offered by brokers can wipe accounts fast', 'Closed on weekends'],
      ['Trading during major news releases without experience', 'Over-leveraging tiny accounts', 'Ignoring spread widening at session rollovers'],
      'Open EUR/USD on the 1H chart and note the last high and low price from the past 24 hours.',
      'What does the EUR/USD pair compare?',
      ['Euro against Gold', 'Euro against US Dollar', 'US Dollar against Bitcoin', 'Two European companies'],
      1, 'Forex pairs always compare the value of one currency (base) against another (quote).'),

    mk('b-crypto', 'basics', 'What is Cryptocurrency?', 'Beginner', 3, 'default',
      'Cryptocurrency is digital money secured by cryptography and shared computer networks (blockchains) instead of a central bank.',
      'You can send digital tokens like ETH or SOL across the world in minutes without waiting for a traditional bank wire.',
      ['Trades 24/7, including weekends and holidays', 'Transparent public transaction ledgers', 'Very accessible for global learners'],
      ['Much higher volatility than stocks or forex', 'Scams and fake projects exist in smaller coins', 'Prices can drop 20%–50% during downturns'],
      ['Buying tiny unknown coins hoping to get rich fast', 'Leaving passwords or seed phrases unprotected', 'Panicking during normal 10% market swings'],
      'Open Markets Hub and compare the 24h percentage move of BTC/USDT against Gold (XAU/USD).',
      'How do cryptocurrencies record and verify transactions?',
      ['Paper checks at a bank', 'A decentralized blockchain ledger', 'A single private company spreadsheet', 'Phone calls between brokers'],
      1, 'Blockchains allow thousands of computers to verify transactions transparently without a single central bank.'),

    mk('b-btc', 'basics', 'What is Bitcoin (BTC)?', 'Beginner', 3, 'hhll',
      'Bitcoin (BTC) is the first and largest cryptocurrency, launched in 2009 with a strict maximum supply of 21 million coins.',
      'Because supply is fixed, many traders treat BTC like "digital gold" — watching how it reacts to global demand and institutional adoption.',
      ['Largest liquidity and tightest spreads in crypto', 'Fixed 21 million maximum supply', 'Cleanest technical chart behavior among coins'],
      ['Still swings sharply compared to Gold or Forex', '24/7 trading can exhaust undisciplined traders', 'Macro rate hikes often pressure prices'],
      ['Assuming Bitcoin can only go up forever', 'Ignoring Bitcoin dominance when trading altcoins', 'Using high leverage during thin weekend hours'],
      'Switch to BTC/USDT on the 1D chart and mark the highest and lowest price shown on your screen.',
      'What is Bitcoin’s maximum possible supply?',
      ['Unlimited', '100 million coins', '21 million coins', '1 million coins'],
      2, 'Bitcoin’s protocol caps total supply at 21 million coins.'),

    mk('b-gold', 'basics', 'What is Gold Trading?', 'Beginner', 3, 'support',
      'Gold trading (XAU/USD) tracks the price of one troy ounce of gold measured in US Dollars. Gold has been a trusted store of value for thousands of years.',
      'During inflation worries or global uncertainty, investors often buy Gold as a "safe haven," lifting XAU/USD.',
      ['Deep institutional liquidity', 'Strong long-term historical value', 'Respects key technical zones nicely'],
      ['Reacts sharply to US Dollar strength and Fed rate news', 'Weekend market gaps when reopening Sunday UTC', 'Requires wider stops during heavy news days'],
      ['Fighting a strong US Dollar rally blindly', 'Ignoring FOMC/CPI calendar warnings', 'Sizing Gold trades identically to calm Forex pairs'],
      'Open XAU/USD (Gold) in Charts and compare how smooth its candles look compared to smaller altcoins.',
      'What does XAU/USD measure?',
      ['1 gram of Silver in Euros', '1 troy ounce of Gold in US Dollars', '100 shares of a mining company', 'Gold stored in a crypto wallet'],
      1, 'XAU is the global ticker code for one troy ounce of gold; USD is the quote currency.'),

    mk('b-bull-bear', 'basics', 'What are Bullish and Bearish Markets?', 'Beginner', 2, 'bull_bear',
      'A Bullish market means prices are generally climbing upward (buyers are optimistic). A Bearish market means prices are generally falling (sellers are in control).',
      'Think of how the animals attack: a bull thrusts its horns UP, while a bear swipes its paws DOWN.',
      ['Simple language to describe overall market mood', 'Helps beginners stay aligned with the main direction', 'Works across Crypto, Gold, Stocks, and Forex'],
      ['Markets spend lots of time moving sideways too (ranging)', 'Trends eventually reverse when everyone gets too confident', 'Short-term noise can disguise the real bigger trend'],
      ['Shorting aggressively inside a roaring bull market', 'Assuming a bear market will bounce right away every day', 'Calling a market reversal from a single candle'],
      'Open BTC/USDT on 1D, 4H, and 1H charts — write whether each timeframe looks Bullish, Bearish, or Sideways.',
      'In a bearish market, what is happening to overall prices?',
      ['Prices are rising steadily', 'Prices are moving downward overall', 'Markets are permanently closed', 'Trading volume becomes zero'],
      1, 'Bearish markets are characterized by declining prices and stronger selling pressure.'),

    // ---------- 2. TECHNICAL ANALYSIS ----------
    mk('ta-what', 'ta', 'What is Technical Analysis?', 'Beginner', 3, 'ma',
      'Technical Analysis (TA) is studying past price charts, patterns, and volume to understand market behavior and plan structured entries and exits.',
      'Instead of guessing from headlines, a trader checks whether price is respecting support, trending upward, or slowing down on RSI.',
      ['Works visually on any liquid chart and timeframe', 'Helps define clear risk and stop-loss points', 'Repeatable, objective rules you can backtest'],
      ['Cannot predict sudden breaking news or black swans', 'Different indicators sometimes disagree', 'Can tempt beginners into over-analyzing'],
      ['Stacking 10 conflicting indicators on one chart', 'Treating chart signals as guaranteed predictions', 'Skipping higher-timeframe context'],
      'Open the Technical Analysis tab and turn on just EMA(20) and Support/Resistance — keep it clean!',
      'What does Technical Analysis mainly study?',
      ['Historical price action, patterns, and volume', 'Weather forecasts', 'Social media follower counts', 'Only CEO interviews'],
      0, 'Technical analysis studies price history, structure, and volume to assess probabilities — never certainty.'),

    mk('ta-support', 'ta', 'What is Support?', 'Beginner', 3, 'support',
      'Support is a price zone underneath current price where buyers have repeatedly stepped in to stop price from falling further — like a strong floor.',
      'If Gold bounces off $2,650 three separate times, traders watch $2,650 as a meaningful support area.',
      ['Easy for beginners to spot visually', 'Gives logical places to measure downside risk', 'Attracts patient buyers instead of chasing highs'],
      ['Support is a zone, not always a single exact penny', 'If touched too many times, support can weaken and break', 'False dips below support happen regularly'],
      ['Placing a buy order expecting a guaranteed bounce', 'Ignoring when candles close solidly below support', 'Forgetting to place a stop-loss below the zone'],
      'Open BTC/USDT on the 4H chart and draw one horizontal line where price bounced at least twice.',
      'What is the simplest way to imagine a Support level?',
      ['A ceiling stopping price from rising', 'A floor where buyers step in and slow drops', 'A trading fee charged by brokers', 'A random daily high'],
      1, 'Support acts like a floor where buying demand absorbs selling pressure.'),

    mk('ta-resistance', 'ta', 'What is Resistance?', 'Beginner', 3, 'resistance',
      'Resistance is a price zone above current price where sellers have repeatedly stepped in to stop price from rising higher — like a ceiling.',
      'If Bitcoin stalls near $98,000 multiple times with long upper wicks, $98,000 acts as resistance.',
      ['Helps traders plan realistic take-profit targets', 'Warns beginners against buying straight into a wall', 'When cleanly broken, old resistance often becomes new support'],
      ['Strong breakouts can slice right through resistance', 'Price may overshoot briefly before reversing', 'Needs confirmation from candle closes and volume'],
      ['Buying right underneath major resistance', 'Expecting price to drop instantly on the first touch', 'Drawing too many messy lines across the chart'],
      'Mark the clearest ceiling on the XAU/USD (Gold) 1H chart using the horizontal line drawing tool.',
      'When price breaks cleanly above resistance and retests it, what can it turn into?',
      ['A permanently closed market', 'A new support zone', 'Zero liquidity', 'A bearish gap'],
      1, 'This classic role reversal is called Support-Resistance (S/R) flip.'),

    mk('ta-trendline', 'ta', 'What is Trendline?', 'Beginner', 3, 'trendline',
      'A trendline is a slanted line connecting two or more rising lows (in an uptrend) or falling highs (in a downtrend) to show the angle of price movement.',
      'Connecting three clean rising swing lows on BTC shows where buyers keep defending the uptrend.',
      ['Makes trend direction obvious at a glance', 'Highlights slowing momentum when broken', 'Simple to draw in seconds on any chart'],
      ['Can be drawn slightly differently by different traders', 'Steep trendlines break easily during pullbacks', 'Works poorly in choppy sideways markets'],
      ['Forcing a trendline through candle bodies to make it fit', 'Buying blindly on a single touch without confirmation', 'Drawing trendlines from only 1 point'],
      'Use the Trendline tool in Charts to connect 2–3 rising lows or falling highs on ETH/USDT.',
      'How do you draw a valid uptrend line?',
      ['Connect rising swing lows underneath price', 'Connect random candle tops', 'Draw vertically through news bars', 'Connect only two neighboring 1-minute candles'],
      0, 'An uptrend line links rising lows beneath price to represent ascending buyer support.'),

    mk('ta-breakout', 'ta', 'What are Breakouts and Breakdowns?', 'Beginner', 4, 'breakout',
      'A breakout happens when price pushes decisively ABOVE resistance. A breakdown happens when price falls decisively BELOW support.',
      'If Silver ranges between $30 and $31 for days and suddenly closes a strong 4H candle above $31 with heavy volume, that is a breakout.',
      ['Captures strong momentum moves early', 'Clear invalidation zone right back inside the range', 'Pairs naturally with volume confirmation'],
      ['Fakeouts (false breakouts) trap impatient traders', 'Volatile spikes can cause wider slippage', 'Chasing after a huge candle ruins Risk:Reward'],
      ['Buying the very first wick poke before candle close', 'Ignoring weak/low volume during a breakout', 'Skipping a wait for a calm pullback/retest'],
      'Scroll back on the BTC/USDT 4H chart and spot one real breakout and one fakeout.',
      'What often separates a healthier breakout from a weak fakeout?',
      ['Completely zero volume', 'Strong candle close beyond the level with higher volume', 'A weekend holiday', 'Ignoring all stop-losses'],
      1, 'Decisive candle closes supported by expanding volume show genuine participation.'),

    mk('ta-structure', 'ta', 'What is Market Structure?', 'Beginner', 4, 'hhll',
      'Market structure is the roadmap of swing highs and swing lows that tells you whether buyers, sellers, or neither currently control the chart.',
      'As long as an uptrend keeps making Higher Highs and Higher Lows, the structure remains bullish — even during small red pullbacks.',
      ['Helps avoid panic during normal pullbacks', 'Identifies trend shifts earlier than lagging indicators', 'Applies across every single market and timeframe'],
      ['Takes practice to ignore tiny noisy swings', 'Lower timeframes flip structure much more often', 'Requires patience waiting for confirmed closes'],
      ['Calling a full crash when price merely makes a healthy pullback', 'Mixing up 1-minute swings with 1-day structure', 'Ignoring the most recent protected low/high'],
      'On the 4H chart of Gold, circle the last 2 major swing highs and last 2 major swing lows.',
      'What tells you a healthy uptrend structure is still intact?',
      ['Lower highs and lower lows', 'Higher highs and higher lows', 'Zero price movement', 'Random overlapping Dojis'],
      1, 'An uptrend remains structurally intact while price prints higher highs (HH) and higher lows (HL).'),

    mk('ta-hhll', 'ta', 'What are Higher Highs and Lower Lows?', 'Beginner', 3, 'hhll',
      'Higher Highs (HH) mean each new peak rises above the last; Higher Lows (HL) mean each dip stays higher. Lower Highs (LH) and Lower Lows (LL) show the reverse — a downtrend.',
      'If BTC climbs $90k → dips $88k → climbs $94k → dips $91k, that sequence (HH/HL) clearly shows buyers pushing higher.',
      ['Crystal-clear, jargon-free trend reading', 'Needs zero complicated indicators', 'Immediately tells you when a trend weakens'],
      ['Only visible after swings form (slightly lagging)', 'Choppy sideways ranges mix HH and LL randomly', 'Beginners sometimes count tiny wicks as swings'],
      ['Ignoring the Higher Low break when an uptrend shifts', 'Zooming in too far on 1-minute charts', 'Drawing labels backwards during fast moves'],
      'Label the last 4 visible peaks and troughs on BTC/USDT (1D) as HH, HL, LH, or LL in your notes.',
      'Which sequence defines a classic downtrend?',
      ['Higher Highs & Higher Lows', 'Lower Highs & Lower Lows', 'Flat equal highs forever', 'Single green candle'],
      1, 'Lower Highs (LH) and Lower Lows (LL) confirm sellers are consistently pushing price lower.'),

    // ---------- 3. LIQUIDITY & MARKET CONCEPTS ----------
    mk('lq-what', 'liquidity', 'What is Liquidity?', 'Intermediate', 4, 'sweep',
      'Liquidity means how easily an asset can be bought or sold without sharply moving its price — and on charts, it refers to zones where many pending orders and stop-losses rest.',
      'Bitcoin and EUR/USD are highly liquid (easy to fill large trades). Tiny unknown coins are illiquid (prices jump wildly on small orders).',
      ['High liquidity keeps spreads tight and execution fair', 'Knowing order clusters explains sudden wicks', 'Helps avoid thin weekend traps'],
      ['Big participants often push price toward dense stop clusters', 'Liquidity hunts shake out tight stops', 'Harder to verify exact resting orders without depth tools'],
      ['Placing stop-losses at obvious round numbers with zero buffer', 'Trading low-liquidity assets during overnight hours', 'Confusing chart volume with hidden resting orders'],
      'Open Order Flow Pro or inspect spread differences between BTC/USDT and a smaller asset.',
      'What does "high liquidity" mean for a market?',
      ['You can buy or sell easily with minimal slippage', 'Price never moves at all', 'There are zero buyers', 'Fees are always 50%'],
      0, 'Deep liquidity lets trades fill quickly near the displayed market price.'),

    mk('lq-bsl', 'liquidity', 'What is Buy-Side Liquidity?', 'Intermediate', 3, 'sweep',
      'Buy-Side Liquidity (BSL) is the pool of buy orders (mostly short-sellers’ stop-losses and breakout buyers) sitting ABOVE obvious swing highs and equal highs.',
      'If Gold stops three times right at $2,700, thousands of stop orders likely sit just above $2,700 — creating a magnet of buy-side liquidity.',
      ['Explains why price often pokes just above resistance', 'Helps avoid placing stops tightly right on equal highs', 'Useful for spotting exhaustion spikes'],
      ['Price can sweep BSL and STILL keep rallying higher', 'Invisible on simple charts without understanding structure', 'Requires strict confirmation before reacting'],
      ['Shorting automatically the second price crosses a high', 'Assuming every breakout is a trap', 'Ignoring higher-timeframe bullish momentum'],
      'Look at any 4H chart and mark the clearest set of "equal highs" where BSL might be resting.',
      'Where does Buy-Side Liquidity typically sit?',
      ['Below obvious swing lows', 'Above obvious swing highs and equal highs', 'Exactly in the middle of a range', 'Outside trading hours only'],
      1, 'Short stop-losses and breakout buy stops cluster just above visible highs.'),

    mk('lq-ssl', 'liquidity', 'What is Sell-Side Liquidity?', 'Intermediate', 3, 'sweep',
      'Sell-Side Liquidity (SSL) is the pool of sell orders (mostly buyers’ stop-losses and breakdown sellers) sitting BELOW obvious swing lows and equal lows.',
      'When BTC bounces twice from $92,000, long traders place stops just under $92,000 — forming a sell-side liquidity pool.',
      ['Explains sharp downward wicks that bounce right back up', 'Helps place smarter stops with ATR buffers', 'Highlights potential demand reclamation zones'],
      ['Price can slice straight through SSL during panic selloffs', 'Never guaranteed to bounce', 'Needs strong reclaim candle confirmation'],
      ['Buying blindly just because price dipped below support', 'Forgetting news catalysts during heavy breakdowns', 'Risking too much hoping for a reversal'],
      'Spot two equal lows on ETH/USDT (1H) and watch whether wicks dip underneath and reclaim quickly.',
      'Who mostly creates Sell-Side Liquidity beneath swing lows?',
      ['Buyers’ stop-losses and breakdown sellers', 'Central banks closing accounts', 'Long-term miners only', 'No one — it is random'],
      0, 'Stop-loss sells from long traders and fresh breakdown short entries cluster beneath swing lows.'),

    mk('lq-sweep', 'liquidity', 'What is Liquidity Sweep?', 'Intermediate', 4, 'sweep',
      'A liquidity sweep happens when price briefly spikes past a major high or low to trigger resting stop orders, then quickly reverses back inside the range leaving a long wick.',
      'Gold spikes $5 above a weekly high, triggers stops, closes the 1H candle back below resistance, and drifts lower.',
      ['Clear visual footprint (wick spike + fast reclaim)', 'Helps avoid getting tricked by fake breakouts', 'Tight structural invalidation beyond the sweep wick'],
      ['Sometimes what looks like a sweep turns into a real breakout', 'Requires patience waiting for the close back inside', 'Fast spikes can widen spreads briefly'],
      ['Entering before the candle closes back inside the range', 'Chasing after price already dropped far away', 'Sweeping into counter-trend news without stops'],
      'Find one long wick that poked past a prior high/low and immediately closed back inside on BTC 4H.',
      'What visually characterizes a liquidity sweep?',
      ['Price moves smoothly sideways with no wicks', 'A brief spike beyond a level followed by a quick close back inside', 'Markets shutting down for a week', 'Zero volume forever'],
      1, 'The defining clue is the quick wick raid beyond a key level followed by reclamation.'),

    mk('lq-ob', 'liquidity', 'What is Order Block?', 'Intermediate', 4, 'ob',
      'An Order Block is the last opposite-colored candle right before a fast, powerful move that breaks structure — a zone where large orders may have entered.',
      'If price prints a small red candle, then explodes upward breaking a prior high, traders watch that red candle zone if price calmly returns later.',
      ['Offers defined, compact zones for analysis', 'Works well combined with HTF bias and volume', 'Clear invalidation edge on the far side of the zone'],
      ['Not every order block holds — many fail in choppy markets', 'Different traders mark slightly different candle boundaries', 'Works poorly without a clear structure break'],
      ['Drawing dozens of tiny 1-minute order blocks everywhere', 'Entering limit orders blindly without reaction', 'Ignoring major upcoming macro news'],
      'Identify one strong upward impulse on BTC (4H) and highlight the last red candle before it.',
      'What makes a candle zone worth noting as a possible Order Block?',
      ['It led to a strong move that broke market structure', 'It was the smallest Doji in a quiet range', 'It happened randomly with zero follow-through', 'It appeared on a closed weekend'],
      0, 'An order block is only meaningful when it precedes decisive displacement and a structure break.'),

    mk('lq-fvg', 'liquidity', 'What is Fair Value Gap (FVG)?', 'Intermediate', 4, 'fvg',
      'A Fair Value Gap (FVG) is a 3-candle price imbalance where the middle candle moves so fast that the first candle’s wick and third candle’s wick do not overlap.',
      'When news pushes BTC straight up, leaving empty space between Candle 1 high and Candle 3 low, price often revisits part of that gap later.',
      ['Objective 3-candle rule — easy to spot consistently', 'Highlights momentum urgency and possible pullback zones', 'Great visual teaching tool for imbalances'],
      ['Many FVGs stay unfilled for weeks in runaway trends', 'Price may blow straight past an FVG without stopping', 'Low-timeframe FVGs carry much less weight'],
      ['Expecting 100% of gaps to fill immediately', 'Trading against a huge trend solely to catch an FVG', 'Ignoring support/resistance overlap'],
      'Zoom into a fast rally on XAU/USD (1H) and look for 3 candles where Candle 1 and 3 wicks do not touch.',
      'How many candles form a standard Fair Value Gap?',
      ['1 candle', '2 candles', '3 candles', '10 candles'],
      2, 'An FVG is measured across a 3-candle sequence between candle 1 and candle 3 wicks.'),

    mk('lq-sd', 'liquidity', 'What is Supply and Demand?', 'Intermediate', 3, 'ob',
      'Demand zones are areas where strong buyers aggressively pushed price up; Supply zones are areas where strong sellers aggressively pushed price down.',
      'If ETH rockets away from $3,000 twice as fast as it arrived, traders remember $3,000 as a fresh Demand zone.',
      ['Focuses on the core economics driving every price chart', 'Fresh untouched zones often show stronger reactions', 'Clean risk boundaries at the zone edges'],
      ['Each time a zone is tested, it gets weaker', 'Zones can be wide on volatile crypto assets', 'Needs patience to let price come back'],
      ['Treating a zone tested 6 times as still fresh', 'Ignoring overall macro trend direction', 'Skipping stop-loss protection below the zone'],
      'Compare a fresh demand zone vs. a heavily retested support zone on any 4H chart.',
      'What happens to a supply or demand zone after many repeated retests?',
      ['It becomes indestructible', 'It generally weakens as resting orders get filled', 'It disappears from history', 'Volume becomes infinite'],
      1, 'Each retest consumes resting orders in that zone, making a break more likely over time.'),

    mk('lq-vol', 'liquidity', 'What is Volume?', 'Beginner', 3, 'vol',
      'Volume measures how much of an asset was traded during a single candle or time period. It shows how much energy and participation sits behind a price move.',
      'A breakout with 2× normal volume shows strong crowd agreement; a breakout on tiny volume often fades quickly.',
      ['Confirms whether breakouts have real conviction', 'Warns of low-liquidity holiday/weekend moves', 'Built into almost every NexoPulse chart automatically'],
      ['Spot crypto volume varies across different exchanges', 'Huge volume at the end of a crash can mean panic exhaustion', 'Spot Forex uses tick volume instead of centralized share volume'],
      ['Ignoring volume entirely when judging breakouts', 'Assuming huge volume always means price goes up', 'Comparing midnight volume to peak US-session volume'],
      'Turn on Volume Bars in Charts and notice which candles have the tallest spikes.',
      'What does unusually high volume on a clean breakout usually suggest?',
      ['Strong participation and conviction behind the move', 'The market is broken', 'Zero buyers exist', 'Guaranteed future profits'],
      0, 'High volume indicates stronger participation confirming price movement — though never guaranteeing outcome.'),

    // ---------- 4. TRADING INDICATORS ----------
    mk('ind-rsi', 'indicators', 'What is RSI?', 'Beginner', 3, 'rsi',
      'RSI (Relative Strength Index) is a momentum gauge moving between 0 and 100. Above 70 is called "overbought," and below 30 is called "oversold."',
      'If BTC drops quickly and RSI falls to 26, selling momentum is stretched — traders watch for stabilization rather than panicking.',
      ['Simple 0–100 scale easy for beginners to read', 'Great for spotting momentum divergence', 'Helps avoid chasing overheated moves'],
      ['Strong trends can stay overbought (>70) for a long time', 'Produces false reversal hints inside roaring trends', 'Lagging indicator based strictly on past closes'],
      ['Selling automatically whenever RSI crosses 70', 'Ignoring the trend direction', 'Using RSI alone with zero support/resistance'],
      'Open Charts, click fx Indicators → RSI (14), and check where BTC sits between 30 and 70.',
      'What does an RSI reading below 30 traditionally indicate?',
      ['Asset is closed', 'Selling momentum may be stretched (oversold)', 'Guaranteed instant double', 'Volume is zero'],
      1, 'Readings under 30 suggest oversold momentum — a cue to watch for structure, not a blind buy signal.'),

    mk('ind-macd', 'indicators', 'What is MACD?', 'Beginner', 4, 'ma',
      'MACD compares a fast moving average (12 EMA) and slow moving average (26 EMA) to show trend direction and shifting momentum using a Signal line and Histogram bars.',
      'When green histogram bars grow taller above zero, upward momentum is accelerating.',
      ['Combines trend AND momentum visually', 'Histogram shows slowing energy early', 'Works well on 1H, 4H, and 1D charts'],
      ['Lags during sudden sharp V-shaped reversals', 'Gives whipsaw crossovers in sideways ranges', 'Confusing if used on ultra-noisy 1m charts'],
      ['Trading every tiny crossover blindly in a flat market', 'Forgetting to align with higher-timeframe trend', 'Ignoring price structure and key levels'],
      'Toggle MACD inside the Charts fx menu and compare green vs. red histogram phases to price trends.',
      'When does MACD often produce the most frustrating false signals?',
      ['During strong steady trends', 'During flat, choppy sideways ranges', 'Never', 'When markets are closed'],
      1, 'Trend-following indicators like MACD frequently whipsaw inside sideways consolidation.'),

    mk('ind-ma', 'indicators', 'What are Moving Averages?', 'Beginner', 3, 'ma',
      'Moving Averages smooth out jagged price noise by plotting the average closing price over recent candles (e.g., EMA 20, EMA 50, SMA 200).',
      'Traders watch EMA 50 above EMA 200 as a bullish bias, and pullbacks toward EMA 20 in healthy trends.',
      ['Instantly reveals underlying trend direction', 'Acts as smooth dynamic support/resistance', 'EMA reacts faster; SMA gives a calmer baseline'],
      ['Always lags behind live price action', 'Whipsaws badly during sideways consolidation', 'Many different periods can conflict'],
      ['Using moving averages to call exact tops and bottoms', 'Switching periods constantly to fit past winners', 'Ignoring horizontal support/resistance'],
      'Enable EMA (20) and EMA (50) on the Strategy Builder chart and watch how price reacts around them.',
      'What is the main difference between EMA and SMA?',
      ['EMA gives more weight to recent prices so it reacts faster', 'SMA is only for Gold', 'EMA never drops', 'There is no difference'],
      0, 'Exponential Moving Averages react faster to recent price changes than Simple Moving Averages.'),

    mk('ind-bb', 'indicators', 'What are Bollinger Bands?', 'Intermediate', 3, 'breakout',
      'Bollinger Bands wrap an upper and lower volatility envelope around a middle 20-period moving average. Bands squeeze tight when markets are quiet and expand when volatile.',
      'A tight "Bollinger Squeeze" often warns that a sharp move could be building soon — though it does not tell you which direction.',
      ['Visually tracks volatility expansion and contraction', 'Highlights stretched prices relative to recent average', 'Simple dynamic range reference'],
      ['Price can "walk the band" for long stretches in strong trends', 'A squeeze does NOT predict direction by itself', 'Needs confirmation from structure or volume'],
      ['Selling just because price touched the upper band in a bull run', 'Assuming every squeeze breaks upward', 'Skipping stop-losses during band expansions'],
      'Turn on Bollinger Bands in Charts and look for the narrowest squeeze over the past 100 candles.',
      'What does a very narrow Bollinger Band "squeeze" suggest?',
      ['Low recent volatility — a larger move may be ahead', 'The exchange is shutting down', 'Guaranteed uptrend', 'Zero spread forever'],
      0, 'Squeezes reflect compressed volatility, often followed by volatility expansion in either direction.'),

    mk('ind-vwap', 'indicators', 'What is VWAP?', 'Intermediate', 3, 'ma',
      'VWAP (Volume-Weighted Average Price) shows the average price weighted by trading volume — widely used by institutional desks as a fair-value intraday benchmark.',
      'When price trades firmly above VWAP with steady volume, intraday buyers hold the average edge.',
      ['Weights price by real volume participation', 'Strong intraday fair-value reference', 'Helps avoid overpaying during sudden spikes'],
      ['Most useful intraday (1m–1H), less meaningful over months', 'Can give noisy crosses in flat lunch-hour sessions', 'Spot forex uses estimated tick volume'],
      ['Treating VWAP as a magical unbreakable wall', 'Using VWAP alone on multi-month charts', 'Ignoring higher-timeframe levels'],
      'Open the Strategy Builder, click fx Indicators → VWAP, and observe where price sits relative to the line.',
      'Why does VWAP differ from a standard Simple Moving Average?',
      ['VWAP weights each price by its trading volume', 'VWAP ignores closing prices', 'VWAP only works on Sundays', 'VWAP predicts exact future prices'],
      0, 'Weighting by volume gives VWAP a fairer picture of where the bulk of trading occurred.'),

    // ---------- 5. RISK MANAGEMENT ----------
    mk('r-sl', 'risk', 'What is Stop Loss?', 'Beginner', 3, 'rr',
      'A Stop Loss is a pre-planned exit price that automatically closes a losing trade before a small mistake turns into a devastating loss.',
      'If you buy BTC at $95,000 and set your Stop Loss at $93,500, you know your planned risk is $1,500 per BTC before entering.',
      ['Protects trading capital and prevents account blowups', 'Removes panic and guesswork during drops', 'Required foundation for any real trading plan'],
      ['Fast news gaps can occasionally slip past a stop price', 'Stops placed too tightly get clipped by normal noise', 'Takes discipline not to move stops wider'],
      ['Trading with zero stop-loss ("it will come back eventually")', 'Dragging your stop further away to avoid accepting a loss', 'Placing stops right inside normal volatility noise'],
      'Open the Risk Calculator tab and enter a practice entry and stop-loss to see your exact dollar risk.',
      'What is the #1 purpose of a Stop Loss?',
      ['To guarantee winning trades', 'To cap potential loss on a trade when the idea is wrong', 'To pay smaller taxes', 'To increase leverage automatically'],
      1, 'A stop-loss caps planned downside risk when market structure invalidates your trade idea.'),

    mk('r-tp', 'risk', 'What is Take Profit?', 'Beginner', 2, 'rr',
      'A Take Profit (TP) is a pre-set exit level that locks in gains automatically when price reaches your planned target (like resistance or 2R/3R).',
      'Many traders scale out in stages: taking partial profit at TP1, moving focus at TP2, and letting a runner aim for TP3.',
      ['Locks in profits before sudden reversals erase them', 'Reduces emotional greed and hesitation', 'Works great with tiered TP1–TP3 plans'],
      ['Price can keep climbing right after you exit', 'Setting TP too far away can cause winning trades to turn red', 'Requires realistic structure-based placement'],
      ['Moving Take Profit further away out of greed right before it hits', 'Never taking profit hoping for a 10× miracle', 'Setting random dollar goals ignoring chart resistance'],
      'On any chart, identify a logical resistance zone that could serve as a realistic TP1 target.',
      'Why do disciplined traders pre-define Take Profit levels?',
      ['To lock in gains systematically without greed taking over', 'To force every trade to stay open forever', 'To ignore market structure', 'To avoid stop-losses'],
      0, 'Clear targets lock in profits objectively before unexpected reversals.'),

    mk('r-rr', 'risk', 'What is Risk-to-Reward Ratio?', 'Beginner', 4, 'rr',
      'Risk-to-Reward (R:R) compares how much you could lose (to Stop Loss) versus how much you aim to gain (to Take Profit).',
      'Risking $100 to aim for $300 is a 1:3 R:R ratio. Even winning just 4 out of 10 trades (+$1,200 vs -$600) ends up solidly profitable before fees!',
      ['Lets you be profitable even with a 40%–50% win rate', 'Forces selectivity — skip weak trades with poor upside', 'Objective math you can verify before entering'],
      ['Very high R:R targets (like 1:10) hit much less often', 'Spread and fees slightly lower real-world reward', 'Does NOT guarantee your target will be reached'],
      ['Risking $500 just to make $100 (1:0.2 R:R)', 'Faking unrealistic TP targets just to look good on paper', 'Ignoring win rate alongside R:R'],
      'Test a 1:2 and a 1:3 setup inside the NexoPulse Risk Calculator right now.',
      'With a 1:3 R:R ratio (before fees), risking $100 aims for what profit?',
      ['$33', '$100', '$300', '$1,000'],
      2, 'A 1:3 R:R means the reward target is 3× larger than the planned stop-loss risk.'),

    mk('r-sizing', 'risk', 'What is Position Sizing?', 'Beginner', 4, 'rr',
      'Position Sizing calculates the exact number of coins, shares, or units to buy so that if your stop-loss hits, you only lose a small fixed percentage (like 1%) of your account.',
      'Formula: Position Size = (Account × Risk %) ÷ |Entry − Stop Loss|. With $1,000 risking 1% ($10) and a $50 stop distance, size = 0.2 units.',
      ['Keeps every single loss survivable and consistent', 'Prevents one bad trade from wiping out months of progress', 'Automatically adjusts smaller when stops are wider'],
      ['Requires 10 seconds of math before every order', 'Exchange minimum order sizes can affect tiny accounts', 'Cannot stop sudden overnight price gaps'],
      ['Always buying the exact same dollar amount regardless of stop distance', 'Risking 25%–50% of an account on a "sure thing"', 'Rounding sizes upward emotionally'],
      'Use NexoPulse’s Risk Calculator with $1,000 balance and 1% risk to find your exact unit size.',
      'Which rule helps prevent a losing streak from destroying a trading account?',
      ['Doubling down after every loss', 'Risking a small fixed percentage (e.g., 0.5%–1.5%) per trade', 'Never using a stop-loss', 'Trading every single 1-minute candle'],
      1, 'Small consistent risk per trade ensures even a rough losing streak remains recoverable.'),

    mk('r-lev', 'risk', 'What is Leverage?', 'Beginner', 4, 'rr',
      'Leverage lets you borrow funds to control a larger position than your cash deposit (e.g., 10× leverage controls $1,000 with just $100 margin).',
      'With 10× leverage, a +5% move makes +50% on margin — BUT a −10% move wipes out 100% of your margin (liquidation)!',
      ['Increases capital efficiency for experienced traders', 'Allows proper sizing across calm Forex pairs', 'Does not increase dollar risk IF position size is calculated properly'],
      ['Magnifies losses and liquidation risk dramatically', 'Adds funding/overnight interest fees', 'Triggers intense stress and panic decisions'],
      ['Using 20×–100× leverage as a complete beginner', 'Confusing margin deposit with total position size', 'Ignoring liquidation price and funding rates'],
      'Calculate how small a price drop wipes out a 10× vs. 2× leveraged position — notice the huge difference!',
      'What happens to a 10× leveraged position if price drops 10% against you?',
      ['Nothing changes', 'You lose roughly 100% of your margin (liquidation)', 'You gain 10%', 'Your stop-loss doubles'],
      1, 'Leverage multiplies BOTH gains and losses equally — a −10% move at 10× wipes out your margin.'),

    mk('r-psych', 'risk', 'What is Trading Psychology?', 'Beginner', 4, 'default',
      'Trading psychology is how fear, greed, impatience, and frustration shape your decisions when real money moves up and down.',
      'Revenge trading (jumping right back in after a loss to "win it back") destroys far more accounts than bad chart analysis.',
      ['Calm mindset keeps you following your written rules', 'Journaling exposes emotional patterns early', 'Separates disciplined process from random outcome'],
      ['Hardest skill in trading — takes months of repetition', 'Fatigue and stress weaken decision quality fast', 'Social media hype fuels FOMO (fear of missing out)'],
      ['Checking P&L every 10 seconds mid-trade', 'Chasing green candles out of FOMO', 'Breaking rules after two wins feeling invincible'],
      'Log one demo trade in the Trading Journal and record your exact emotion before and after closing it.',
      'What is "revenge trading"?',
      ['Calmly pausing after a loss to review your journal', 'Jumping straight back into risky trades out of anger to recover a loss', 'Taking partial profit at TP1', 'Backtesting a strategy'],
      1, 'Revenge trading is driven by emotion and frequently compounds small losses into major damage.'),

    mk('r-manage', 'risk', 'How to Manage Trading Risk?', 'Beginner', 4, 'rr',
      'Managing risk is combining small risk per trade, hard stop-losses, realistic targets, max daily loss limits, and avoiding correlated over-exposure.',
      'A practical starter checklist: max 1% risk per trade, max 2%–3% daily loss limit, stop after 2 straight losses, and never risk more than you can afford to lose.',
      ['Builds long-term survival and calm consistency', 'Prevents catastrophic emotional meltdowns', 'Keeps learning enjoyable and sustainable'],
      ['Feels slower than gambling big sizes', 'Requires strict self-control to stop for the day', 'May miss occasional wild moves while sitting flat'],
      ['Holding 3 nearly identical crypto longs at the same time (triple risk!)', 'Ignoring fees and slippage', 'Treating trading like entertainment instead of risk management'],
      'Write down your personal 3-line Risk Rulebook (max risk/trade, max daily loss, max trades/day).',
      'If you hold BTC, ETH, and SOL long all at once, what hidden risk do you face?',
      ['Zero risk because they are different names', 'Correlated risk — they often drop sharply together', 'Guaranteed hedge', 'Free leverage'],
      1, 'Major cryptocurrencies frequently move together during selloffs, multiplying combined risk.'),

    // ---------- 6. TRADING STRATEGIES ----------
    mk('st-scalp', 'strategies', 'What is Scalping?', 'Intermediate', 3, 'vol',
      'Scalping is taking many quick trades lasting seconds to minutes on 1m–5m charts to capture tiny price moves.',
      'A scalper might enter BTC on a sharp 1m volume spike, exit 3 minutes later for a tiny gain, and repeat.',
      ['No overnight gap risk', 'Many practice opportunities per session', 'Short screen-time exposure per trade'],
      ['Very stressful and fast-paced', 'Trading fees and spreads eat profits rapidly', 'High rate of false signals on noisy 1m charts'],
      ['Starting your trading journey with 1m scalping', 'Ignoring fees on 20 trades per day', 'Widening stops when a tiny scalp goes red'],
      'Compare the noise on a 1m chart vs. a 4H chart for BTC/USDT in Charts.',
      'Why is scalping usually difficult for complete beginners?',
      ['Fees, fast emotions, and noisy 1m charts cause frequent mistakes', 'It only works once per year', 'There are no charts', 'Positions last 6 months'],
      0, 'Speed, spread/fee drag, and emotional pressure make scalping tough before mastering basics.'),

    mk('st-day', 'strategies', 'What is Day Trading?', 'Intermediate', 3, 'breakout',
      'Day trading means opening and closing all positions within the same trading day (typically using 15m–1H charts) so nothing is held overnight.',
      'A Gold day trader watches the London/New York overlap, plans 1–2 high-quality setups, and closes flat before bedtime.',
      ['Avoids overnight news gaps', 'Clear start and end to the trading day', 'Balanced speed compared to hectic scalping'],
      ['Requires dedicated focus during active sessions', 'Temptation to overtrade out of boredom', 'Still sensitive to intraday macro news spikes'],
      ['Taking 10 mediocre setups just to feel busy', 'Skipping the daily economic calendar check', 'Holding a losing day trade overnight "hoping"'],
      'Check the Economic Calendar tab before imagining a day-trading session to spot high-impact news times.',
      'What defines Day Trading?',
      ['Holding shares for 10 years', 'Entering and closing trades within the same trading day', 'Trading only once a decade', 'Ignoring stop-losses'],
      1, 'Day traders close all positions before the session ends to avoid overnight risk.'),

    mk('st-swing', 'strategies', 'What is Swing Trading?', 'Beginner', 3, 'hhll',
      'Swing trading holds positions for several days to a few weeks, capturing medium-sized "swings" on cleaner 4H and 1D charts.',
      'A swing trader spots Gold bouncing cleanly from daily support and targets resistance 5 days later.',
      ['Calm, beginner-friendly pace (check charts once or twice a day)', 'Cleaner structure with less random noise', 'Lower fee impact than frequent scalping'],
      ['Exposed to overnight and weekend price gaps', 'Requires patience waiting days for setups', 'Wider stop-losses need carefully reduced sizing'],
      ['Constantly peeking at 1m charts during a 1D swing trade', 'Over-leveraging overnight holds', 'Getting shaken out by small normal pullbacks'],
      'Practice marking one 4H–1D swing setup on XAU/USD inside the Strategy Builder.',
      'Which trading style is typically calmest and most beginner-friendly?',
      ['1-minute scalping', 'Swing trading on higher timeframes (4H / 1D)', '100× news gambling', 'Unplanned random clicks'],
      1, 'Higher-timeframe swing trading offers cleaner structure and calmer decision making.'),

    mk('st-trend', 'strategies', 'What is Trend Following?', 'Beginner', 3, 'ma',
      'Trend following means trading in the direction of an already established trend (buying pullbacks in uptrends, avoiding fights against strong rallies).',
      'Waiting for BTC to pull back calmly near EMA 20 inside a clear HH/HL uptrend rather than guessing the top.',
      ['Aligns with institutional momentum', 'Simple, repeatable rules easy to backtest', 'Avoids dangerous "catching falling knives"'],
      ['Late entries if a trend is already exhausting', 'Gives small whipsaw losses when ranges begin', 'Misses the very first bar of reversals'],
      ['Trying to short strong bull runs because "it feels too high"', 'Moving stops too close inside normal pullbacks', 'Quitting the strategy after one sideways week'],
      'Run the built-in "BTC RSI + EMA200 Dip" template inside the Strategy Builder to test trend following.',
      'What is the core philosophy of Trend Following?',
      ['Always fight the strongest move', 'Align trades with the established market direction', 'Only trade during holidays', 'Predict exact tops daily'],
      1, 'Trend followers wait for confirmation and ride established momentum rather than guessing reversals.'),

    mk('st-breakout', 'strategies', 'What is Breakout Trading?', 'Intermediate', 3, 'breakout',
      'Breakout trading enters when price exits a well-defined consolidation range or pattern with momentum and volume confirmation.',
      'After Silver coils tightly inside a triangle for days, a decisive close above resistance with expanding volume starts a breakout idea.',
      ['Captures explosive moves straight out of compression', 'Clear risk boundary just inside the range', 'Works across Crypto, Gold, and Forex'],
      ['Fakeouts are common, especially on low volume', 'Wide breakout candles can hurt R:R if chased', 'Requires patience during boring sideways squeezes'],
      ['Chasing candles already far above the breakout point', 'Ignoring weak volume', 'Never testing a retest-confirmation approach'],
      'Backtest the "Gold EMA Cross Breakout" template in the Strategy Builder and inspect the Win Rate.',
      'What common trap should breakout traders always guard against?',
      ['Fakeouts (false breakouts that snap right back inside the range)', 'Having a stop-loss', 'Checking volume', 'Using a trading journal'],
      0, 'Fakeouts happen frequently; candle-close confirmation, volume, and stops reduce their damage.')
  ];

  const EXERCISES = [
    { id: 'ex-1', title: 'Spot the Trend on 3 Assets', desc: 'Open Charts and label BTC/USDT, XAU/USD (Gold), and EUR/USD on the 1D timeframe as Bullish, Bearish, or Sideways.', route: 'charts' },
    { id: 'ex-2', title: 'Draw 1 Support & 1 Resistance Zone', desc: 'Use the horizontal line tool on BTC/USDT (4H) to mark a clear floor (support) and ceiling (resistance).', route: 'technical' },
    { id: 'ex-3', title: 'Calculate a 1% Risk Trade', desc: 'Open the Risk Calculator with a $1,000 demo balance and 1% risk. Verify exact units for a 1:2.5 R:R idea.', route: 'calculator' },
    { id: 'ex-4', title: 'Test a Beginner Strategy in Backtester', desc: 'Run the "BTC RSI + EMA200 Dip" template inside Strategy Builder and check the Win Rate & Max Drawdown.', route: 'strategy' },
    { id: 'ex-5', title: 'Check High-Impact Macro News', desc: 'Visit Calendar & News to find the next CPI, FOMC, or NFP release so you know when volatility spikes.', route: 'calendar' },
    { id: 'ex-6', title: 'Log 1 Demo Practice Trade', desc: 'Execute a virtual demo trade and record your entry, reason, and emotion inside the Trading Journal.', route: 'journal' }
  ];

  TV.curriculum = { CATEGORIES, LESSONS, EXERCISES, diagramSvg };
})(window.TV = window.TV || {});
