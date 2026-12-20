/* NexoPulse – View 15: Learning for Beginners (Interactive Candlestick & Chart Pattern Library + Quiz) */
(function (TV) {
  const LEARNED_KEY = 'np_beginner_learned';
  let tab = 'all'; // 'all' | 'candles' | 'charts' | 'learned'
  let biasFilter = 'all'; // 'all' | 'bullish' | 'bearish' | 'neutral'
  let searchQ = '';
  let quizState = null; // { targetId, options, answered, correct, score, total }

  function loadLearned() {
    try { return JSON.parse(localStorage.getItem(LEARNED_KEY) || '[]'); } catch (_) { return []; }
  }
  function saveLearned(arr) {
    try { localStorage.setItem(LEARNED_KEY, JSON.stringify(arr)); } catch (_) {}
  }
  function toggleLearned(id) {
    const list = loadLearned();
    const idx = list.indexOf(id);
    if (idx >= 0) list.splice(idx, 1);
    else list.push(id);
    saveLearned(list);
  }

  // Helper to draw a crisp SVG candle
  function cndl(x, hi, lo, o, c, w) {
    const up = c <= o; // SVG Y goes downward
    const col = up ? '#10b981' : '#ef4444';
    const top = Math.min(o, c);
    const bh = Math.max(2.5, Math.abs(c - o));
    const bw = w || 14;
    return `<line x1="${x}" y1="${hi}" x2="${x}" y2="${lo}" stroke="${col}" stroke-width="2"/><rect x="${x - bw / 2}" y="${top}" width="${bw}" height="${bh}" rx="1.5" fill="${col}"/>`;
  }

  const PATTERNS = [
    // ---- 12 CANDLESTICK PATTERNS ----
    {
      id: 'cp-hammer', type: 'candles', name: 'Hammer', bias: 'bullish', kind: 'Bullish Reversal', candles: '1 Candle',
      svg: () => cndl(35, 36, 86, 42, 46, 16) + cndl(65, 22, 74, 30, 32, 16) + cndl(95, 16, 44, 38, 22, 16),
      raw: () => `<line x1="25" y1="68" x2="55" y2="68" stroke="#64748b" stroke-dasharray="3,3" stroke-width="1"/>` + cndl(24, 24, 52, 28, 46, 12) + cndl(46, 36, 62, 40, 56, 12) + cndl(70, 44, 88, 52, 47, 16) + cndl(96, 20, 50, 46, 26, 12),
      def: 'A small body near the top of the candle with a long lower wick (at least 2× the body) appearing after a downtrend.',
      spot: 'Long lower tail shows sellers pushed price sharply down, then buyers rejected those lows and drove it back up.',
      best: 'Most reliable right at major horizontal support, moving averages, or Fibonacci retracement zones.',
      mistake: 'Buying a hammer blindly in the middle of a steep crash without waiting for a green confirmation candle.'
    },
    {
      id: 'cp-inv-hammer', type: 'candles', name: 'Inverted Hammer', bias: 'bullish', kind: 'Bullish Reversal', candles: '1 Candle',
      raw: () => `<line x1="25" y1="74" x2="100" y2="74" stroke="#64748b" stroke-dasharray="3,3" stroke-width="1"/>` + cndl(26, 26, 54, 30, 48, 12) + cndl(48, 44, 70, 48, 66, 12) + cndl(72, 34, 74, 70, 62, 16) + cndl(96, 36, 64, 60, 40, 12),
      def: 'A small body near the bottom with a long upper wick occurring at the bottom of a downtrend.',
      spot: 'Buyers tested higher prices during the session — wait for the next candle to close above the body to confirm.',
      best: 'Near multi-touch support with oversold RSI (< 35).',
      mistake: 'Confusing it with a Shooting Star (which looks identical but forms at the TOP of an uptrend!).'
    },
    {
      id: 'cp-hanging-man', type: 'candles', name: 'Hanging Man', bias: 'bearish', kind: 'Bearish Warning', candles: '1 Candle',
      raw: () => `<line x1="25" y1="28" x2="100" y2="28" stroke="#64748b" stroke-dasharray="3,3" stroke-width="1"/>` + cndl(26, 50, 78, 72, 54, 12) + cndl(48, 34, 60, 56, 38, 12) + cndl(72, 26, 68, 30, 38, 16) + cndl(96, 36, 68, 40, 62, 12),
      def: 'Shaped like a Hammer (long lower wick, small top body), but appears at the TOP of an uptrend.',
      spot: 'Signals buyers lost smooth control and sellers briefly dragged price far lower — warning of weakening demand.',
      best: 'At clear resistance or after an extended parabolic rally.',
      mistake: 'Shorting immediately before a red candle closes below the Hanging Man body.'
    },
    {
      id: 'cp-shooting-star', type: 'candles', name: 'Shooting Star', bias: 'bearish', kind: 'Bearish Reversal', candles: '1 Candle',
      raw: () => `<line x1="20" y1="22" x2="104" y2="22" stroke="#64748b" stroke-dasharray="3,3" stroke-width="1"/>` + cndl(26, 46, 76, 70, 52, 12) + cndl(48, 32, 58, 54, 36, 12) + cndl(72, 14, 52, 40, 48, 16) + cndl(96, 46, 78, 50, 72, 12),
      def: 'A small lower body with a long upper wick (≥2× body) formed after an uptrend.',
      spot: 'Price spiked higher to test resistance, then sellers slammed it all the way back down to the open/low.',
      best: 'Clean rejection wick piercing above a key resistance level on high volume.',
      mistake: 'Trading it inside a sideways range where long wicks happen randomly.'
    },
    {
      id: 'cp-doji', type: 'candles', name: 'Doji', bias: 'neutral', kind: 'Indecision', candles: '1 Candle',
      raw: () => cndl(30, 30, 66, 60, 36, 13) + `<line x1="60" y1="18" x2="60" y2="78" stroke="#f59e0b" stroke-width="2"/><line x1="48" y1="48" x2="72" y2="48" stroke="#f59e0b" stroke-width="3.2"/>` + cndl(90, 34, 72, 40, 64, 13),
      def: 'Open and Close are virtually identical, creating a cross or plus shape.',
      spot: 'Buyers and sellers fought to a standstill — often hints at momentum exhaustion or a pause before breakout.',
      best: 'At major weekly/daily turning points alongside RSI divergence.',
      mistake: 'Treating every Doji as a reversal — most Dojis in mid-range simply mean consolidation.'
    },
    {
      id: 'cp-marubozu', type: 'candles', name: 'Bullish Marubozu', bias: 'bullish', kind: 'Strong Continuation', candles: '1 Candle',
      raw: () => cndl(30, 56, 78, 72, 60, 12) + `<rect x="52" y="16" width="22" height="58" rx="1.5" fill="#10b981"/>` + cndl(94, 12, 34, 28, 16, 12),
      def: 'A tall, full green candle with virtually no upper or lower wicks (opens at the low, closes at the high).',
      spot: 'Signals total buyer conviction and urgency throughout the entire period.',
      best: 'Breaking above a consolidation range or horizontal resistance on expanding volume.',
      mistake: 'Chasing it after several consecutive large green bars when pullback risk is elevated.'
    },
    {
      id: 'cp-bull-engulf', type: 'candles', name: 'Bullish Engulfing', bias: 'bullish', kind: 'Bullish Reversal', candles: '2 Candles',
      raw: () => cndl(24, 30, 58, 34, 52, 12) + cndl(48, 44, 68, 48, 64, 13) + cndl(72, 26, 76, 70, 32, 19) + cndl(98, 16, 40, 32, 20, 12),
      def: 'A small red candle followed immediately by a larger green candle whose body completely engulfs the prior red body.',
      spot: 'Shows a decisive flip in session control from sellers to aggressive buyers.',
      best: 'After a clean downtrend into demand/support with rising volume.',
      mistake: 'Ignoring wick rejection above or entering when the candle is already dangerously overextended.'
    },
    {
      id: 'cp-bear-engulf', type: 'candles', name: 'Bearish Engulfing', bias: 'bearish', kind: 'Bearish Reversal', candles: '2 Candles',
      raw: () => cndl(24, 48, 76, 70, 52, 12) + cndl(48, 30, 54, 48, 34, 13) + cndl(72, 22, 74, 28, 68, 19) + cndl(98, 60, 86, 66, 80, 12),
      def: 'A small green candle followed by a large red candle whose body fully wraps around the previous green body.',
      spot: 'Sellers overwhelmed buyers completely and forced a close below the prior open.',
      best: 'Right at overhead supply / resistance or upper Bollinger Band.',
      mistake: 'Shorting into an overwhelmingly strong macro uptrend without structure break.'
    },
    {
      id: 'cp-piercing', type: 'candles', name: 'Piercing Line', bias: 'bullish', kind: 'Bullish Reversal', candles: '2 Candles',
      raw: () => cndl(26, 20, 50, 24, 44, 12) + cndl(50, 34, 72, 38, 68, 16) + cndl(76, 40, 80, 74, 48, 16) + cndl(100, 24, 52, 48, 30, 12),
      def: 'A strong red candle followed by a green candle that opens lower and closes more than halfway up the red body.',
      spot: 'Buyers absorbed the gap/sell-off and pushed back deeply into seller territory.',
      best: 'At key horizontal support zones after consecutive red candles.',
      mistake: 'Mistaking weak closes below the 50% midpoint of the red candle for a valid Piercing Line.'
    },
    {
      id: 'cp-morning-star', type: 'candles', name: 'Morning Star', bias: 'bullish', kind: 'Bullish Reversal', candles: '3 Candles',
      raw: () => cndl(28, 22, 60, 26, 56, 15) + `<line x1="60" y1="58" x2="60" y2="82" stroke="#f59e0b" stroke-width="2"/><rect x="53" y="66" width="14" height="8" rx="1" fill="#f59e0b"/>` + cndl(92, 24, 66, 62, 30, 15),
      def: '3-candle bottom pattern: (1) tall red bar, (2) small indecision star/Doji, (3) strong green bar closing high into bar 1.',
      spot: 'Tells a clear story: sellers exhausted → equilibrium → buyers forcefully reclaim control.',
      best: 'Major swing lows, round psychological numbers, or oversold RSI bounces.',
      mistake: 'Forgetting to verify the 3rd green candle actually closes deep into the 1st red bar.'
    },
    {
      id: 'cp-evening-star', type: 'candles', name: 'Evening Star', bias: 'bearish', kind: 'Bearish Reversal', candles: '3 Candles',
      raw: () => cndl(28, 34, 72, 68, 38, 15) + `<line x1="60" y1="14" x2="60" y2="38" stroke="#f59e0b" stroke-width="2"/><rect x="53" y="20" width="14" height="9" rx="1" fill="#f59e0b"/>` + cndl(92, 30, 74, 34, 66, 15),
      def: '3-candle top reversal: (1) tall green bar, (2) small star/Doji at the peak, (3) strong red bar closing deep into bar 1.',
      spot: 'Buyers lose steam at the top, followed by aggressive distribution back down.',
      best: 'Major resistance levels or after steep multi-day rallies.',
      mistake: 'Entering before the 3rd candle finishes closing.'
    },
    {
      id: 'cp-3-soldiers', type: 'candles', name: 'Three White Soldiers', bias: 'bullish', kind: 'Bullish Reversal', candles: '3 Candles',
      raw: () => cndl(30, 56, 84, 78, 60, 15) + cndl(60, 38, 66, 62, 42, 15) + cndl(90, 16, 46, 42, 20, 15),
      def: 'Three consecutive strong green candles closing near their highs with progressively higher closes.',
      spot: 'Shows sustained institutional accumulation and steady upward shift in sentiment.',
      best: 'Emerging from a prolonged base or downtrend reversal.',
      mistake: 'Buying at the very top of the 3rd candle right into major resistance (wait for a brief pullback!).'
    },

    // ---- 8 COMMON CHART PATTERNS ----
    {
      id: 'ch-double-bottom', type: 'charts', name: 'Double Bottom ("W")', bias: 'bullish', kind: 'Bullish Reversal', candles: 'Chart Pattern',
      raw: () => `<line x1="12" y1="42" x2="108" y2="42" stroke="#10b981" stroke-dasharray="4,3" stroke-width="1.3"/><polyline points="12,24 30,72 54,42 74,72 96,20" fill="none" stroke="#38bdf8" stroke-width="2.4" stroke-linejoin="round"/><circle cx="30" cy="72" r="3" fill="#10b981"/><circle cx="74" cy="72" r="3" fill="#10b981"/><text x="16" y="38" fill="#10b981" font-size="8.5" font-weight="bold">Neckline</text>`,
      def: 'Price tests the same support floor twice (forming a "W") and then breaks above the middle peak (neckline).',
      spot: 'Second bounce confirms sellers could not push price to a new low.',
      best: 'Wait for a candle close above the neckline (or retest) with higher volume.',
      mistake: 'Assuming a "W" is complete before the neckline actually breaks!'
    },
    {
      id: 'ch-double-top', type: 'charts', name: 'Double Top ("M")', bias: 'bearish', kind: 'Bearish Reversal', candles: 'Chart Pattern',
      raw: () => `<line x1="12" y1="54" x2="108" y2="54" stroke="#ef4444" stroke-dasharray="4,3" stroke-width="1.3"/><polyline points="12,76 32,22 54,54 74,22 98,78" fill="none" stroke="#38bdf8" stroke-width="2.4" stroke-linejoin="round"/><circle cx="32" cy="22" r="3" fill="#ef4444"/><circle cx="74" cy="22" r="3" fill="#ef4444"/><text x="14" y="65" fill="#ef4444" font-size="8.5" font-weight="bold">Neckline</text>`,
      def: 'Two failed rallies hit the same resistance zone ("M") followed by a breakdown below the intervening low.',
      spot: 'Shows exhaustion of buying pressure at overhead supply.',
      best: 'Stop loss above the second peak; target equals height from peak to neckline.',
      mistake: 'Shorting too early before the neckline breaks cleanly.'
    },
    {
      id: 'ch-hs', type: 'charts', name: 'Head & Shoulders', bias: 'bearish', kind: 'Bearish Reversal', candles: 'Chart Pattern',
      raw: () => `<line x1="10" y1="58" x2="110" y2="58" stroke="#ef4444" stroke-dasharray="4,3" stroke-width="1.3"/><polyline points="10,76 26,38 40,58 58,14 76,58 90,38 106,80" fill="none" stroke="#38bdf8" stroke-width="2.3" stroke-linejoin="round"/><text x="51" y="11" fill="#f8fafc" font-size="8">Head</text><text x="18" y="34" fill="#94a3b8" font-size="7.5">L.Sh</text><text x="82" y="34" fill="#94a3b8" font-size="7.5">R.Sh</text>`,
      def: 'Three peaks where the middle peak (Head) is higher than the left and right Shoulders, resting on a neckline support.',
      spot: 'Classic shift from higher highs to a lower high — buyer momentum is fading.',
      best: 'Short on a confirmed close below the neckline; target ≈ Head-to-Neckline height.',
      mistake: 'Calling it before the Right Shoulder forms and breaks the neckline.'
    },
    {
      id: 'ch-inv-hs', type: 'charts', name: 'Inverse Head & Shoulders', bias: 'bullish', kind: 'Bullish Reversal', candles: 'Chart Pattern',
      raw: () => `<line x1="10" y1="36" x2="110" y2="36" stroke="#10b981" stroke-dasharray="4,3" stroke-width="1.3"/><polyline points="10,18 26,56 40,36 58,80 76,36 90,56 106,14" fill="none" stroke="#38bdf8" stroke-width="2.3" stroke-linejoin="round"/><text x="48" y="90" fill="#f8fafc" font-size="8">Head</text>`,
      def: 'Upside-down Head & Shoulders formed at the bottom of a downtrend.',
      spot: 'The higher right shoulder signals sellers can no longer push price to fresh lows.',
      best: 'Breakout above the neckline with expanding volume confirms reversal.',
      mistake: 'Ignoring overall macro resistance just above the neckline.'
    },
    {
      id: 'ch-asc-tri', type: 'charts', name: 'Ascending Triangle', bias: 'bullish', kind: 'Bullish Continuation', candles: 'Chart Pattern',
      raw: () => `<line x1="16" y1="30" x2="108" y2="30" stroke="#10b981" stroke-width="1.6"/><line x1="16" y1="78" x2="102" y2="30" stroke="#fbbf24" stroke-width="1.6"/><polyline points="16,74 30,30 44,62 60,30 72,46 86,30 104,14" fill="none" stroke="#38bdf8" stroke-width="2.2" stroke-linejoin="round"/>`,
      def: 'Flat horizontal resistance ceiling paired with steadily rising higher lows.',
      spot: 'Buyers step in higher on every dip, coiling pressure directly beneath resistance.',
      best: 'Clean breakout close above the flat resistance line on elevated volume.',
      mistake: 'Forgetting false breakdowns can still occur — always set a protective stop.'
    },
    {
      id: 'ch-desc-tri', type: 'charts', name: 'Descending Triangle', bias: 'bearish', kind: 'Bearish Continuation', candles: 'Chart Pattern',
      raw: () => `<line x1="16" y1="68" x2="108" y2="68" stroke="#ef4444" stroke-width="1.6"/><line x1="16" y1="18" x2="102" y2="68" stroke="#fbbf24" stroke-width="1.6"/><polyline points="16,22 30,68 46,36 60,68 74,52 86,68 104,84" fill="none" stroke="#38bdf8" stroke-width="2.2" stroke-linejoin="round"/>`,
      def: 'Flat support floor combined with descending lower highs.',
      spot: 'Sellers become more urgent on every bounce while testing the same floor repeatedly.',
      best: 'Breakdown candle closing decisively below horizontal support.',
      mistake: 'Buying support blindly after the 4th or 5th touch when bids are thinning.'
    },
    {
      id: 'ch-sym-tri', type: 'charts', name: 'Symmetrical Triangle', bias: 'neutral', kind: 'Bilateral Breakout', candles: 'Chart Pattern',
      raw: () => `<line x1="14" y1="20" x2="106" y2="48" stroke="#fbbf24" stroke-width="1.5"/><line x1="14" y1="78" x2="106" y2="48" stroke="#fbbf24" stroke-width="1.5"/><polyline points="16,72 30,26 44,68 58,34 72,58 84,42 104,18" fill="none" stroke="#38bdf8" stroke-width="2.2" stroke-linejoin="round"/>`,
      def: 'Converging trendlines formed by lower highs AND higher lows compressing volatility.',
      spot: 'Neutral spring — energy builds until price breaks cleanly above or below.',
      best: 'Trade in the direction of the confirmed breakout (never guess early inside the apex!).',
      mistake: 'Getting chopped up inside the tight narrowing middle of the triangle.'
    },
    {
      id: 'ch-bull-flag', type: 'charts', name: 'Bull Flag', bias: 'bullish', kind: 'Bullish Continuation', candles: 'Chart Pattern',
      raw: () => `<line x1="48" y1="22" x2="88" y2="38" stroke="#fbbf24" stroke-width="1.4"/><line x1="48" y1="42" x2="88" y2="58" stroke="#fbbf24" stroke-width="1.4"/><polyline points="14,82 48,22 58,44 68,30 78,52 88,38 106,12" fill="none" stroke="#10b981" stroke-width="2.4" stroke-linejoin="round"/>`,
      def: 'A sharp vertical rally ("flagpole") followed by a tight, slightly downward-drifting parallel pullback ("flag").',
      spot: 'Healthy profit-taking pause on lighter volume before buyers resume the main uptrend.',
      best: 'Breakout above the upper flag channel; measured move projects flagpole length upward.',
      mistake: 'Confusing a deep 60%+ retracement collapse with a tight healthy bull flag.'
    }
  ];

  function renderSvg(p, w, h) {
    return `<svg viewBox="0 0 120 96" width="${w || 140}" height="${h || 104}" style="display:block;margin:0 auto;max-width:100%" role="img" aria-label="${TV.store.escapeHtml(p.name)} diagram">${p.raw()}</svg>`;
  }

  function render(container) {
    const learned = loadLearned();
    const total = PATTERNS.length;
    const pct = Math.round((learned.length / total) * 100);
    const q = searchQ.trim().toLowerCase();
    const esc = TV.store.escapeHtml;

    const filtered = PATTERNS.filter((p) => {
      if (tab === 'candles' && p.type !== 'candles') return false;
      if (tab === 'charts' && p.type !== 'charts') return false;
      if (tab === 'learned' && !learned.includes(p.id)) return false;
      if (biasFilter !== 'all' && p.bias !== biasFilter) return false;
      if (q && !(p.name + ' ' + p.kind + ' ' + p.def).toLowerCase().includes(q)) return false;
      return true;
    });

    container.innerHTML = `
      <div class="stack">
        <!-- Hero & Progress -->
        <section class="panel" style="background:linear-gradient(120deg, rgba(16,185,129,0.10), rgba(59,130,246,0.08) 55%, var(--bg-panel))">
          <div class="panel-body row-between" style="gap:16px">
            <div style="max-width:640px">
              <div class="row" style="gap:8px;margin-bottom:6px">
                <span class="badge badge-bull">BEGINNER FRIENDLY · FREE</span>
                <span class="badge badge-info">20 VISUAL PATTERNS</span>
              </div>
              <h2 style="margin:0;font-size:20px">${TV.icon('book', 19)} Learning for Beginners — Pattern Library</h2>
              <p class="text-secondary" style="margin:5px 0 0;font-size:13px">Master the most recognized <strong>candlestick patterns</strong> and <strong>chart patterns</strong> with crisp visual examples, plain-English definitions, common mistakes to avoid, and an interactive recognition quiz.</p>
            </div>
            <div class="stack" style="min-width:230px;gap:8px">
              <div class="row-between" style="font-size:12px">
                <span class="text-secondary">Patterns Learned</span>
                <strong class="mono">${learned.length} / ${total} (${pct}%)</strong>
              </div>
              <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
              <button class="btn btn-sm btn-primary" id="bg-start-quiz" style="width:100%;margin-top:4px">${TV.icon('sparkle', 13)} Interactive Pattern Quiz</button>
            </div>
          </div>
        </section>

        <!-- Search & Filter Bar -->
        <div class="row-between" style="gap:10px;flex-wrap:wrap">
          <div class="row" style="gap:8px;flex-wrap:wrap">
            <div class="seg-group">
              <button class="seg-btn ${tab === 'all' ? 'active' : ''}" data-bg-tab="all">All (${PATTERNS.length})</button>
              <button class="seg-btn ${tab === 'candles' ? 'active' : ''}" data-bg-tab="candles">Candlesticks (12)</button>
              <button class="seg-btn ${tab === 'charts' ? 'active' : ''}" data-bg-tab="charts">Chart Patterns (8)</button>
              <button class="seg-btn ${tab === 'learned' ? 'active' : ''}" data-bg-tab="learned">★ Learned (${learned.length})</button>
            </div>
            <div class="seg-group">
              <button class="seg-btn ${biasFilter === 'all' ? 'active' : ''}" data-bg-bias="all">All Bias</button>
              <button class="seg-btn ${biasFilter === 'bullish' ? 'active' : ''}" data-bg-bias="bullish">Bullish</button>
              <button class="seg-btn ${biasFilter === 'bearish' ? 'active' : ''}" data-bg-bias="bearish">Bearish</button>
              <button class="seg-btn ${biasFilter === 'neutral' ? 'active' : ''}" data-bg-bias="neutral">Neutral</button>
            </div>
          </div>
          <input id="bg-search" class="input" type="search" placeholder="Search Hammer, Doji, Triangle..." value="${esc(searchQ)}" style="width:240px;padding:6px 11px;font-size:12.5px" aria-label="Search patterns" />
        </div>

        <!-- Pattern Cards Grid -->
        <div class="grid-4" id="bg-grid">
          ${filtered.length ? filtered.map((p) => {
            const isDone = learned.includes(p.id);
            const bCls = p.bias === 'bullish' ? 'badge-bull' : p.bias === 'bearish' ? 'badge-bear' : 'badge-warn';
            return `
              <article class="lesson-card" data-open-pat="${p.id}" style="gap:8px;padding:13px">
                <div class="row-between">
                  <span class="badge ${bCls}" style="font-size:10px">${esc(p.kind)}</span>
                  <button type="button" class="btn-icon" data-bg-mark="${p.id}" title="${isDone ? 'Mark unlearned' : 'Mark learned'}" style="padding:3px;color:${isDone ? 'var(--bull-bright)' : 'var(--text-muted)'}">${TV.icon(isDone ? 'check' : 'star', 13)}</button>
                </div>
                <div style="background:var(--bg-chart);border:1px solid var(--border-subtle);border-radius:var(--radius-md);padding:8px 6px">
                  ${renderSvg(p, 148, 102)}
                </div>
                <div>
                  <h3 style="margin:0;font-size:14.5px">${esc(p.name)}</h3>
                  <span class="text-muted" style="font-size:11px">${esc(p.candles)}</span>
                </div>
                <p class="text-secondary" style="margin:0;font-size:12px;line-height:1.45;flex:1">${esc(p.def)}</p>
                <div class="row-between" style="font-size:11.5px;color:var(--accent);padding-top:6px;border-top:1px solid var(--border-subtle)">
                  <strong>Inspect Visual Guide</strong>
                  ${TV.icon('arrowRight', 12)}
                </div>
              </article>
            `;
          }).join('') : `<div class="empty-state panel" style="grid-column:1/-1">No patterns match your current filter.</div>`}
        </div>

        <div class="banner banner-info" style="font-size:12px">
          ${TV.icon('alert', 15)}
          <span><strong>Beginner Golden Rule:</strong> Always read patterns <em>in context</em> (at major Support/Resistance, trendlines, or volume spikes). Never trade a single candle shape in isolation — always define your Stop Loss first.</span>
        </div>
      </div>
    `;

    // Wire events
    container.querySelector('#bg-start-quiz').onclick = () => startQuiz(container);
    container.querySelectorAll('[data-bg-tab]').forEach((b) => { b.onclick = () => { tab = b.dataset.bgTab; render(container); }; });
    container.querySelectorAll('[data-bg-bias]').forEach((b) => { b.onclick = () => { biasFilter = b.dataset.bgBias; render(container); }; });
    const si = container.querySelector('#bg-search');
    si.oninput = () => { searchQ = si.value; render(container); container.querySelector('#bg-search').focus(); };
    container.querySelectorAll('[data-bg-mark]').forEach((b) => {
      b.onclick = (e) => { e.stopPropagation(); toggleLearned(b.dataset.bgMark); render(container); };
    });
    container.querySelectorAll('[data-open-pat]').forEach((card) => {
      card.onclick = () => {
        const p = PATTERNS.find((x) => x.id === card.dataset.openPat);
        if (p) openPatternModal(container, p);
      };
    });
  }

  function openPatternModal(container, p) {
    const esc = TV.store.escapeHtml;
    const isDone = loadLearned().includes(p.id);
    const bCls = p.bias === 'bullish' ? 'badge-bull' : p.bias === 'bearish' ? 'badge-bear' : 'badge-warn';
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.onclick = (e) => { if (e.target === wrap) wrap.remove(); };
    wrap.innerHTML = `
      <div class="modal modal-lg" role="dialog" aria-modal="true">
        <div class="modal-header">
          <div>
            <div class="row" style="gap:6px;margin-bottom:3px">
              <span class="badge ${bCls}">${esc(p.kind)}</span>
              <span class="badge badge-neutral">${esc(p.candles)}</span>
            </div>
            <h3>${esc(p.name)}</h3>
          </div>
          <button class="btn-icon" id="pm-close" aria-label="Close">${TV.icon('x', 16)}</button>
        </div>
        <div class="modal-body grid-2" style="align-items:start;gap:18px">
          <div style="background:var(--bg-chart);border:1px solid var(--border-default);border-radius:var(--radius-lg);padding:20px;text-align:center">
            ${renderSvg(p, 260, 200)}
            <div class="text-muted" style="font-size:11.5px;margin-top:8px">Green = Buyers won · Red = Sellers won · Dashed = Key level</div>
          </div>
          <div class="stack" style="gap:11px;font-size:13px">
            <div><strong style="color:var(--accent-cyan);display:block;margin-bottom:3px">Simple Definition</strong>${esc(p.def)}</div>
            <div><strong style="color:var(--bull-bright);display:block;margin-bottom:3px">How to Spot It</strong>${esc(p.spot)}</div>
            <div><strong style="color:var(--warn);display:block;margin-bottom:3px">Where It Works Best</strong>${esc(p.best)}</div>
            <div class="banner banner-bear" style="font-size:12px;padding:9px 11px">${TV.icon('alert', 14)}<span><strong>Common Mistake:</strong> ${esc(p.mistake)}</span></div>
          </div>
        </div>
        <div class="modal-footer" style="justify-content:space-between">
          <button type="button" class="btn" id="pm-practice">${TV.icon('candles', 13)} Practice on Live Chart</button>
          <button type="button" class="btn ${isDone ? '' : 'btn-bull'}" id="pm-mark">${TV.icon('check', 13)} ${isDone ? 'Mark Unlearned' : 'Mark as Learned'}</button>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);
    wrap.querySelector('#pm-close').onclick = () => wrap.remove();
    wrap.querySelector('#pm-practice').onclick = () => { wrap.remove(); TV.app.navigate('charts'); };
    wrap.querySelector('#pm-mark').onclick = () => {
      toggleLearned(p.id);
      wrap.remove();
      render(container);
    };
  }

  function startQuiz(container) {
    if (!quizState) quizState = { score: 0, total: 0 };
    const target = PATTERNS[Math.floor(Math.random() * PATTERNS.length)];
    const pool = PATTERNS.filter((x) => x.id !== target.id).sort(() => Math.random() - 0.5).slice(0, 3);
    const options = [target, ...pool].sort(() => Math.random() - 0.5);
    quizState.target = target;
    quizState.options = options;
    quizState.answered = false;

    const old = document.getElementById('bg-quiz-modal');
    if (old) old.remove();

    const wrap = document.createElement('div');
    wrap.id = 'bg-quiz-modal';
    wrap.className = 'modal-backdrop';
    wrap.onclick = (e) => { if (e.target === wrap) wrap.remove(); };
    const esc = TV.store.escapeHtml;
    wrap.innerHTML = `
      <div class="modal" role="dialog" aria-modal="true">
        <div class="modal-header">
          <div>
            <h3>Interactive Pattern Quiz</h3>
            <span class="text-muted mono" style="font-size:11.5px">Score: ${quizState.score} / ${quizState.total}</span>
          </div>
          <button class="btn-icon" id="qz-close" aria-label="Close">${TV.icon('x', 16)}</button>
        </div>
        <div class="modal-body stack" style="text-align:center">
          <div style="background:var(--bg-chart);border:1px solid var(--border-default);border-radius:var(--radius-lg);padding:18px">
            ${renderSvg(target, 220, 160)}
          </div>
          <strong style="font-size:14.5px">Which pattern is shown above?</strong>
          <div class="grid-2" style="gap:8px">
            ${options.map((o) => `<button type="button" class="btn" data-qz-opt="${o.id}" style="padding:10px">${esc(o.name)}</button>`).join('')}
          </div>
          <div id="qz-fb"></div>
        </div>
        <div class="modal-footer">
          <button type="button" class="btn" id="qz-end">Close</button>
          <button type="button" class="btn btn-primary" id="qz-next">Next Pattern →</button>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);
    wrap.querySelector('#qz-close').onclick = () => wrap.remove();
    wrap.querySelector('#qz-end').onclick = () => { wrap.remove(); render(container); };
    wrap.querySelector('#qz-next').onclick = () => startQuiz(container);
    wrap.querySelectorAll('[data-qz-opt]').forEach((btn) => {
      btn.onclick = () => {
        if (quizState.answered) return;
        quizState.answered = true;
        quizState.total++;
        const ok = btn.dataset.qzOpt === target.id;
        if (ok) {
          quizState.score++;
          btn.classList.add('btn-bull');
          if (!loadLearned().includes(target.id)) toggleLearned(target.id);
        } else {
          btn.classList.add('btn-bear');
          const rightBtn = wrap.querySelector(`[data-qz-opt="${target.id}"]`);
          if (rightBtn) rightBtn.classList.add('btn-bull');
        }
        wrap.querySelector('#qz-fb').innerHTML = `<div class="banner ${ok ? 'banner-bull' : 'banner-bear'}" style="text-align:left;font-size:12.5px"><span><strong>${ok ? 'Correct!' : 'It’s ' + esc(target.name) + '.'}</strong> ${esc(target.spot)}</span></div>`;
        wrap.querySelector('.modal-header span').textContent = `Score: ${quizState.score} / ${quizState.total}`;
      };
    });
  }

  TV.views = TV.views || {};
  TV.views.beginners = { render };
})(window.TV = window.TV || {});
