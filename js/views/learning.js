/* NexoPulse – View 7: Learning Center (All 7 Educational Modules + SVG Candlestick Diagrams + Quizzes) */
(function (TV) {
  let activeCat = 'All';
  let searchQ = '';

  const CATEGORIES = [
    'All', 'Beginner Guides', 'Technical Analysis', 'Candlestick Patterns',
    'Price Action Strategies', 'Risk Management', 'Trading Psychology', 'Advanced Strategies'
  ];

  function candlestickDiagramSvg() {
    const patterns = [
      { name: 'Hammer', bias: 'Bullish Reversal', draw: '<line x1="35" y1="18" x2="35" y2="72" stroke="#10b981" stroke-width="2"/><rect x="27" y="24" width="16" height="14" rx="1" fill="#10b981"/>' },
      { name: 'Shooting Star', bias: 'Bearish Reversal', draw: '<line x1="35" y1="14" x2="35" y2="68" stroke="#ef4444" stroke-width="2"/><rect x="27" y="48" width="16" height="14" rx="1" fill="#ef4444"/>' },
      { name: 'Bull Engulfing', bias: 'Bullish Reversal', draw: '<line x1="23" y1="34" x2="23" y2="62" stroke="#ef4444" stroke-width="2"/><rect x="17" y="40" width="12" height="16" rx="1" fill="#ef4444"/><line x1="45" y1="20" x2="45" y2="70" stroke="#10b981" stroke-width="2"/><rect x="37" y="28" width="16" height="34" rx="1" fill="#10b981"/>' },
      { name: 'Doji', bias: 'Indecision', draw: '<line x1="35" y1="14" x2="35" y2="72" stroke="#f59e0b" stroke-width="2"/><line x1="24" y1="43" x2="46" y2="43" stroke="#f59e0b" stroke-width="3"/>' }
    ];
    return `
      <div class="grid-4" style="margin:12px 0">
        ${patterns.map((p) => `
          <div style="background:var(--bg-card);border:1px solid var(--border-subtle);border-radius:var(--radius-md);padding:10px;text-align:center">
            <svg viewBox="0 0 70 84" style="width:64px;height:76px;margin:0 auto;display:block">${p.draw}</svg>
            <strong style="display:block;font-size:12.5px">${p.name}</strong>
            <span class="text-muted" style="font-size:11px">${p.bias}</span>
          </div>
        `).join('')}
      </div>
    `;
  }

  function render(container) {
    const lessons = TV.data.LESSONS;
    const done = TV.store.state.learningProgress;
    const pct = Math.round((done.length / lessons.length) * 100);
    const filtered = lessons.filter((l) =>
      (activeCat === 'All' || l.category === activeCat) &&
      (!searchQ || (l.title + ' ' + l.summary + ' ' + l.category).toLowerCase().includes(searchQ.toLowerCase()))
    );
    const esc = TV.store.escapeHtml;

    container.innerHTML = `
      <div class="stack">
        <!-- Header & Progress -->
        <section class="panel">
          <div class="panel-body row-between">
            <div style="max-width:600px">
              <h2 style="margin:0;font-size:18px">${TV.icon('book', 18)} NexoPulse Academy</h2>
              <p class="text-secondary" style="margin:4px 0 0;font-size:13px">Structured lessons covering beginner guides, technical analysis, candlestick patterns, price action, risk management, trading psychology, and advanced strategies.</p>
            </div>
            <div style="min-width:220px">
              <div class="row-between" style="font-size:12px;margin-bottom:5px">
                <span class="text-secondary">Your Progress</span>
                <strong class="mono">${done.length} / ${lessons.length} (${pct}%)</strong>
              </div>
              <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
              <button type="button" class="btn btn-sm btn-primary" id="lc-ai-help" style="width:100%;margin-top:8px">${TV.icon('bot', 13)} AI Learning Assistant</button>
            </div>
          </div>
        </section>

        <!-- Category Filters & Search -->
        <div class="row-between">
          <div class="row" style="gap:6px">
            ${CATEGORIES.map((c) => `<button class="chip ${activeCat === c ? 'active' : ''}" data-lcat="${c}">${c}</button>`).join('')}
          </div>
          <input id="l-search" class="input" placeholder="Search lessons..." value="${esc(searchQ)}" style="width:210px;padding:6px 10px" />
        </div>

        <!-- Candlestick Pattern Quick Reference -->
        ${activeCat === 'All' || activeCat === 'Candlestick Patterns' ? `
          <section class="panel">
            <div class="panel-header">
              <h3 class="panel-title">${TV.icon('candles', 15)} Core Candlestick Pattern Reference</h3>
              <span class="badge badge-info">Visual Guide</span>
            </div>
            <div class="panel-body" style="padding:4px 14px 14px">${candlestickDiagramSvg()}</div>
          </section>
        ` : ''}

        <!-- Lessons Grid -->
        <div class="grid-3">
          ${filtered.map((l) => {
            const isDone = done.includes(l.id);
            const lvlCls = l.level === 'Beginner' ? 'badge-bull' : l.level === 'Intermediate' ? 'badge-info' : 'badge-purple';
            return `
              <article class="lesson-card" data-open-lesson="${l.id}">
                <div class="row-between">
                  <span class="badge ${lvlCls}">${l.level}</span>
                  <span class="badge ${isDone ? 'badge-bull' : 'badge-neutral'}">${isDone ? TV.icon('check', 11) + ' Completed' : l.readTime}</span>
                </div>
                <div class="text-cyan" style="font-size:11.5px;font-weight:700;color:var(--accent-cyan)">${esc(l.category)}</div>
                <h3 style="margin:0;font-size:14.5px;line-height:1.35">${esc(l.title)}</h3>
                <p class="text-secondary" style="margin:0;font-size:12.5px;flex:1">${esc(l.summary)}</p>
                <div class="row-between" style="margin-top:6px;padding-top:8px;border-top:1px solid var(--border-subtle);font-size:12px;color:var(--accent)">
                  <strong>${isDone ? 'Review Lesson' : 'Read Lesson & Quiz'}</strong>
                  ${TV.icon('arrowRight', 13)}
                </div>
              </article>
            `;
          }).join('') || '<div class="empty-state panel" style="grid-column:1/-1">No lessons match your filter.</div>'}
        </div>
      </div>
    `;

    const lcAiBtn = container.querySelector('#lc-ai-help');
    if (lcAiBtn) lcAiBtn.onclick = () => {
      if (TV.views.beginners && TV.views.beginners.openLearningAssistant) {
        TV.views.beginners.openLearningAssistant({
          title: 'Learning Center (Beginner Help)',
          def: 'Ask simple questions about candlestick patterns, chart patterns, support & resistance, trend & volume, liquidity, and basic risk.',
          example: 'Try asking: "What is support and resistance in simple words?" or "How does a stop loss protect me?"',
          mistake: 'Jumping into advanced strategies or risking real money before practicing the basics in Demo mode.',
          category: 'Learning Center'
        });
      }
    };
    container.querySelectorAll('[data-lcat]').forEach((b) => {
      b.onclick = () => { activeCat = b.dataset.lcat; render(container); };
    });
    const si = container.querySelector('#l-search');
    si.oninput = () => { searchQ = si.value; render(container); container.querySelector('#l-search').focus(); };
    container.querySelectorAll('[data-open-lesson]').forEach((card) => {
      card.onclick = () => {
        const l = lessons.find((x) => x.id === card.dataset.openLesson);
        if (l) openLessonModal(container, l);
      };
    });
  }

  function openLessonModal(container, l) {
    const isDone = TV.store.state.learningProgress.includes(l.id);
    const esc = TV.store.escapeHtml;
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.onclick = (e) => { if (e.target === wrap) wrap.remove(); };
    wrap.innerHTML = `
      <div class="modal modal-lg" role="dialog" aria-modal="true">
        <div class="modal-header">
          <div>
            <div class="row" style="gap:6px;margin-bottom:3px">
              <span class="badge badge-info">${esc(l.category)}</span>
              <span class="badge badge-neutral">${l.level} · ${l.readTime}</span>
            </div>
            <h3>${esc(l.title)}</h3>
          </div>
          <button class="btn-icon" id="lm-close" aria-label="Close">${TV.icon('x', 16)}</button>
        </div>
        <div class="modal-body stack">
          <p style="font-size:14px;line-height:1.65;margin:0">${esc(l.body)}</p>
          ${l.diagramType === 'candles' ? candlestickDiagramSvg() : ''}
          <div style="background:var(--bg-card);border:1px solid var(--border-subtle);border-radius:var(--radius-md);padding:13px 16px">
            <strong style="display:block;margin-bottom:6px;color:var(--accent-cyan)">Key Takeaways</strong>
            <ul style="margin:0;padding-left:18px;font-size:13px;line-height:1.6">
              ${l.takeaways.map((tk) => `<li>${esc(tk)}</li>`).join('')}
            </ul>
          </div>
          ${l.quiz ? `
            <div style="background:var(--bg-card);border:1px solid var(--border-subtle);border-radius:var(--radius-md);padding:13px 16px">
              <strong style="display:block;margin-bottom:6px">Quick Knowledge Check</strong>
              <p style="margin:0 0 10px;font-size:13px">${esc(l.quiz.q)}</p>
              <div class="stack" style="gap:6px">
                ${l.quiz.options.map((opt, idx) => `<button type="button" class="btn" style="justify-content:flex-start;text-align:left" data-qopt="${idx}">${esc(opt)}</button>`).join('')}
              </div>
              <div id="quiz-feedback" style="margin-top:10px;font-size:12.5px"></div>
            </div>
          ` : ''}
        </div>
        <div class="modal-footer" style="justify-content:space-between;flex-wrap:wrap;gap:8px">
          <div class="row" style="gap:8px;flex-wrap:wrap">
            <button type="button" class="btn btn-primary" id="lm-ai-help">${TV.icon('bot', 13)} AI Learning Assistant</button>
            <button type="button" class="btn" id="lm-practice">${TV.icon('candles', 13)} Practice on Chart</button>
          </div>
          <button type="button" class="btn ${isDone ? '' : 'btn-bull'}" id="lm-complete">${TV.icon('check', 13)} ${isDone ? 'Mark Incomplete' : 'Mark Completed'}</button>
        </div>
      </div>
    `;
    document.body.appendChild(wrap);
    wrap.querySelector('#lm-close').onclick = () => wrap.remove();
    wrap.querySelector('#lm-ai-help').onclick = () => {
      if (TV.views.beginners && TV.views.beginners.openLearningAssistant) {
        TV.views.beginners.openLearningAssistant({
          title: l.title,
          def: l.summary,
          example: (l.points && l.points[0]) || '',
          mistake: (l.points && l.points[l.points.length - 1]) || '',
          category: l.category
        });
      }
    };
    wrap.querySelector('#lm-practice').onclick = () => { wrap.remove(); TV.app.navigate('technical'); };
    wrap.querySelector('#lm-complete').onclick = () => {
      TV.store.toggleLessonComplete(l.id);
      wrap.remove();
      render(container);
    };
    wrap.querySelectorAll('[data-qopt]').forEach((btn) => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.qopt);
        const fb = wrap.querySelector('#quiz-feedback');
        if (idx === l.quiz.answer) {
          fb.innerHTML = `<div class="banner banner-bull">${TV.icon('check', 14)}<span><strong>Correct!</strong> ${esc(l.quiz.explain)}</span></div>`;
          if (!TV.store.state.learningProgress.includes(l.id)) {
            TV.store.toggleLessonComplete(l.id);
          }
        } else {
          fb.innerHTML = `<div class="banner banner-bear">${TV.icon('alert', 14)}<span>Not quite — try again. ${esc(l.quiz.explain)}</span></div>`;
        }
      };
    });
  }

  TV.views = TV.views || {};
  TV.views.learning = { render };
})(window.TV = window.TV || {});
