/* NexoPulse – Global Floating Beginner-Friendly AI Chat Assistant (Site-Wide) */
(function (TV) {
  const STORE_KEY = 'np_global_helper_chat_v1';
  const QUICK_PROMPTS = [
    'Explain candlesticks simply',
    'What is support & resistance?',
    'How do I spot a trend?',
    'What is volume?',
    'What is liquidity?',
    'Basic risk rules',
    'Will BTC go up tomorrow?'
  ];

  function loadMsgs() {
    try {
      const arr = JSON.parse(localStorage.getItem(STORE_KEY) || '[]');
      if (Array.isArray(arr) && arr.length) return arr.slice(-40);
    } catch (_) {}
    return [
      {
        role: 'ai',
        text: 'Hi! I am your NexoPulse AI Chat Assistant. Ask me anything about charts, candlestick patterns, support and resistance, trend, volume, liquidity, or basic risk in simple words.'
      }
    ];
  }

  function saveMsgs(arr) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(arr.slice(-40))); } catch (_) {}
  }

  function answerSimple(rawQ) {
    const q = String(rawQ || '').trim().toLowerCase();
    const sym = (TV.store && TV.store.state && TV.store.state.selectedSymbol) || 'BTC/USDT';

    // Strict guardrail: No price predictions or buy/sell calls
    if (/(predict|forecast|target price|will .* (go up|go down|rise|fall|hit|reach|moon|crash)|should i (buy|sell|long|short)|buy now|sell now|guaranteed|100% win|signal|tomorrow|next week|next month)/.test(q)) {
      return `I can't predict future prices, promise profits, or tell you when to buy or sell. Charts only show what already happened — keep learning the basics and practice safely with Demo funds.`;
    }

    // Strict guardrail: No advanced trading advice
    if (/(options|greeks|delta hedge|gamma|arbitrage|algorithm|hft|100x|50x|martingale|grid bot|dark pool|advanced strategy|quant)/.test(q)) {
      return `I only give simple, beginner-friendly explanations — no advanced trading advice. Start with trend direction, support/resistance, simple candle shapes, and small practice risk.`;
    }

    // Strict guardrail: Unclear / hidden information -> explicitly 'not clearly visible.'
    if (/(hidden order|exact liquidity|where are banks|whale order|what do you see|clearly visible|is it clear|exact stop|order book right now|my screen|screenshot)/.test(q)) {
      return `I can't see hidden orders or details not shown directly on a chart — so that is not clearly visible. When something on a chart looks messy or unclear, never guess.`;
    }

    if (/(candlestick|candle|hammer|doji|engulfing|shooting star|hanging man|wick|body|marubozu)/.test(q)) {
      return `A candlestick shows price movement for one time period. Green means price ended higher (buyers stronger). Red means price ended lower (sellers stronger). A long wick means price touched a level and snapped back. If a candle sits inside messy sideways action, its signal is not clearly visible.`;
    }
    if (/(chart pattern|head and shoulders|double top|double bottom|triangle|flag|wedge|cup)/.test(q)) {
      return `Chart patterns are simple shapes drawn by many candles — like triangles (tightening range), double bottoms (floor held twice), or flags (short pause). Beginners should wait for a clear candle close outside the shape. If the pattern looks forced or sloppy, it is not clearly visible.`;
    }
    if (/(support|resistance|floor|ceiling|s\/r|zone)/.test(q)) {
      return `Support is a floor zone below price where buyers slowed drops before. Resistance is a ceiling zone above price where sellers slowed rallies before. Treat them as rough zones, not exact numbers. If price only touched a spot once, a clear level is not clearly visible.`;
    }
    if (/(trend|bullish|bearish|uptrend|downtrend|higher high|lower low|trendline)/.test(q)) {
      return `An uptrend makes higher highs and higher lows (buyers stronger). A downtrend makes lower highs and lower lows (sellers stronger). If price moves flat and candles overlap a lot, the trend is not clearly visible — it's okay to wait.`;
    }
    if (/(volume|spike|activity|buyers|sellers)/.test(q)) {
      return `Volume shows how much trading happened during a candle. Tall volume bars mean more activity and interest; tiny bars mean quiet trading. If volume looks flat and mixed, buyer or seller dominance is not clearly visible.`;
    }
    if (/(liquidity|sweep|buy-side|sell-side|order block|fvg|fair value|supply|demand)/.test(q)) {
      return `Liquidity means areas where many orders or stop-losses may sit — often above obvious highs or below obvious lows. A liquidity sweep is a quick spike past a level that snaps back inside. On a simple candlestick chart, exact resting orders are not clearly visible.`;
    }
    if (/(risk|stop loss|take profit|position size|leverage|r:r|reward|psychology|loss|safe|beginner)/.test(q)) {
      return `Keep basic risk simple: (1) Set a Stop Loss before entering so one mistake stays small, (2) Pick a clear Take Profit area ahead of time, (3) Risk only a tiny amount while learning (like 1% in Demo mode), and (4) Avoid high leverage.`;
    }
    if (/(chart|explain chart|how to read|current|btc|gold|silver|xau|xag|eth)/.test(q)) {
      const a = TV.data && TV.data.getAsset ? TV.data.getAsset(sym) : null;
      const px = a ? `${a.symbol} is currently around ${TV.data.formatPrice(a.price, a.decimals)} (${a.changePct >= 0 ? '+' : ''}${a.changePct.toFixed(2)}% 24h)` : 'Select any asset on the Charts tab';
      return `${px}. To read a chart simply: 1) Check the trend (up, down, or sideways), 2) Look for floors (support) and ceilings (resistance), 3) Check volume bars. For exact hidden orders or unclear zones, mark them as not clearly visible. No predictions or trade calls!`;
    }
    return `I can explain charts, candlestick patterns, support and resistance, trend, volume, liquidity, and basic risk in plain words. Try tapping one of the quick buttons below! If something isn't clearly shown on a chart, I'll always tell you: not clearly visible.`;
  }

  function init() {
    if (document.getElementById('np-gchat-fab')) return;
    let isOpen = false;
    let msgs = loadMsgs();

    const fab = document.createElement('button');
    fab.id = 'np-gchat-fab';
    fab.type = 'button';
    fab.className = 'np-gchat-fab';
    fab.setAttribute('aria-label', 'Open AI Chat Assistant');
    fab.setAttribute('aria-expanded', 'false');
    fab.innerHTML = `${TV.icon ? TV.icon('bot', 18) : 'AI'} <span>AI Help</span>`;

    const panel = document.createElement('section');
    panel.id = 'np-gchat-panel';
    panel.className = 'np-gchat-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'NexoPulse AI Chat Assistant');
    panel.style.display = 'none';
    panel.innerHTML = `
      <div class="np-gchat-hdr">
        <div>
          <strong>AI Chat Assistant</strong>
          <small>Simple English · No Predictions</small>
        </div>
        <div style="display:flex;gap:4px">
          <button type="button" class="btn-icon" id="np-gchat-clear" title="Clear chat" aria-label="Clear chat">${TV.icon ? TV.icon('refresh', 14) : '↻'}</button>
          <button type="button" class="btn-icon" id="np-gchat-close" title="Close" aria-label="Close AI Chat Assistant">${TV.icon ? TV.icon('x', 15) : '✕'}</button>
        </div>
      </div>
      <div class="np-gchat-msgs" id="np-gchat-msgs"></div>
      <div class="np-gchat-chips">
        ${QUICK_PROMPTS.map((q) => `<button type="button" class="chip" data-gc-q="${TV.store.escapeHtml(q)}">${TV.store.escapeHtml(q)}</button>`).join('')}
      </div>
      <form class="np-gchat-form" id="np-gchat-form">
        <input id="np-gchat-inp" class="input" placeholder="Ask about charts, candles, risk…" autocomplete="off" />
        <button type="submit" class="btn btn-primary btn-sm">Ask</button>
      </form>
      <div class="np-gchat-foot">Beginner educational help only. No advanced advice or price predictions.</div>
    `;

    document.body.appendChild(fab);
    document.body.appendChild(panel);

    const render = () => {
      const box = panel.querySelector('#np-gchat-msgs');
      box.innerHTML = msgs.map((m) => `
        <div class="np-gchat-msg ${m.role === 'user' ? 'user' : 'ai'}">${TV.store.escapeHtml(m.text)}</div>
      `).join('');
      box.scrollTop = box.scrollHeight;
    };

    const toggle = (open) => {
      isOpen = open !== undefined ? open : !isOpen;
      panel.style.display = isOpen ? 'flex' : 'none';
      fab.setAttribute('aria-expanded', String(isOpen));
      if (isOpen) {
        render();
        setTimeout(() => panel.querySelector('#np-gchat-inp')?.focus(), 20);
      }
    };

    const ask = (text) => {
      const q = String(text || '').trim();
      if (!q) return;
      msgs.push({ role: 'user', text: q });
      msgs.push({ role: 'ai', text: answerSimple(q) });
      saveMsgs(msgs);
      render();
    };

    fab.onclick = () => toggle();
    panel.querySelector('#np-gchat-close').onclick = () => toggle(false);
    panel.querySelector('#np-gchat-clear').onclick = () => {
      msgs = [{ role: 'ai', text: 'Chat cleared! Ask me any beginner question about charts, candlestick patterns, support/resistance, trend, volume, liquidity, or basic risk.' }];
      saveMsgs(msgs);
      render();
    };
    panel.querySelectorAll('[data-gc-q]').forEach((b) => { b.onclick = () => ask(b.dataset.gcQ); });
    panel.querySelector('#np-gchat-form').onsubmit = (e) => {
      e.preventDefault();
      const inp = panel.querySelector('#np-gchat-inp');
      const v = inp.value;
      inp.value = '';
      ask(v);
    };
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && isOpen) toggle(false);
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  TV.globalChat = { answerSimple, init };
})(window.TV = window.TV || {});
