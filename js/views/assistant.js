/* NexoPulse – View 2: Free AI Trading Assistant, Simple Trade Ideas & Chart Image Analyzer */
(function (TV) {
  function seedWelcome() {
    if (!TV.store.state.aiMessages.length) {
      const sym = TV.store.state.selectedSymbol;
      TV.store.state.aiMessages.push({
        role: 'ai',
        title: 'Free AI Chart Analyzer Ready',
        html: `<p>Analyze <strong>${sym}</strong> (or any tracked market) for <strong>free</strong>, paste a screenshot with <kbd>Ctrl+V</kbd>, or drop a chart photo on the right. Every trade idea is simplified for quick review and <strong>never executes trades automatically</strong>.</p>`,
        disclaimer: 'Educational & analytical support only. Markets are uncertain — never expect guaranteed profits.'
      });
    }
  }

  function renderSimpleIdeaCard(idea) {
    const a = TV.data.getAsset(idea.symbol);
    const esc = TV.store.escapeHtml;
    const isWait = idea.action === 'HOLD';
    const bCls = idea.biasClass === 'bull' ? 'badge-bull' : idea.biasClass === 'bear' ? 'badge-bear' : 'badge-warn';
    const borderCol = idea.biasClass === 'bull' ? 'var(--bull)' : idea.biasClass === 'bear' ? 'var(--bear)' : 'var(--warn)';
    const calcPayload = JSON.stringify({
      symbol: idea.symbol,
      direction: idea.direction,
      entry: idea.entry,
      stopLoss: idea.stopLoss,
      takeProfit: idea.takeProfit
    }).replace(/"/g, '&quot;');

    const fmtPct = (v) => (v >= 0 ? '+' : '') + v.toFixed(2) + '%';

    return `
      <section class="panel" style="border-left:4px solid ${borderCol}">
        <div class="panel-header">
          <div class="row" style="gap:8px;flex-wrap:wrap">
            <span class="badge badge-info" style="font-size:10px">STRICT MIN 1:3 R:R</span>
            <span class="badge badge-bull" style="font-size:10.5px">FREE ANALYSIS</span>
            <h2 class="panel-title" style="font-size:15.5px">${idea.suppressed ? 'Signal Check' : 'Simple Trade Idea'} — ${esc(idea.symbol)} (${esc(idea.timeframe)})</h2>
            <span class="badge ${idea.isLive ? 'badge-bull' : 'badge-neutral'}" style="font-size:10px">${idea.isLive ? '● LIVE · ' + esc(idea.dataSource) : 'SIM'}</span>
          </div>
          <div class="row" style="gap:8px">
            <span class="badge ${bCls}" style="font-size:12px;padding:4px 10px">${idea.biasLabel}</span>
            <span class="badge badge-neutral" title="Trades are never executed automatically">${TV.icon('shield', 11)} Manual Only</span>
          </div>
        </div>
        <div class="panel-body stack" style="gap:12px">
          <div style="font-size:13.5px;line-height:1.55;background:var(--bg-card);border:1px solid var(--border-subtle);border-radius:var(--radius-sm);padding:10px 13px">
            <strong style="color:var(--accent-cyan)">Analysis summary:</strong> ${esc(idea.headline)}
          </div>

          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px">
            ${idea.suppressed ? `
              <div class="level-box" style="border-top:2px solid var(--warn)">
                <small>Signal Status</small>
                <strong class="text-warn">SUPPRESSED</strong>
                <div class="text-muted mono" style="font-size:10.5px">Min R:R 1:3.0 required</div>
              </div>
              <div class="level-box" style="border-top:2px solid var(--accent)">
                <small>Calculated Best R:R</small>
                <strong class="mono">1 : ${(idea.rr || 0).toFixed(2)}</strong>
                <div class="text-bear mono" style="font-size:10.5px">Below 1:3.0 filter</div>
              </div>
              <div class="level-box" style="border-top:2px solid var(--bull)">
                <small>Key Support</small>
                <strong class="mono text-bull">${TV.data.formatPrice(idea.support, a.decimals)}</strong>
                <div class="text-muted" style="font-size:10.5px">Reference floor</div>
              </div>
              <div class="level-box" style="border-top:2px solid var(--bear)">
                <small>Key Resistance</small>
                <strong class="mono text-bear">${TV.data.formatPrice(idea.resistance, a.decimals)}</strong>
                <div class="text-muted" style="font-size:10.5px">Reference ceiling</div>
              </div>
            ` : `
              <div class="level-box" style="border-top:2px solid var(--accent)">
                <small>${idea.action === 'SELL' ? 'Sell Entry' : 'Buy Entry'}</small>
                <strong class="mono">${TV.data.formatPrice(idea.entry, a.decimals)}</strong>
                <div class="text-muted mono" style="font-size:10.5px">${idea.direction} · PASSES 1:3</div>
              </div>
              <div class="level-box" style="border-top:2px solid var(--bear)">
                <small>Stop Loss (SL)</small>
                <strong class="mono text-bear">${TV.data.formatPrice(idea.stopLoss, a.decimals)}</strong>
                <div class="text-bear mono" style="font-size:10.5px">${fmtPct(idea.stopLossPct)}</div>
              </div>
              <div class="level-box" style="border-top:2px solid var(--bull)">
                <small>Take Profit 1 (TP1)</small>
                <strong class="mono text-bull">${TV.data.formatPrice(idea.tp1, a.decimals)}</strong>
                <div class="text-bull mono" style="font-size:10.5px">${fmtPct(idea.tp1Pct)} · ${(idea.tp1R || 1.5).toFixed(1)}R · ${esc(idea.tp1Src || 'Scale')}</div>
              </div>
              <div class="level-box" style="border-top:2px solid var(--bull)">
                <small>Take Profit 2 (TP2)</small>
                <strong class="mono text-bull">${TV.data.formatPrice(idea.tp2, a.decimals)}</strong>
                <div class="text-bull mono" style="font-size:10.5px">${fmtPct(idea.tp2Pct)} · ${(idea.tp2R || 2.2).toFixed(1)}R · ${esc(idea.tp2Src || 'Scale')}</div>
              </div>
              <div class="level-box" style="border-top:2px solid var(--bull)">
                <small>Take Profit 3 (TP3)</small>
                <strong class="mono text-bull">${TV.data.formatPrice(idea.tp3, a.decimals)}</strong>
                <div class="text-bull mono" style="font-size:10.5px">${fmtPct(idea.tp3Pct)} · ${(idea.tp3R || 3.0).toFixed(1)}R · ${esc(idea.tp3Src || '≥3R Target')}</div>
              </div>
            `}
          </div>

          <!-- Professional AI Technical Analysis Chart Canvas -->
          <div style="border:1px solid var(--border-default);border-radius:var(--radius-md);overflow:hidden;background:#070c16">
            <div class="row-between" style="padding:7px 12px;background:#0c1424;border-bottom:1px solid rgba(148,163,184,0.14)">
              <span class="text-secondary" style="font-size:11.5px;font-weight:600">${TV.icon('candles', 12)} AI Annotated Chart — Entry · Stop Loss (SL) · TP1 / TP2 / TP3 · EMA 20/50 · RSI(14)</span>
              <div class="row" style="gap:6px">
                <button type="button" class="btn btn-sm" id="ai-dl-chart" style="padding:3px 9px;font-size:11.5px">${TV.icon('download', 12)} Download PNG</button>
                <button type="button" class="btn btn-sm" id="ai-expand-chart" style="padding:3px 9px;font-size:11.5px">${TV.icon('eye', 12)} Fullscreen</button>
              </div>
            </div>
            <canvas id="ai-ta-canvas" style="display:block;width:100%"></canvas>
          </div>

          <div class="row-between" style="gap:10px;flex-wrap:wrap">
            <div class="text-muted" style="font-size:11.5px;flex:1;min-width:220px">
              ${TV.icon('alert', 12)} <strong>Risk Note:</strong> ${esc(idea.limitation)} Agreement: <strong class="mono">${idea.confidence}%</strong>. <em>Never places trades automatically.</em>
            </div>
            <div class="row" style="gap:7px">
              <button type="button" class="btn btn-sm" id="idea-open-chart">${TV.icon('candles', 12)} View Chart</button>
              <button type="button" class="btn btn-sm" id="idea-send-calc" data-calc="${calcPayload}">${TV.icon('calc', 12)} Size Risk</button>
              <button type="button" class="btn btn-sm btn-primary" id="idea-open-trade">${TV.icon('shield', 12)} Review Manually</button>
            </div>
          </div>
        </div>
      </section>
    `;
  }

  function render(container) {
    seedWelcome();
    const sym = TV.store.state.selectedSymbol;
    const tf = TV.store.state.timeframe;
    const asset = TV.data.getAsset(sym);
    const idea = TV.ai.buildSimpleTradeIdea(sym, tf);
    const ta = TV.ta.analyze(TV.data.getCandles(sym, tf));
    const s = ta.snapshot;

    container.innerHTML = `
      <div class="stack">
        <!-- Free Simple Trade Idea Card -->
        ${renderSimpleIdeaCard(idea)}

        <div class="grid-ai">
          <!-- Chat Column -->
          <section class="panel chat-window">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">${TV.icon('bot', 16)} Free AI Market Copilot</h2>
                <div class="panel-subtitle">Context: <strong>${sym}</strong> (${tf}) · <span class="mono">${TV.data.formatPrice(asset.price, asset.decimals)}</span> · ${asset.isLive ? '<span class="text-bull">● Live API</span>' : 'Simulated Demo'}</div>
              </div>
              <div class="row">
                <select id="ai-sym-select" class="select" style="width:auto;padding:5px 9px;font-size:12px" aria-label="Context symbol">
                  ${TV.data.market.assets.map((a) => `<option value="${a.symbol}" ${a.symbol === sym ? 'selected' : ''}>${a.symbol}</option>`).join('')}
                </select>
                <select id="ai-tf-select" class="select" style="width:auto;padding:5px 8px;font-size:12px" aria-label="Timeframe">
                  ${['1m', '5m', '10m', '15m', '1H', '4H', '1D', '1W', '1M'].map((t) => `<option value="${t}" ${t === tf ? 'selected' : ''}>${t === '1M' ? '1M (Month)' : t === '1m' ? '1m (Min)' : t}</option>`).join('')}
                </select>
                <button class="btn btn-sm" id="ai-clear-btn">${TV.icon('refresh', 13)} Clear</button>
              </div>
            </div>

            <div class="chat-messages" id="ai-messages"></div>

            <div class="chat-composer">
              <div class="row" style="margin-bottom:8px;gap:6px">
                <button class="chip" data-prompt="Analyze ${sym} trend, indicators, and support/resistance">Analyze ${sym}</button>
                <button class="chip" data-prompt="Give bullish, bearish, and neutral scenarios for ${sym}">3 Scenarios</button>
                <button class="chip" data-prompt="Explain RSI using ${sym} as an example">Explain RSI</button>
                <button class="chip" data-prompt="Explain MACD on ${sym}">Explain MACD</button>
                <button class="chip" data-prompt="Show Fibonacci levels for ${sym}">Fibonacci</button>
                <button class="chip" data-prompt="How do I calculate 1% risk position size?">Risk Formula</button>
              </div>
              <form id="ai-form" class="row" style="flex-wrap:nowrap">
                <input id="ai-input" class="input" placeholder="Ask about any chart, pattern, S/R level, or trade idea..." autocomplete="off" />
                <button type="submit" class="btn btn-primary">${TV.icon('send', 14)} Send</button>
              </form>
            </div>
          </section>

          <!-- Free Chart Photo Upload & Live Snapshot Sidebar -->
          <aside class="stack">
            <section class="panel">
              <div class="panel-header">
                <h2 class="panel-title">${TV.icon('camera', 15)} Free Chart Photo Scanner</h2>
                <span class="badge badge-bull" style="font-size:10px">FREE</span>
              </div>
              <div class="panel-body stack">
                <div class="dropzone" id="ai-dropzone" tabindex="0" role="button" aria-label="Upload trading chart image">
                  <div style="color:var(--accent);margin-bottom:6px">${TV.icon('upload', 26)}</div>
                  <strong style="display:block;font-size:13px">Drop, Click, or Paste (Ctrl+V)</strong>
                  <span class="text-muted" style="font-size:11.5px">PNG, JPG, WebP · Auto-resized & scanned free in browser</span>
                  <input type="file" id="ai-file-input" accept="image/*" style="display:none" />
                </div>
                <button class="btn btn-bull" id="ai-snap-live" style="width:100%">${TV.icon('candles', 14)} Analyze Live ${sym} Chart Free</button>
                <div id="ai-scan-status" class="banner banner-info" style="display:none;font-size:12px"></div>
              </div>
            </section>

            <section class="panel">
              <div class="panel-header">
                <h2 class="panel-title">${TV.icon('sparkle', 15)} Live ${sym} Indicators</h2>
                <span class="badge ${ta.action === 'BUY' ? 'badge-bull' : ta.action === 'SELL' ? 'badge-bear' : 'badge-warn'}">${ta.action}</span>
              </div>
              <div class="panel-body stack" style="gap:9px;font-size:12.5px">
                <div class="row-between"><span class="text-secondary">RSI (14)</span><strong class="mono">${s.rsi.toFixed(1)}</strong></div>
                <div class="row-between"><span class="text-secondary">MACD Hist</span><strong class="mono ${s.macdHist >= 0 ? 'text-bull' : 'text-bear'}">${s.macdHist >= 0 ? '+' : ''}${s.macdHist.toFixed(Math.abs(s.macdHist) < 0.01 ? 5 : 3)}</strong></div>
                <div class="row-between"><span class="text-secondary">EMA 20 / 50</span><strong class="mono">${TV.data.formatPrice(s.ema20, asset.decimals)} / ${TV.data.formatPrice(s.ema50, asset.decimals)}</strong></div>
                <div class="row-between"><span class="text-secondary">BB Width</span><strong class="mono">${s.bbWidth.toFixed(2)}%</strong></div>
                <div class="row-between"><span class="text-secondary">Volume Flow</span><strong class="mono">${ta.vol.buyPct}% Buy / ${ta.vol.sellPct}% Sell</strong></div>
                <div style="border-top:1px solid var(--border-subtle);padding-top:8px">
                  <div class="row-between"><span class="text-bull">Support 1</span><strong class="mono">${ta.sr.supports[0] ? TV.data.formatPrice(ta.sr.supports[0].avg, asset.decimals) : '—'}</strong></div>
                  <div class="row-between"><span class="text-bear">Resistance 1</span><strong class="mono">${ta.sr.resistances[0] ? TV.data.formatPrice(ta.sr.resistances[0].avg, asset.decimals) : '—'}</strong></div>
                </div>
              </div>
            </section>
          </aside>
        </div>

        <div class="banner banner-warn" style="font-size:12px">
          ${TV.icon('alert', 15)}
          <span><strong>No Auto-Trading & Educational Only:</strong> AI analysis and simple trade ideas are 100% free and informational. NexoPulse <strong>never opens or closes any trade automatically</strong> and never guarantees profits. Local photo scans use client-side pixel heuristics; connect a Vision AI backend for deep pattern/text reading.</span>
        </div>
      </div>
    `;

    renderMessages(container);

    // Render professional annotated AI Technical Analysis Chart immediately
    const aiCanvas = container.querySelector('#ai-ta-canvas');
    let latestChartPng = null;
    if (aiCanvas && TV.chart.renderAnalysisChart) {
      latestChartPng = TV.chart.renderAnalysisChart(aiCanvas, idea);
    }
    const dlBtn = container.querySelector('#ai-dl-chart');
    if (dlBtn) {
      dlBtn.onclick = () => {
        if (!latestChartPng) return;
        const aLink = document.createElement('a');
        aLink.href = latestChartPng;
        aLink.download = `NexoPulse-AI-${sym.replace('/', '-')}-${tf}.png`;
        aLink.click();
        TV.store.toast('Downloaded AI Technical Analysis chart PNG', 'bull');
      };
    }
    const expBtn = container.querySelector('#ai-expand-chart');
    if (expBtn) {
      expBtn.onclick = () => {
        if (!latestChartPng) return;
        const wrap = document.createElement('div');
        wrap.className = 'modal-backdrop';
        wrap.onclick = (e) => { if (e.target === wrap) wrap.remove(); };
        wrap.innerHTML = `<div class="modal modal-lg" style="max-width:1100px">
          <div class="modal-header"><h3>AI Technical Analysis Chart — ${sym} (${tf})</h3><button class="btn-icon" aria-label="Close">${TV.icon('x', 16)}</button></div>
          <div class="modal-body" style="padding:10px;background:#070c16"><img src="${latestChartPng}" style="width:100%;height:auto;border-radius:8px;display:block" alt="AI Annotated Technical Analysis Chart" /></div>
        </div>`;
        wrap.querySelector('.btn-icon').onclick = () => wrap.remove();
        document.body.appendChild(wrap);
      };
    }

    // Fetch real crypto candles if applicable so the trade idea uses live exchange data
    if (TV.live && TV.live.isLiveSymbol(sym)) {
      TV.live.loadCandles(sym, tf);
    }

    // Simple Trade Idea buttons (all safe, NONE execute trades automatically!)
    const cBtn = container.querySelector('#idea-open-chart');
    if (cBtn) cBtn.onclick = () => TV.app.navigate('technical');
    const rBtn = container.querySelector('#idea-send-calc');
    if (rBtn) rBtn.onclick = () => {
      TV.store.state.calcPrefill = JSON.parse(rBtn.dataset.calc);
      TV.app.navigate('calculator');
    };
    const tBtn = container.querySelector('#idea-open-trade');
    if (tBtn) tBtn.onclick = () => {
      TV.store.toast('Opened Trade Terminal — manual review & checkbox confirmation required.', 'info');
      TV.app.navigate('trading');
    };

    container.querySelector('#ai-sym-select').onchange = (e) => {
      TV.store.state.selectedSymbol = e.target.value;
      render(container);
    };
    container.querySelector('#ai-tf-select').onchange = (e) => {
      TV.store.state.timeframe = e.target.value;
      render(container);
    };
    container.querySelector('#ai-clear-btn').onclick = () => {
      TV.store.state.aiMessages = [];
      seedWelcome();
      renderMessages(container);
    };

    container.querySelectorAll('[data-prompt]').forEach((b) => {
      b.onclick = () => sendUserQuery(container, b.dataset.prompt);
    });

    container.querySelector('#ai-form').onsubmit = (e) => {
      e.preventDefault();
      const inp = container.querySelector('#ai-input');
      const txt = inp.value.trim();
      if (!txt) return;
      inp.value = '';
      sendUserQuery(container, txt);
    };

    // File Upload / Drag & Drop
    const dz = container.querySelector('#ai-dropzone');
    const fi = container.querySelector('#ai-file-input');
    dz.onclick = () => fi.click();
    dz.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') fi.click(); };
    dz.ondragover = (e) => { e.preventDefault(); dz.classList.add('dragover'); };
    dz.ondragleave = () => dz.classList.remove('dragover');
    dz.ondrop = (e) => {
      e.preventDefault();
      dz.classList.remove('dragover');
      const file = e.dataTransfer.files[0];
      if (file) handleImageFile(container, file);
    };
    fi.onchange = () => { if (fi.files[0]) handleImageFile(container, fi.files[0]); fi.value = ''; };

    // Clipboard Paste (Ctrl+V) support for fast screenshot analysis
    if (window._tvPasteHandler) document.removeEventListener('paste', window._tvPasteHandler);
    window._tvPasteHandler = (e) => {
      if (TV.store.state.route !== 'assistant') return;
      const items = e.clipboardData && e.clipboardData.items;
      if (!items) return;
      for (const it of items) {
        if (it.type.startsWith('image/')) {
          const f = it.getAsFile();
          if (f) handleImageFile(container, f);
          break;
        }
      }
    };
    document.addEventListener('paste', window._tvPasteHandler);

    // Analyze Live Chart Free button
    container.querySelector('#ai-snap-live').onclick = async () => {
      const status = container.querySelector('#ai-scan-status');
      status.style.display = 'flex';
      status.textContent = `Analyzing live ${sym} (${tf}) chart…`;

      const freshIdea = TV.ai.buildSimpleTradeIdea(sym, tf);
      const off = document.createElement('canvas');
      const holder = document.createElement('div');
      holder.style.position = 'fixed';
      holder.style.left = '-9999px';
      holder.style.width = '980px';
      holder.appendChild(off);
      document.body.appendChild(holder);
      const url = TV.chart.renderAnalysisChart(off, freshIdea);
      holder.remove();

      TV.store.state.aiMessages.push({ role: 'user', text: `Generate AI Technical Analysis chart for ${sym} (${tf})` });
      renderMessages(container);
      const liveRes = TV.ai.generateReply(`Analyze ${sym} scenario`, sym, tf);
      const fmtPct = (v) => (v >= 0 ? '+' : '') + v.toFixed(2) + '%';
      TV.store.state.aiMessages.push({
        role: 'ai',
        title: `AI Technical Analysis Chart — ${sym} (${tf})`,
        html: `<img src="${url}" style="width:100%;max-width:680px;height:auto;border-radius:8px;border:1px solid var(--border-default);margin-bottom:10px;display:block" alt="AI Annotated Technical Analysis Chart for ${sym}" />` +
              `<p style="background:var(--bg-panel);padding:9px 11px;border-radius:6px;border-left:3px solid var(--accent-cyan)"><strong>Analysis summary:</strong> ${TV.store.escapeHtml(freshIdea.headline)}</p>` +
              `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:6px;margin:8px 0">` +
                `<div class="level-box"><small>Entry Level</small><strong class="mono">${TV.data.formatPrice(freshIdea.entry, asset.decimals)}</strong></div>` +
                `<div class="level-box"><small>Stop Loss (SL)</small><strong class="mono text-bear">${TV.data.formatPrice(freshIdea.stopLoss, asset.decimals)}</strong><div class="text-bear mono" style="font-size:10px">${fmtPct(freshIdea.stopLossPct)}</div></div>` +
                `<div class="level-box"><small>TP1 (${freshIdea.tp1R.toFixed(1)}R)</small><strong class="mono text-bull">${TV.data.formatPrice(freshIdea.tp1, asset.decimals)}</strong><div class="text-bull mono" style="font-size:10px">${fmtPct(freshIdea.tp1Pct)} · ${freshIdea.tp1Src}</div></div>` +
                `<div class="level-box"><small>TP2 (${freshIdea.tp2R.toFixed(1)}R)</small><strong class="mono text-bull">${TV.data.formatPrice(freshIdea.tp2, asset.decimals)}</strong><div class="text-bull mono" style="font-size:10px">${fmtPct(freshIdea.tp2Pct)} · ${freshIdea.tp2Src}</div></div>` +
                `<div class="level-box"><small>TP3 (${freshIdea.tp3R.toFixed(1)}R)</small><strong class="mono text-bull">${TV.data.formatPrice(freshIdea.tp3, asset.decimals)}</strong><div class="text-bull mono" style="font-size:10px">${fmtPct(freshIdea.tp3Pct)} · ${freshIdea.tp3Src}</div></div>` +
              `</div>` +
              '<hr style="border:none;border-top:1px solid var(--border-subtle);margin:10px 0"/>' +
              liveRes.html,
        disclaimer: 'Manual decisions only — NexoPulse never executes trades automatically.'
      });
      status.style.display = 'none';
      renderMessages(container);
    };
  }

  function sendUserQuery(container, text) {
    TV.store.state.aiMessages.push({ role: 'user', text });
    const reply = TV.ai.generateReply(text, TV.store.state.selectedSymbol, TV.store.state.timeframe);
    TV.store.state.aiMessages.push({ role: 'ai', ...reply });
    renderMessages(container);
  }

  async function handleImageFile(container, file) {
    if (!file.type.startsWith('image/')) {
      TV.store.toast('Please upload a valid PNG, JPG, or WebP image file.', 'bear');
      return;
    }
    const status = container.querySelector('#ai-scan-status');
    if (status) { status.style.display = 'flex'; status.textContent = 'Resizing & scanning uploaded chart…'; }
    try {
      const dataUrl = await TV.ai.resizeImageFile(file, 1280);
      TV.store.state.aiMessages.push({ role: 'user', text: `Uploaded chart: ${file.name || 'pasted-chart.png'}`, img: dataUrl });
      renderMessages(container);
      const result = await TV.ai.analyzeChartImage(dataUrl, file.name || 'pasted-chart.png');
      TV.store.state.aiMessages.push({ role: 'ai', ...result });
      renderMessages(container);
    } finally {
      if (status) status.style.display = 'none';
    }
  }

  function renderMessages(container) {
    const el = container.querySelector('#ai-messages');
    if (!el) return;
    const esc = TV.store.escapeHtml;
    el.innerHTML = TV.store.state.aiMessages.map((m) => {
      if (m.role === 'user') {
        return `<div class="msg msg-user"><div>${esc(m.text)}</div>${m.img ? `<img src="${m.img}" class="msg-img-thumb" alt="Uploaded trading chart" />` : ''}</div>`;
      }
      return `
        <div class="msg msg-ai">
          ${m.title ? `<h4 style="color:var(--text-primary);font-size:13.5px;margin-bottom:6px">${esc(m.title)}</h4>` : ''}
          ${m.html}
          ${m.disclaimer ? `<div style="margin-top:8px;padding-top:7px;border-top:1px solid var(--border-subtle);font-size:11px;color:var(--text-muted)">${TV.icon('shield', 11)} ${esc(m.disclaimer)}</div>` : ''}
        </div>
      `;
    }).join('');
    el.scrollTop = el.scrollHeight;
  }

  function onCandlesLoaded(container, payload) {
    if (!container || !payload) return;
    if (payload.symbol === TV.store.state.selectedSymbol && payload.timeframe === TV.store.state.timeframe) {
      render(container);
    }
  }

  function destroy() {
    if (window._tvPasteHandler) {
      document.removeEventListener('paste', window._tvPasteHandler);
      window._tvPasteHandler = null;
    }
  }

  TV.views = TV.views || {};
  TV.views.assistant = { render, onCandlesLoaded, destroy };
})(window.TV = window.TV || {});
