/* NexoPulse – View 16: Contact & Inquiries Form (Saves directly to Supabase public.inquiries) */
(function (TV) {
  const LOCAL_INQ_KEY = 'np_local_inquiries';

  function loadLocalInquiries() {
    try { return JSON.parse(localStorage.getItem(LOCAL_INQ_KEY) || '[]'); } catch (_) { return []; }
  }
  function saveLocalInquiry(row) {
    const list = loadLocalInquiries();
    list.unshift(row);
    try { localStorage.setItem(LOCAL_INQ_KEY, JSON.stringify(list.slice(0, 50))); } catch (_) {}
  }

  function render(container) {
    const esc = TV.store.escapeHtml;
    const u = TV.store.state.user;
    const cfg = TV.supabase ? TV.supabase.loadConfig() : null;
    const localRows = loadLocalInquiries();

    container.innerHTML = `
      <div class="stack">
        <div class="grid-calc" style="align-items:start">
          <!-- Contact / Inquiry Submission Form -->
          <section class="panel">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">${TV.icon('send', 16)} Send an Inquiry</h2>
                <div class="panel-subtitle">Questions, Pro UPI payment verification, support, or feature requests.</div>
              </div>
              <span class="badge ${cfg ? 'badge-bull' : 'badge-warn'}">${cfg ? '● SUPABASE CONNECTED' : 'LOCAL QUEUE'}</span>
            </div>
            <form id="inq-form" class="panel-body stack">
              <div class="grid-2">
                <div class="field">
                  <label for="inq-name">Full Name *</label>
                  <input id="inq-name" class="input" required maxlength="120" value="${esc(u ? u.name : '')}" placeholder="Your name" />
                </div>
                <div class="field">
                  <label for="inq-email">Email Address *</label>
                  <input id="inq-email" class="input" type="email" required maxlength="200" value="${esc(u ? u.email : '')}" placeholder="you@example.com" />
                </div>
              </div>

              <div class="grid-2">
                <div class="field">
                  <label for="inq-phone">Phone / WhatsApp (optional)</label>
                  <input id="inq-phone" class="input mono" maxlength="40" placeholder="+91 ..." />
                </div>
                <div class="field">
                  <label for="inq-topic">Topic</label>
                  <select id="inq-topic" class="select">
                    <option>General Inquiry</option>
                    <option>Pro Plan / UPI Verification</option>
                    <option>Technical Support</option>
                    <option>Feature Request</option>
                    <option>Exchange Integration</option>
                    <option>Partnership</option>
                  </select>
                </div>
              </div>

              <div class="field">
                <label for="inq-sym">Related Market / Symbol (optional)</label>
                <input id="inq-sym" class="input mono" placeholder="e.g. BTC/USDT, XAU/USD" value="${esc(TV.store.state.selectedSymbol)}" />
              </div>

              <div class="field">
                <label for="inq-msg">Message / Inquiry Details *</label>
                <textarea id="inq-msg" class="textarea" required minlength="3" maxlength="4000" style="min-height:110px" placeholder="Tell us how we can help, or include your UPI UTR reference ID for Pro activation..."></textarea>
              </div>

              <div id="inq-status"></div>
              <button type="submit" class="btn btn-primary" id="inq-submit">${TV.icon('send', 14)} Submit Inquiry</button>
            </form>
          </section>

          <!-- Supabase Backend Configuration & Recent Submissions -->
          <aside class="stack">
            <section class="panel">
              <div class="panel-header">
                <h3 class="panel-title">${TV.icon('shield', 15)} Supabase Backend Settings</h3>
              </div>
              <form id="sb-cfg-form" class="panel-body stack" style="gap:10px">
                <p class="text-secondary" style="margin:0;font-size:12px">
                  Your new project <strong>NexoPulse</strong> (<code>sglzqkxamuiiptkpkrvu</code>, region <code>ap-south-1</code>) is created and <strong>ACTIVE_HEALTHY</strong>.
                  Paste your <strong>Project URL</strong> and <strong>publishable key</strong> below (never paste a <code>service_role</code> key!).
                </p>
                <div class="field">
                  <label for="sb-url">Project URL</label>
                  <input id="sb-url" class="input mono" placeholder="https://sglzqkxamuiiptkpkrvu.supabase.co" value="${esc(cfg ? cfg.url : 'https://sglzqkxamuiiptkpkrvu.supabase.co')}" required />
                </div>
                <div class="field">
                  <label for="sb-key">Publishable / Anon Key</label>
                  <input id="sb-key" class="input mono" type="password" placeholder="sb_publishable_... or anon JWT" value="${esc(cfg ? cfg.publishableKey : '')}" required />
                </div>
                <div class="row" style="gap:8px">
                  <button type="submit" class="btn btn-sm btn-bull" style="flex:1">Save & Connect</button>
                  ${cfg ? `<button type="button" class="btn btn-sm" id="sb-test-btn">Test</button><button type="button" class="btn btn-sm btn-ghost text-bear" id="sb-clear-btn">Disconnect</button>` : ''}
                </div>
              </form>
            </section>

            <section class="panel">
              <div class="panel-header">
                <h3 class="panel-title">Your Recent Submissions (${localRows.length})</h3>
              </div>
              <div class="panel-body stack" style="gap:7px;max-height:260px;overflow-y:auto">
                ${localRows.length ? localRows.map((r) => `
                  <div style="background:var(--bg-card);border:1px solid var(--border-subtle);border-radius:var(--radius-sm);padding:8px 10px;font-size:12px">
                    <div class="row-between">
                      <strong>${esc(r.topic)}</strong>
                      <span class="badge ${r.synced ? 'badge-bull' : 'badge-warn'}" style="font-size:9.5px">${r.synced ? 'SAVED TO SUPABASE' : 'LOCAL ONLY'}</span>
                    </div>
                    <div class="text-secondary" style="margin-top:3px">${esc(r.message.slice(0, 110))}${r.message.length > 110 ? '…' : ''}</div>
                    <div class="text-muted mono" style="font-size:10.5px;margin-top:3px">${new Date(r.ts).toLocaleString()}</div>
                  </div>
                `).join('') : '<div class="text-muted" style="font-size:12px">No inquiries submitted in this browser yet.</div>'}
              </div>
            </section>
          </aside>
        </div>
      </div>
    `;

    // Wire Inquiry Submission
    container.querySelector('#inq-form').onsubmit = async (e) => {
      e.preventDefault();
      const btn = container.querySelector('#inq-submit');
      const st = container.querySelector('#inq-status');
      btn.disabled = true;
      st.innerHTML = '';

      const payload = {
        name: container.querySelector('#inq-name').value.trim(),
        email: container.querySelector('#inq-email').value.trim(),
        phone: container.querySelector('#inq-phone').value.trim(),
        topic: container.querySelector('#inq-topic').value,
        symbol: container.querySelector('#inq-sym').value.trim(),
        message: container.querySelector('#inq-msg').value.trim()
      };

      let synced = false;
      try {
        if (TV.supabase && TV.supabase.isConfigured()) {
          const res = await TV.supabase.submitInquiry(payload);
          synced = Boolean(res && res.saved);
        }
        saveLocalInquiry({ ...payload, synced, ts: Date.now() });
        if (synced) {
          st.innerHTML = `<div class="banner banner-bull">${TV.icon('check', 15)}<span><strong>Thank you!</strong> Your inquiry has been saved securely to Supabase (<code>public.inquiries</code>).</span></div>`;
          TV.store.toast('Inquiry saved to Supabase!', 'bull');
        } else {
          st.innerHTML = `<div class="banner banner-warn">${TV.icon('alert', 15)}<span>Saved locally in this browser. Connect your Supabase Publishable Key on the right (and run <code>supabase/schema.sql</code>) to store submissions in the cloud.</span></div>`;
          TV.store.toast('Inquiry saved locally (Supabase key not yet set)', 'warn');
        }
        container.querySelector('#inq-msg').value = '';
        setTimeout(() => { if (TV.store.state.route === 'contact') render(container); }, 900);
      } catch (err) {
        st.innerHTML = `<div class="banner banner-bear">${TV.icon('alert', 15)}<span>Failed to save to Supabase: ${esc(err.message)}</span></div>`;
        TV.store.toast('Error saving inquiry: ' + err.message, 'bear');
      } finally {
        btn.disabled = false;
      }
    };

    // Wire Supabase Config Form
    container.querySelector('#sb-cfg-form').onsubmit = async (e) => {
      e.preventDefault();
      try {
        TV.supabase.saveConfig(container.querySelector('#sb-url').value, container.querySelector('#sb-key').value);
        await TV.supabase.testConnection();
        TV.store.toast('Connected to Supabase successfully!', 'bull');
        render(container);
      } catch (err) {
        TV.store.toast(err.message, 'bear');
      }
    };
    const testBtn = container.querySelector('#sb-test-btn');
    if (testBtn) testBtn.onclick = async () => {
      try {
        await TV.supabase.testConnection();
        TV.store.toast('Supabase connection OK!', 'bull');
      } catch (err) {
        TV.store.toast('Connection test failed: ' + err.message, 'bear');
      }
    };
    const clrBtn = container.querySelector('#sb-clear-btn');
    if (clrBtn) clrBtn.onclick = () => {
      TV.supabase.clearConfig();
      TV.store.toast('Disconnected Supabase config', 'info');
      render(container);
    };
  }

  TV.views = TV.views || {};
  TV.views.contact = { render };
})(window.TV = window.TV || {});
