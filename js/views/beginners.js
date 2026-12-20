/* NexoPulse – View 15: Learning for Beginners (Interactive Candlestick & Chart Pattern Library + Quiz) */
(function (TV) {
  const LEARNED_KEY = 'np_beginner_learned';
  const QUIZ_DONE_KEY = 'np_beginner_quizzes';
  const EX_DONE_KEY = 'np_beginner_exercises';
  let academyView = 'home'; // 'home' | 'patterns' | 'cat:<id>'
  let activeLessonId = null;
  let lessonQuizPicked = null;
  let pracCharts = [];
  let tab = 'all'; // 'all' | 'candles' | 'charts' | 'learned'
  let biasFilter = 'all'; // 'all' | 'bullish' | 'bearish' | 'neutral'
  let searchQ = '';
  let quizState = null; // { targetId, options, answered, correct, score, total }

  function loadArr(key) {
    try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch (_) { return []; }
  }
  function saveArr(key, arr) {
    try { localStorage.setItem(key, JSON.stringify(arr)); } catch (_) {}
  }
  function toggleArr(key, id) {
    const list = loadArr(key);
    const i = list.indexOf(id);
    if (i >= 0) list.splice(i, 1); else list.push(id);
    saveArr(key, list);
  }
  function destroyPracCharts() {
    pracCharts.forEach((ch) => { try { ch && ch.destroy && ch.destroy(); } catch (_) {} });
    pracCharts = [];
  }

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
    destroyPracCharts();
    const esc = TV.store.escapeHtml;
    const learned = loadLearned();
    const cur = TV.curriculum || { CATEGORIES: [], LESSONS: [], EXERCISES: [], diagramSvg: () => '' };
    const totalAll = PATTERNS.length + cur.LESSONS.length;
    const completedAll = learned.length;
    const pctAll = totalAll ? Math.round((completedAll / totalAll) * 100) : 0;
    const qzDone = loadArr(QUIZ_DONE_KEY);
    const exDone = loadArr(EX_DONE_KEY);
    const q = searchQ.trim().toLowerCase();

    // 1. Dedicated Detailed Lesson Page
    if (activeLessonId) {
      const idx = cur.LESSONS.findIndex((l) => l.id === activeLessonId);
      const lesson = cur.LESSONS[idx];
      if (!lesson) { activeLessonId = null; return render(container); }
      const cat = cur.CATEGORIES.find((c) => c.id === lesson.catId) || { label: 'Lesson', color: '#3b82f6', icon: '📘' };
      const prevL = idx > 0 ? cur.LESSONS[idx - 1] : null;
      const nextL = idx < cur.LESSONS.length - 1 ? cur.LESSONS[idx + 1] : null;
      const isDone = learned.includes(lesson.id);
      const qPassed = qzDone.includes(lesson.id);
      const qz = lesson.quiz;
      const answered = lessonQuizPicked !== null;
      const isRight = answered && lessonQuizPicked === qz.ans;

      container.innerHTML = `
        <div class="stack bg-lesson-page">
          <div class="row-between" style="flex-wrap:wrap;gap:8px">
            <div class="row" style="gap:8px;flex-wrap:wrap">
              <button type="button" class="btn btn-sm" id="ls-back">← Back to ${esc(cat.label)}</button>
              <button type="button" class="btn btn-sm" id="ls-home">Academy Home</button>
            </div>
            <div class="row" style="gap:8px;flex-wrap:wrap">
              <button type="button" class="btn btn-sm btn-primary" id="ls-ai-help">${TV.icon('bot', 13)} AI Learning Assistant</button>
              <button type="button" class="btn btn-sm ${isDone ? 'btn-bull' : ''}" id="ls-toggle-done">${TV.icon('check', 13)} ${isDone ? 'Completed' : 'Mark Complete'}</button>
            </div>
          </div>

          <section class="panel" style="border-top:4px solid ${cat.color}">
            <div class="panel-body stack" style="gap:16px">
              <div>
                <div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:6px">
                  <span class="badge" style="background:${cat.color}22;color:${cat.color}">${cat.icon} ${esc(cat.label)}</span>
                  <span class="badge ${lesson.level === 'Beginner' ? 'badge-bull' : 'badge-info'}">${esc(lesson.level)}</span>
                  <span class="badge badge-neutral">⏱ ${lesson.readMin} min read</span>
                  ${qPassed ? '<span class="badge badge-bull">✓ Quiz Passed</span>' : ''}
                </div>
                <h2 style="margin:0;font-size:22px">${esc(lesson.title)}</h2>
              </div>

              <div class="bg-diagram-box">${cur.diagramSvg(lesson.svgKind, cat.color)}</div>

              <div class="bg-lesson-blocks">
                <div class="bg-info-card">
                  <h4>Simple Explanation</h4>
                  <p>${esc(lesson.def)}</p>
                </div>
                <div class="bg-info-card">
                  <h4>Real-World Example</h4>
                  <p>${esc(lesson.example)}</p>
                </div>
              </div>

              <div class="grid-3" style="gap:12px">
                <div class="bg-list-card good">
                  <h4>✅ Advantages</h4>
                  <ul>${lesson.pros.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
                </div>
                <div class="bg-list-card warn">
                  <h4>⚠️ Disadvantages</h4>
                  <ul>${lesson.cons.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
                </div>
                <div class="bg-list-card bad">
                  <h4>❌ Common Mistakes</h4>
                  <ul>${lesson.mistakes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
                </div>
              </div>

              <div class="banner banner-info" style="flex-wrap:wrap;gap:10px;justify-content:space-between">
                <div><strong>🧪 Practice Exercise:</strong> ${esc(lesson.exercise)}</div>
                <button type="button" class="btn btn-sm btn-primary" id="ls-open-prac">Open Live Charts →</button>
              </div>

              <!-- Interactive Quiz after every topic -->
              <section class="bg-quiz-card">
                <div class="row-between" style="margin-bottom:8px">
                  <strong>Quick Topic Quiz</strong>
                  <span class="badge badge-neutral">1 Question</span>
                </div>
                <p style="margin:0 0 10px;font-weight:600;font-size:13.5px">${esc(qz.q)}</p>
                <div class="grid-2" style="gap:8px">
                  ${qz.opts.map((opt, oi) => {
                    let cls = 'btn';
                    if (answered) {
                      if (oi === qz.ans) cls = 'btn btn-bull';
                      else if (oi === lessonQuizPicked) cls = 'btn btn-bear';
                    }
                    return `<button type="button" class="${cls}" style="justify-content:flex-start;text-align:left;white-space:normal;height:auto;padding:9px 12px" data-ls-qopt="${oi}" ${answered ? 'disabled' : ''}>${esc(opt)}</button>`;
                  }).join('')}
                </div>
                ${answered ? `<div class="banner ${isRight ? 'banner-bull' : 'banner-bear'}" style="margin-top:10px;font-size:12.5px"><span><strong>${isRight ? 'Correct!' : 'Not quite.'}</strong> ${esc(qz.explain)}</span></div>` : ''}
              </section>

              <div class="banner banner-warn" style="font-size:11.5px">
                ${TV.icon('shield', 14)}
                <span><strong>Risk Disclaimer:</strong> Educational material only. NexoPulse never promises guaranteed profits or provides personalized buy/sell signals. Trading carries real risk of financial loss.</span>
              </div>

              <div class="row-between" style="gap:10px;flex-wrap:wrap;padding-top:8px;border-top:1px solid var(--border-subtle)">
                ${prevL ? `<button type="button" class="btn btn-sm" id="ls-prev">← ${esc(prevL.title)}</button>` : '<span></span>'}
                ${nextL ? `<button type="button" class="btn btn-primary btn-sm" id="ls-next">${esc(nextL.title)} →</button>` : `<button type="button" class="btn btn-bull btn-sm" id="ls-finish">Finish Academy Home ✓</button>`}
              </div>
            </div>
          </section>
        </div>
      `;

      container.querySelector('#ls-back').onclick = () => { activeLessonId = null; lessonQuizPicked = null; academyView = 'cat:' + lesson.catId; render(container); };
      container.querySelector('#ls-home').onclick = () => { activeLessonId = null; lessonQuizPicked = null; academyView = 'home'; render(container); };
      container.querySelector('#ls-ai-help').onclick = () => openLearningAssistant({
        title: lesson.title,
        def: lesson.def,
        example: lesson.example,
        mistake: lesson.mistakes[0] || '',
        category: cat.label
      });
      container.querySelector('#ls-toggle-done').onclick = () => { toggleLearned(lesson.id); render(container); };
      container.querySelector('#ls-open-prac').onclick = () => TV.app.navigate('charts');
      container.querySelectorAll('[data-ls-qopt]').forEach((b) => {
        b.onclick = () => {
          const picked = Number(b.dataset.lsQopt);
          lessonQuizPicked = picked;
          if (picked === qz.ans) {
            if (!loadArr(QUIZ_DONE_KEY).includes(lesson.id)) toggleArr(QUIZ_DONE_KEY, lesson.id);
            if (!loadLearned().includes(lesson.id)) toggleLearned(lesson.id);
          }
          render(container);
        };
      });
      const pb = container.querySelector('#ls-prev'); if (pb) pb.onclick = () => { activeLessonId = prevL.id; lessonQuizPicked = null; render(container); window.scrollTo(0, 0); };
      const nb = container.querySelector('#ls-next'); if (nb) nb.onclick = () => { activeLessonId = nextL.id; lessonQuizPicked = null; render(container); window.scrollTo(0, 0); };
      const fb = container.querySelector('#ls-finish'); if (fb) fb.onclick = () => { activeLessonId = null; lessonQuizPicked = null; academyView = 'home'; render(container); };
      return;
    }

    // 2. Practical Learning Lab (Live BTC, Gold & Forex Charts + Beginner Exercises)
    if (academyView === 'cat:practical') {
      const doneCount = exDone.length;
      container.innerHTML = `
        <div class="stack">
          <div class="row-between" style="flex-wrap:wrap;gap:8px">
            <button type="button" class="btn btn-sm" id="pr-home">← Back to Academy</button>
            <div class="row" style="gap:8px;flex-wrap:wrap">
              <button type="button" class="btn btn-sm btn-primary" id="pr-ai-help">${TV.icon('bot', 13)} AI Learning Assistant</button>
              <span class="badge badge-bull">Exercises Completed: ${doneCount} / ${cur.EXERCISES.length}</span>
            </div>
          </div>
          <section class="panel">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">🧪 Practical Learning Lab — Real Charts &amp; Exercises</h2>
                <div class="panel-subtitle">Compare live structure on Bitcoin (BTC/USDT), Gold (XAU/USD), and Forex (EUR/USD)</div>
              </div>
            </div>
            <div class="panel-body bg-prac-charts">
              <div class="bg-prac-chart-card">
                <div class="row-between" style="padding:8px 10px;border-bottom:1px solid var(--border-subtle)"><strong>BTC/USDT (Crypto · 1H)</strong><button type="button" class="btn btn-sm" data-nav-sym="BTC/USDT">Full Chart</button></div>
                <div class="chart-stage" style="border:none;border-radius:0"><canvas id="bg-ch-btc"></canvas></div>
              </div>
              <div class="bg-prac-chart-card">
                <div class="row-between" style="padding:8px 10px;border-bottom:1px solid var(--border-subtle)"><strong>XAU/USD (Gold · 1H)</strong><button type="button" class="btn btn-sm" data-nav-sym="XAU/USD">Full Chart</button></div>
                <div class="chart-stage" style="border:none;border-radius:0"><canvas id="bg-ch-xau"></canvas></div>
              </div>
              <div class="bg-prac-chart-card">
                <div class="row-between" style="padding:8px 10px;border-bottom:1px solid var(--border-subtle)"><strong>EUR/USD (Forex · 1H)</strong><button type="button" class="btn btn-sm" data-nav-sym="EUR/USD">Full Chart</button></div>
                <div class="chart-stage" style="border:none;border-radius:0"><canvas id="bg-ch-eur"></canvas></div>
              </div>
            </div>
          </section>

          <section class="panel">
            <div class="panel-header"><h3 class="panel-title">Beginner Practice Exercises Checklist</h3></div>
            <div class="panel-body grid-2" style="gap:10px">
              ${cur.EXERCISES.map((ex) => {
                const ok = exDone.includes(ex.id);
                return `
                  <div class="bg-ex-card ${ok ? 'done' : ''}">
                    <div class="row-between" style="gap:8px;align-items:flex-start">
                      <label class="row" style="gap:8px;cursor:pointer;font-weight:700;font-size:13px">
                        <input type="checkbox" data-ex-chk="${ex.id}" ${ok ? 'checked' : ''} />
                        <span>${esc(ex.title)}</span>
                      </label>
                      <button type="button" class="btn btn-sm" data-ex-go="${ex.route}">Open →</button>
                    </div>
                    <p class="text-secondary" style="margin:6px 0 0 22px;font-size:12px">${esc(ex.desc)}</p>
                  </div>
                `;
              }).join('')}
            </div>
          </section>
          <div class="banner banner-warn" style="font-size:11.5px">${TV.icon('shield', 14)}<span><strong>Educational Use Only:</strong> Practice safely with Demo funds. No guaranteed profits or personalized signals.</span></div>
        </div>
      `;
      container.querySelector('#pr-home').onclick = () => { destroyPracCharts(); academyView = 'home'; render(container); };
      container.querySelector('#pr-ai-help').onclick = () => openLearningAssistant({
        title: 'Practical Learning (BTC, Gold & Forex)',
        def: 'Practice spotting simple trend direction, support floors, resistance ceilings, and volume on real charts using Demo mode.',
        example: 'On any chart, first ask: Is price making higher highs or lower lows? If it looks messy, simply say not clearly visible.',
        mistake: 'Guessing a direction when a chart looks flat or confusing.',
        category: 'Practical Learning'
      });
      container.querySelectorAll('[data-nav-sym]').forEach((b) => { b.onclick = () => { TV.store.state.selectedSymbol = b.dataset.navSym; TV.app.navigate('charts'); }; });
      container.querySelectorAll('[data-ex-chk]').forEach((cb) => { cb.onchange = () => { toggleArr(EX_DONE_KEY, cb.dataset.exChk); render(container); }; });
      container.querySelectorAll('[data-ex-go]').forEach((b) => { b.onclick = () => TV.app.navigate(b.dataset.exGo); });
      if (TV.chart && TV.chart.createChart) {
        [['#bg-ch-btc', 'BTC/USDT'], ['#bg-ch-xau', 'XAU/USD'], ['#bg-ch-eur', 'EUR/USD']].forEach(([sel, sym]) => {
          const cv = container.querySelector(sel);
          if (cv) pracCharts.push(TV.chart.createChart(cv, { symbol: sym, timeframe: '1H', height: 220, visibleCount: 48, showIndicatorControls: false, showDrawToolbar: false, overlays: { ema20: true, volume: false } }));
        });
      }
      return;
    }

    // 3. Category Lesson List View
    if (academyView.startsWith('cat:')) {
      const cid = academyView.slice(4);
      const cat = cur.CATEGORIES.find((c) => c.id === cid);
      const list = cur.LESSONS.filter((l) => l.catId === cid && (!q || (l.title + ' ' + l.def).toLowerCase().includes(q)));
      if (!cat) { academyView = 'home'; return render(container); }
      const catDone = cur.LESSONS.filter((l) => l.catId === cid && learned.includes(l.id)).length;
      const catTot = cur.LESSONS.filter((l) => l.catId === cid).length;

      container.innerHTML = `
        <div class="stack">
          <div class="row-between" style="flex-wrap:wrap;gap:8px">
            <button type="button" class="btn btn-sm" id="ct-home">← All Learning Categories</button>
            <input id="bg-search" class="input" type="search" value="${esc(searchQ)}" placeholder="Search in ${esc(cat.label)}…" style="width:240px;padding:6px 10px;font-size:12px" />
          </div>
          <section class="panel" style="border-top:4px solid ${cat.color}">
            <div class="panel-body row-between" style="flex-wrap:wrap;gap:12px">
              <div>
                <div class="row" style="gap:6px;margin-bottom:4px">
                  <span style="font-size:20px">${cat.icon}</span>
                  <h2 style="margin:0;font-size:20px">${esc(cat.label)}</h2>
                  <span class="badge badge-info">${esc(cat.level)}</span>
                </div>
                <p class="text-secondary" style="margin:0;font-size:13px">${esc(cat.desc)}</p>
              </div>
              <div style="min-width:170px">
                <div class="row-between" style="font-size:11.5px;margin-bottom:4px"><span>Progress</span><strong class="mono">${catDone}/${catTot}</strong></div>
                <div class="progress-track"><div class="progress-fill" style="width:${catTot ? Math.round((catDone / catTot) * 100) : 0}%"></div></div>
              </div>
            </div>
          </section>
          <div class="bg-topic-grid">
            ${list.length ? list.map((l) => {
              const done = learned.includes(l.id);
              const qp = qzDone.includes(l.id);
              return `
                <article class="panel bg-topic-card" data-open-lesson="${l.id}">
                  <div class="bg-topic-svg">${cur.diagramSvg(l.svgKind, cat.color)}</div>
                  <div class="row-between" style="gap:6px">
                    <span class="badge ${l.level === 'Beginner' ? 'badge-bull' : 'badge-info'}" style="font-size:9.5px">${esc(l.level)}</span>
                    <span class="text-muted" style="font-size:10.5px">${done ? '✅ Done' : qp ? '✓ Quiz' : '⏱ ' + l.readMin + 'm'}</span>
                  </div>
                  <h3 style="margin:0;font-size:14.5px">${esc(l.title)}</h3>
                  <p class="text-secondary" style="margin:0;font-size:12px;line-height:1.45;flex:1">${esc(l.def.slice(0, 118))}${l.def.length > 118 ? '…' : ''}</p>
                  <div class="row-between" style="font-size:11.5px;color:${cat.color};font-weight:700;padding-top:6px;border-top:1px solid var(--border-subtle)">
                    <span>Open Full Lesson &amp; Quiz</span><span>→</span>
                  </div>
                </article>
              `;
            }).join('') : '<div class="empty-state panel">No lessons match your search.</div>'}
          </div>
        </div>
      `;
      container.querySelector('#ct-home').onclick = () => { academyView = 'home'; searchQ = ''; render(container); };
      const si = container.querySelector('#bg-search');
      si.oninput = () => { searchQ = si.value; render(container); const n = container.querySelector('#bg-search'); if (n) { n.focus(); n.setSelectionRange(searchQ.length, searchQ.length); } };
      container.querySelectorAll('[data-open-lesson]').forEach((c) => { c.onclick = () => { activeLessonId = c.dataset.openLesson; lessonQuizPicked = null; render(container); window.scrollTo(0, 0); }; });
      return;
    }

    // 4. Academy Home View (Hero + Progress + Search + 9 Category Cards)
    if (academyView === 'home') {
      const searchLessons = q ? cur.LESSONS.filter((l) => (l.title + ' ' + l.def + ' ' + l.example).toLowerCase().includes(q)) : [];
      const searchPats = q ? PATTERNS.filter((p) => (p.name + ' ' + p.kind + ' ' + p.def).toLowerCase().includes(q)) : [];
      const patDone = PATTERNS.filter((p) => learned.includes(p.id)).length;

      container.innerHTML = `
        <div class="stack">
          <section class="panel" style="background:linear-gradient(120deg, rgba(16,185,129,0.11), rgba(59,130,246,0.09) 55%, var(--bg-panel))">
            <div class="panel-body row-between" style="gap:16px;flex-wrap:wrap">
              <div style="max-width:620px">
                <div class="row" style="gap:8px;margin-bottom:6px;flex-wrap:wrap">
                  <span class="badge badge-bull">BEGINNER → INTERMEDIATE</span>
                  <span class="badge badge-info">${totalAll} LESSONS &amp; PATTERNS</span>
                </div>
                <h2 style="margin:0;font-size:21px">${TV.icon('book', 19)} NexoPulse Trading Academy</h2>
                <p class="text-secondary" style="margin:5px 0 0;font-size:13px">Plain-English lessons for complete beginners across <strong>Trading Basics</strong>, <strong>Technical Analysis</strong>, <strong>Liquidity</strong>, <strong>Indicators</strong>, <strong>Risk Management</strong>, <strong>Strategies</strong>, <strong>Candlestick &amp; Chart Patterns</strong>, plus live <strong>BTC, Gold &amp; Forex</strong> practice charts.</p>
              </div>
              <div class="stack" style="min-width:240px;gap:7px">
                <div class="row-between" style="font-size:12px">
                  <span class="text-secondary">Overall Progress</span>
                  <strong class="mono">${completedAll} / ${totalAll} (${pctAll}%)</strong>
                </div>
                <div class="progress-track"><div class="progress-fill" style="width:${pctAll}%"></div></div>
                <div class="row-between" style="font-size:11px;color:var(--text-muted)">
                  <span>Quizzes passed: <strong class="mono">${qzDone.length}</strong></span>
                  <span>Exercises: <strong class="mono">${exDone.length}/${cur.EXERCISES.length}</strong></span>
                </div>
                <button type="button" class="btn btn-sm btn-primary" id="bg-start-quiz">${TV.icon('sparkle', 13)} Interactive Pattern Quiz</button>
              </div>
            </div>
          </section>

          <div class="row-between" style="gap:10px;flex-wrap:wrap">
            <input id="bg-search" class="input" type="search" value="${esc(searchQ)}" placeholder="Search any topic (RSI, FVG, Gold, Stop Loss, Scalping, Hammer…)" style="flex:1;min-width:260px;padding:8px 12px;font-size:13px" aria-label="Search learning topics" />
            <div class="row" style="gap:6px">
              <button type="button" class="btn btn-sm" id="bg-open-patterns">Candlestick &amp; Chart Patterns (20)</button>
              <button type="button" class="btn btn-sm btn-bull" id="bg-open-practical">🧪 Live Charts Lab</button>
            </div>
          </div>

          ${q ? `
            <section class="panel">
              <div class="panel-header"><h3 class="panel-title">Search Results (${searchLessons.length + searchPats.length})</h3><button type="button" class="btn btn-sm" id="bg-clr-srch">Clear</button></div>
              <div class="panel-body bg-topic-grid">
                ${searchLessons.map((l) => {
                  const cat = cur.CATEGORIES.find((c) => c.id === l.catId) || { label: '', color: '#3b82f6' };
                  return `<article class="panel bg-topic-card" data-open-lesson="${l.id}"><span class="badge badge-info" style="align-self:flex-start">${esc(cat.label)}</span><h4 style="margin:0;font-size:14px">${esc(l.title)}</h4><p class="text-secondary" style="margin:0;font-size:12px">${esc(l.def.slice(0, 100))}…</p></article>`;
                }).join('')}
                ${searchPats.map((p) => `<article class="panel bg-topic-card" data-open-pat="${p.id}"><span class="badge badge-bull" style="align-self:flex-start">Pattern</span><h4 style="margin:0;font-size:14px">${esc(p.name)}</h4><p class="text-secondary" style="margin:0;font-size:12px">${esc(p.def.slice(0, 100))}…</p></article>`).join('')}
                ${(!searchLessons.length && !searchPats.length) ? '<div class="empty-state" style="grid-column:1/-1">No lessons or patterns matched your search.</div>' : ''}
              </div>
            </section>
          ` : `
            <div class="bg-cat-grid">
              ${cur.CATEGORIES.map((cat) => {
                const isPrac = cat.id === 'practical';
                const catLessons = cur.LESSONS.filter((l) => l.catId === cat.id);
                const done = isPrac ? exDone.length : catLessons.filter((l) => learned.includes(l.id)).length;
                const tot = isPrac ? cur.EXERCISES.length : catLessons.length;
                return `
                  <article class="panel bg-cat-card" data-open-cat="${cat.id}" style="border-top:3px solid ${cat.color}">
                    <div class="row-between">
                      <span class="bg-cat-ico" style="background:${cat.color}1e;color:${cat.color}">${cat.icon}</span>
                      <span class="badge badge-neutral" style="font-size:10px">${esc(cat.level)}</span>
                    </div>
                    <h3 style="margin:4px 0 0;font-size:15.5px">${esc(cat.label)}</h3>
                    <p class="text-secondary" style="margin:0;font-size:12px;line-height:1.45;flex:1">${esc(cat.desc)}</p>
                    <div class="stack" style="gap:4px">
                      <div class="row-between" style="font-size:11px"><span class="text-muted">${isPrac ? 'Exercises' : tot + ' lessons'}</span><strong class="mono">${done}/${tot}</strong></div>
                      <div class="progress-track" style="height:5px"><div class="progress-fill" style="width:${tot ? Math.round((done / tot) * 100) : 0}%;background:${cat.color}"></div></div>
                    </div>
                  </article>
                `;
              }).join('')}
              <article class="panel bg-cat-card" data-open-patterns-card="1" style="border-top:3px solid #6366f1">
                <div class="row-between">
                  <span class="bg-cat-ico" style="background:rgba(99,102,241,0.16);color:#6366f1">🕯️</span>
                  <span class="badge badge-neutral" style="font-size:10px">Beginner</span>
                </div>
                <h3 style="margin:4px 0 0;font-size:15.5px">Candlestick &amp; Chart Patterns</h3>
                <p class="text-secondary" style="margin:0;font-size:12px;line-height:1.45;flex:1">12 candlestick shapes + 8 classic chart patterns with SVG guides &amp; recognition quiz.</p>
                <div class="stack" style="gap:4px">
                  <div class="row-between" style="font-size:11px"><span class="text-muted">20 patterns</span><strong class="mono">${patDone}/${PATTERNS.length}</strong></div>
                  <div class="progress-track" style="height:5px"><div class="progress-fill" style="width:${Math.round((patDone / PATTERNS.length) * 100)}%;background:#6366f1"></div></div>
                </div>
              </article>
            </div>
          `}

          <div class="banner banner-warn" style="font-size:12px">
            ${TV.icon('shield', 15)}
            <span><strong>Important Risk Disclosure:</strong> All lessons on NexoPulse are strictly educational. Trading Crypto, Gold, Forex, and Stocks involves substantial risk of loss — we never promise guaranteed profits or issue personalized buy/sell signals.</span>
          </div>
        </div>
      `;

      container.querySelector('#bg-start-quiz').onclick = () => startQuiz(container);
      container.querySelector('#bg-open-patterns').onclick = () => { academyView = 'patterns'; render(container); };
      container.querySelector('#bg-open-practical').onclick = () => { academyView = 'cat:practical'; render(container); };
      const patCard = container.querySelector('[data-open-patterns-card]'); if (patCard) patCard.onclick = () => { academyView = 'patterns'; render(container); };
      const clr = container.querySelector('#bg-clr-srch'); if (clr) clr.onclick = () => { searchQ = ''; render(container); };
      const si = container.querySelector('#bg-search');
      si.oninput = () => { searchQ = si.value; render(container); const n = container.querySelector('#bg-search'); if (n) { n.focus(); n.setSelectionRange(searchQ.length, searchQ.length); } };
      container.querySelectorAll('[data-open-cat]').forEach((el) => { el.onclick = () => { academyView = 'cat:' + el.dataset.openCat; searchQ = ''; render(container); }; });
      container.querySelectorAll('[data-open-lesson]').forEach((el) => { el.onclick = () => { activeLessonId = el.dataset.openLesson; lessonQuizPicked = null; render(container); window.scrollTo(0, 0); }; });
      container.querySelectorAll('[data-open-pat]').forEach((el) => { el.onclick = () => { const p = PATTERNS.find((x) => x.id === el.dataset.openPat); if (p) openPatternModal(container, p); }; });
      return;
    }

    // 5. Existing Candlestick & Chart Patterns Library (with Back to Academy button!)
    const total = PATTERNS.length;
    const pct = Math.round((PATTERNS.filter((p) => learned.includes(p.id)).length / total) * 100);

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
        <div class="row-between" style="flex-wrap:wrap;gap:8px">
          <button type="button" class="btn btn-sm" id="pat-back-home">← Back to Academy Home</button>
        </div>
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
    const pbh = container.querySelector('#pat-back-home');
    if (pbh) pbh.onclick = () => { academyView = 'home'; render(container); };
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
        <div class="modal-footer" style="justify-content:space-between;flex-wrap:wrap;gap:8px">
          <div class="row" style="gap:8px;flex-wrap:wrap">
            <button type="button" class="btn btn-primary" id="pm-ai-help">${TV.icon('bot', 13)} AI Learning Assistant</button>
            <button type="button" class="btn" id="pm-practice">${TV.icon('candles', 13)} Practice on Live Chart</button>
          </div>
          <button type="button" class="btn ${isDone ? '' : 'btn-bull'}" id="pm-mark">${TV.icon('check', 13)} ${isDone ? 'Mark Unlearned' : 'Mark as Learned'}</button>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);
    wrap.querySelector('#pm-close').onclick = () => wrap.remove();
    wrap.querySelector('#pm-ai-help').onclick = () => openLearningAssistant({
      title: p.name,
      def: p.def,
      example: p.spot,
      mistake: p.mistake,
      category: p.type === 'candles' ? 'Candlestick Pattern' : 'Chart Pattern'
    });
    wrap.querySelector('#pm-practice').onclick = () => { wrap.remove(); TV.app.navigate('charts'); };
    wrap.querySelector('#pm-mark').onclick = () => {
      toggleLearned(p.id);
      wrap.remove();
      render(container);
    };
  }

  // Plain-English Beginner AI Learning Assistant (strictly educational, no predictions, says 'not clearly visible.' when unclear)
  function answerBeginnerQuestion(rawQ, ctx) {
    const q = String(rawQ || '').trim().toLowerCase();
    const title = ctx && ctx.title ? ctx.title : 'this lesson';

    // 1. Guardrail: No price predictions or buy/sell signals
    if (/(predict|forecast|target price|will .* (go up|go down|hit|reach|moon|crash)|should i (buy|sell|long|short)|buy now|sell now|guaranteed|100% win|signal|tomorrow|next week)/.test(q)) {
      return `I can't predict future prices, guarantee profits, or tell you to buy or sell. In beginner trading, nobody knows where price will go next — focus on simple chart reading, keeping risk small, and practicing safely in Demo mode.`;
    }

    // 2. Guardrail: Advanced trading advice redirect
    if (/(options|greeks|delta hedge|gamma|arbitrage|algorithm|hft|margin call formula|100x|50x|martingale|grid bot|dark pool)/.test(q)) {
      return `That is an advanced topic beyond beginner lessons, so I won't give advanced trading advice here. For now, focus on the basics: reading trends, support/resistance, simple patterns, and risking only a small fixed amount per practice trade.`;
    }

    // 3. Guardrail: Things not clearly visible without live order-book / chart image
    if (/(hidden order|exact liquidity|exact stop|where are banks|whale order|right now on my chart|what do you see|live candle|clearly visible|is it clear|exact number|order book)/.test(q)) {
      return `If a detail or exact resting order isn't shown directly on the chart in front of you, the honest answer is: not clearly visible. Never guess hidden orders or unclear price zones — wait until a level is obvious.`;
    }

    // 4. Current lesson quick prompts
    if (q.includes('1 sentence') || q.includes('one sentence') || q.includes('explain this') || q.includes('simple summary') || q === 'summary') {
      return ctx && ctx.def
        ? `In simple words: ${ctx.def}`
        : `This lesson explains a core trading idea in plain English so you can read charts calmly before risking real money.`;
    }
    if (q.includes('example')) {
      return ctx && ctx.example
        ? `Simple example: ${ctx.example}`
        : `Try opening a BTC, Gold, or EUR/USD chart in Demo mode and spotting one clean area where price bounced twice.`;
    }
    if (q.includes('mistake') || q.includes('avoid')) {
      return ctx && ctx.mistake
        ? `Common beginner mistake to avoid: ${ctx.mistake}`
        : `The biggest beginner mistake is guessing when a chart is unclear, skipping a stop loss, or risking too much on one idea.`;
    }

    // 5. Core beginner topics
    if (/(candlestick|hammer|doji|engulfing|shooting star|hanging man|wick|body|marubozu)/.test(q)) {
      return `Candlesticks show who pushed price during one time period. Green means price closed higher than it opened (buyers stronger); red means lower (sellers stronger). A long wick shows price tried a level and got rejected. Always check where the candle appears — if it's stuck in a messy sideways zone, its meaning is not clearly visible.`;
    }
    if (/(chart pattern|head and shoulders|double top|double bottom|triangle|flag|wedge|cup)/.test(q)) {
      return `Chart patterns are simple shapes formed by many candles — like triangles (squeezing price), double bottoms (floor tested twice), or flags (short pause in a move). Beginners do best waiting for a clear candle close outside the shape. If the shape looks sloppy or forced, it's not clearly visible — skip it.`;
    }
    if (/(support|resistance|floor|ceiling|s\/r|zone)/.test(q)) {
      return `Support is like a floor underneath price where buyers have slowed drops before. Resistance is like a ceiling above price where sellers have slowed rallies before. Think of them as rough zones, not exact pennies. If price only touched a spot once randomly, a level is not clearly visible.`;
    }
    if (/(trend|volume|bullish|bearish|higher high|lower low|breakout|trendline)/.test(q)) {
      return `An uptrend usually prints higher highs and higher lows (buyers stronger). A downtrend prints lower highs and lower lows (sellers stronger). Volume shows how much activity sits behind a move — stronger volume often means more real interest. If candles overlap sideways with no clean slope, the trend is not clearly visible.`;
    }
    if (/(liquidity|sweep|buy-side|sell-side|order block|fvg|fair value|supply|demand)/.test(q)) {
      return `Liquidity simply means areas where many orders or stop-losses may sit — often above obvious highs or below obvious lows. A sweep happens when price briefly pokes past a high/low and snaps back inside. Exact hidden orders are not clearly visible on a normal candlestick chart, so treat these only as possible zones, never guarantees.`;
    }
    if (/(risk|stop loss|take profit|position size|leverage|r:r|reward|psychology|lose|loss|safe)/.test(q)) {
      return `Basic risk comes down to 3 simple habits: (1) Decide your stop loss BEFORE entering so one mistake stays small, (2) Know your target profit ahead of time, and (3) Keep practice risk tiny (for example, around 1% in Demo mode) and avoid high leverage while learning. Good risk control matters far more than guessing right.`;
    }
    if (/(rsi|macd|moving average|ema|sma|bollinger|vwap|indicator)/.test(q)) {
      return `Indicators are just simple helper tools built from past prices — they cannot predict the future. For example, RSI gauges momentum between 0 and 100, Moving Averages smooth out trend direction, and Bollinger Bands show when moves get quiet or wild. Keep charts simple with only 1–2 helpers.`;
    }

    // 6. Friendly fallback referencing current lesson
    return ctx && ctx.def
      ? `Good question about "${title}". Here's the plain-English idea: ${ctx.def} You can ask me about candlestick patterns, chart patterns, support/resistance, trend & volume, liquidity, or basic risk. If a specific detail isn't clear from the lesson, it's not clearly visible.`
      : `I can help explain candlestick patterns, chart patterns, support and resistance, trend and volume, liquidity, and basic risk in plain words. Try tapping one of the quick questions below!`;
  }

  function openLearningAssistant(ctx) {
    const esc = TV.store.escapeHtml;
    const old = document.getElementById('bg-ai-assist-modal');
    if (old) old.remove();

    const msgs = [
      {
        role: 'ai',
        text: `Hi! I'm your AI Learning Assistant for **${ctx.title}**. Ask me anything in simple words — I'll explain clearly without jargon, predictions, or advanced trading advice.`
      }
    ];
    const quickQs = [
      'Explain this in 1 sentence',
      'Give a simple example',
      'What mistake should I avoid?',
      'Explain support and resistance',
      'How does basic risk work?',
      'Are hidden orders clearly visible?'
    ];

    const wrap = document.createElement('div');
    wrap.id = 'bg-ai-assist-modal';
    wrap.className = 'modal-backdrop';
    wrap.style.zIndex = '160';
    wrap.onclick = (e) => { if (e.target === wrap) wrap.remove(); };
    wrap.innerHTML = `
      <div class="modal" role="dialog" aria-modal="true" aria-label="AI Learning Assistant" style="max-width:560px;width:95%">
        <div class="modal-header">
          <div>
            <div class="badge badge-bull" style="margin-bottom:3px;font-size:9.5px">BEGINNER FRIENDLY · NO PREDICTIONS</div>
            <h3 style="margin:0;font-size:16px">${TV.icon('bot', 15)} AI Learning Assistant</h3>
            <div class="text-muted" style="font-size:11.5px">Lesson: ${esc(ctx.title)}</div>
          </div>
          <button type="button" class="btn-icon" id="la-close" aria-label="Close AI Learning Assistant">${TV.icon('x', 16)}</button>
        </div>
        <div class="modal-body stack" style="gap:10px">
          <div id="la-msgs" style="max-height:280px;overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding:4px 2px"></div>
          <div class="row" style="gap:5px;flex-wrap:wrap">
            ${quickQs.map((q) => `<button type="button" class="chip" style="font-size:10.5px;padding:3px 8px" data-la-q="${esc(q)}">${esc(q)}</button>`).join('')}
          </div>
          <form id="la-form" class="row" style="flex-wrap:nowrap;gap:8px">
            <input id="la-input" class="input" placeholder="Ask a simple question about this lesson…" autocomplete="off" style="font-size:13px" />
            <button type="submit" class="btn btn-primary btn-sm">Ask</button>
          </form>
          <div class="text-muted" style="font-size:10.5px">Educational answers only — no price predictions, no advanced trading advice, and says “not clearly visible” when unclear.</div>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);

    const renderMsgs = () => {
      const box = wrap.querySelector('#la-msgs');
      box.innerHTML = msgs.map((m) => `
        <div class="msg ${m.role === 'user' ? 'msg-user' : 'msg-ai'}" style="padding:9px 12px;font-size:12.5px;line-height:1.5">
          ${esc(m.text).replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')}
        </div>
      `).join('');
      box.scrollTop = box.scrollHeight;
    };
    const ask = (qText) => {
      const q = String(qText || '').trim();
      if (!q) return;
      msgs.push({ role: 'user', text: q });
      msgs.push({ role: 'ai', text: answerBeginnerQuestion(q, ctx) });
      renderMsgs();
    };

    renderMsgs();
    wrap.querySelector('#la-close').onclick = () => wrap.remove();
    wrap.querySelectorAll('[data-la-q]').forEach((b) => { b.onclick = () => ask(b.dataset.laQ); });
    wrap.querySelector('#la-form').onsubmit = (e) => {
      e.preventDefault();
      const inp = wrap.querySelector('#la-input');
      const val = inp.value;
      inp.value = '';
      ask(val);
    };
    const onEsc = (e) => {
      if (e.key === 'Escape') {
        wrap.remove();
        document.removeEventListener('keydown', onEsc);
      }
    };
    document.addEventListener('keydown', onEsc);
    wrap.querySelector('#la-input')?.focus();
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
  TV.views.beginners = { render, destroy: destroyPracCharts, openLearningAssistant };
})(window.TV = window.TV || {});
