/* NexoPulse – View 17: Institutional Portfolio, 4-Bucket Wallet, Deposits, Withdrawals & Double-Entry Ledger */
(function (TV) {
  const LEDGER_KEY = 'np_ledger_sandbox_v1';
  const SCALE = 100000000n; // 8 decimal exact integer minor units (BigInt — zero JS float rounding!)
  let activeTab = 'balances'; // 'balances' | 'deposit' | 'withdraw' | 'ledger' | 'security'
  let depRail = 'fiat_upi';
  let wdRail = 'crypto_usdt_trc20';
  let ledgerFilter = '';

  const RAILS = [
    { id: 'fiat_upi', type: 'fiat', asset: 'USDT', network: 'UPI / INR', label: 'UPI / QR (7892570421-p53d@ybl)', min: 1, feeFlat: 0, confs: 1, holdThreshold: 10000 },
    { id: 'fiat_bank', type: 'fiat', asset: 'USDT', network: 'ACH / Wire', label: 'Bank Transfer (ACH / Wire)', min: 1, feeFlat: 10, confs: 1, holdThreshold: 10000 },
    { id: 'fiat_card', type: 'fiat', asset: 'USDT', network: 'Card Gateway', label: 'Debit / Credit Card (2.9%)', min: 1, feeFlat: 0, feeBps: 290, confs: 1, holdThreshold: 5000 },
    { id: 'crypto_btc', type: 'crypto', asset: 'BTC', network: 'Bitcoin', label: 'Bitcoin (BTC)', min: 0.00001, feeFlat: 0.00015, confs: 3, holdThreshold: 0.25 },
    { id: 'crypto_eth', type: 'crypto', asset: 'ETH', network: 'ERC-20', label: 'Ethereum (ETH)', min: 0.0001, feeFlat: 0.002, confs: 12, holdThreshold: 5 },
    { id: 'crypto_usdt_trc20', type: 'crypto', asset: 'USDT', network: 'TRC-20', label: 'Tether USDT (TRC-20)', min: 0.01, feeFlat: 1, confs: 20, holdThreshold: 10000 },
    { id: 'crypto_usdt_erc20', type: 'crypto', asset: 'USDT', network: 'ERC-20', label: 'Tether USDT (ERC-20)', min: 0.01, feeFlat: 5, confs: 12, holdThreshold: 10000 },
    { id: 'crypto_paxg', type: 'crypto', asset: 'XAU', network: 'ERC-20', label: 'Gold Proxy (PAXG ERC-20)', min: 0.0001, feeFlat: 0.005, confs: 12, holdThreshold: 3 }
  ];

  // Decimal string <-> exact BigInt minor units (no floating-point errors!)
  function toMinor(str) {
    const clean = String(str || '0').trim().replace(/[^0-9.]/g, '');
    if (!clean || clean === '.') return 0n;
    const [i, f = ''] = clean.split('.');
    const frac = (f + '00000000').slice(0, 8);
    return BigInt(i || '0') * SCALE + BigInt(frac);
  }
  function fromMinor(bi, maxDec) {
    const v = BigInt(bi || 0);
    const neg = v < 0n;
    const abs = neg ? -v : v;
    const i = abs / SCALE;
    const f = (abs % SCALE).toString().padStart(8, '0').slice(0, maxDec || 6).replace(/0+$/, '');
    return (neg ? '-' : '') + i.toString() + (f ? '.' + f : '');
  }
  function newIdem(prefix) {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function defaultLedger() {
    const now = Date.now();
    return {
      antiPhishing: 'NP-SHIELD-7X',
      totpEnabled: true,
      kycTier: 2,
      accounts: {
        USDT: { available: toMinor('25000').toString(), locked: '0', pending_deposit: '0', pending_withdrawal: '0', avgEntry: '1' },
        BTC:  { available: '0', locked: '0', pending_deposit: '0', pending_withdrawal: '0', avgEntry: '0' },
        ETH:  { available: '0', locked: '0', pending_deposit: '0', pending_withdrawal: '0', avgEntry: '0' },
        XAU:  { available: '0', locked: '0', pending_deposit: '0', pending_withdrawal: '0', avgEntry: '0' },
        XAG:  { available: '0', locked: '0', pending_deposit: '0', pending_withdrawal: '0', avgEntry: '0' }
      },
      destinations: [
        { id: 'dst_1', railId: 'crypto_usdt_trc20', label: 'Primary TRC-20 Vault', addr: 'TNPulse9x8k2m...7Qp4', network: 'TRC-20', coolingDone: true },
        { id: 'dst_2', railId: 'fiat_bank', label: 'Main Checking Bank', addr: 'ACCT •••• 4821', network: 'ACH / Wire', coolingDone: true }
      ],
      deposits: [],
      withdrawals: [],
      entries: [
        {
          txId: 'TX-GENESIS', idempotencyKey: 'sandbox_seed_001', ts: now - 3600000,
          asset: 'USDT', bucket: 'available', type: 'sandbox_mint', debit: '0', credit: toMinor('25000').toString(),
          ref: 'Sandbox Initial Grant (Virtual)'
        }
      ],
      audit: [
        { ts: now - 3600000, event: 'Sandbox ledger initialized with 25,000.00 USDT virtual balance (BigInt exact minor units).' }
      ]
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(LEDGER_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.accounts && !parsed.accounts.XAG) {
          parsed.accounts.XAG = { available: '0', locked: '0', pending_deposit: '0', pending_withdrawal: '0', avgEntry: '0' };
        }
        return parsed;
      }
    } catch (_) {}
    return defaultLedger();
  }
  function saveState(st) {
    try { localStorage.setItem(LEDGER_KEY, JSON.stringify(st)); } catch (_) {}
  }

  function ensureAsset(st, asset) {
    if (!st.accounts[asset]) {
      st.accounts[asset] = { available: '0', locked: '0', pending_deposit: '0', pending_withdrawal: '0', avgEntry: '0' };
    }
    return st.accounts[asset];
  }

  function livePriceOf(asset) {
    if (asset === 'USDT') return 1;
    if (asset === 'XAU') return TV.data.getAsset('XAU/USD').price;
    if (asset === 'XAG') return TV.data.getAsset('XAG/USD').price;
    const found = TV.data.getAsset(asset + '/USDT');
    return found ? found.price : 1;
  }

  function render(container) {
    const st = loadState();
    const esc = TV.store.escapeHtml;
    const isFeedStale = !TV.store.state.liveRunning || !(TV.live && TV.live.status.connected);

    // Compute live equity across all 4 buckets
    let totalEquityUsd = 0;
    let totalAvailableUsd = 0;
    let totalPendingDepUsd = 0;
    let totalPendingWdUsd = 0;
    Object.keys(st.accounts).forEach((asset) => {
      const a = st.accounts[asset];
      const px = livePriceOf(asset);
      const av = Number(fromMinor(a.available, 8));
      const lk = Number(fromMinor(a.locked, 8));
      const pd = Number(fromMinor(a.pending_deposit, 8));
      const pw = Number(fromMinor(a.pending_withdrawal, 8));
      totalEquityUsd += (av + lk + pw) * px;
      totalAvailableUsd += av * px;
      totalPendingDepUsd += pd * px;
      totalPendingWdUsd += pw * px;
    });

    container.innerHTML = `
      <div class="stack" style="padding-bottom:68px">
        <!-- Stale-Data Feed Warning Banner (shown automatically if feed drops/paused) -->
        ${isFeedStale ? `
          <div class="banner banner-bear" role="alert">
            ${TV.icon('alert', 16)}
            <span><strong>Stale Market Feed Warning:</strong> Real-time WebSocket stream is paused or disconnected. Live valuations may be outdated — live orders are blocked in production when feeds drop.</span>
          </div>
        ` : ''}

        <!-- DEMO / VIRTUAL Architecture Banner -->
        <div class="banner banner-warn">
          ${TV.icon('shield', 16)}
          <div style="flex:1">
            <strong>DEMO / VIRTUAL WALLET ONLY — NOT REAL MONEY</strong> — Add any positive custom amount of virtual demo funds instantly. Real-money deposits, withdrawals, and live trades are <strong>disabled (<code>403 REAL_MONEY_DISABLED</code>)</strong>. Data persists locally in your browser and never touches live-account tables or payment gateways.
          </div>
          <span class="badge badge-warn" style="align-self:center">DEMO / VIRTUAL</span>
        </div>

        <!-- Portfolio KPIs -->
        <div class="grid-4">
          <div class="stat-card">
            <div class="stat-label">Total Equity (Demo / Virtual)</div>
            <div class="stat-value">${TV.data.formatCurrency(totalEquityUsd)}</div>
            <div class="stat-meta">Virtual Only · Anti-Phishing: <code style="font-size:10.5px">${esc(st.antiPhishing)}</code></div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Available Balance (Demo)</div>
            <div class="stat-value text-bull">${TV.data.formatCurrency(totalAvailableUsd)}</div>
            <div class="stat-meta">Ready for demo crypto, gold &amp; silver</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Pending Demo Credits</div>
            <div class="stat-value text-warn">${TV.data.formatCurrency(totalPendingDepUsd)}</div>
            <div class="stat-meta">${st.deposits.filter((d) => d.status !== 'credited' && d.status !== 'failed').length} awaiting simulation</div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Pending Demo Withdrawals</div>
            <div class="stat-value" style="color:var(--accent-purple)">${TV.data.formatCurrency(totalPendingWdUsd)}</div>
            <div class="stat-meta">${st.withdrawals.filter((w) => ['requested', 'under_review', 'approved', 'broadcasting'].includes(w.status)).length} virtual queue</div>
          </div>
        </div>

        <!-- Navigation Tabs -->
        <section class="panel">
          <div class="panel-header">
            <div class="seg-group" role="tablist">
              <button class="seg-btn ${activeTab === 'balances' ? 'active' : ''}" data-wt="balances">4-Bucket Balances</button>
              <button class="seg-btn ${activeTab === 'deposit' ? 'active' : ''}" data-wt="deposit">Add Demo Funds</button>
              <button class="seg-btn ${activeTab === 'withdraw' ? 'active' : ''}" data-wt="withdraw">Withdrawals</button>
              <button class="seg-btn ${activeTab === 'ledger' ? 'active' : ''}" data-wt="ledger">Immutable Ledger (${st.entries.length})</button>
              <button class="seg-btn ${activeTab === 'security' ? 'active' : ''}" data-wt="security">Security & Audit</button>
            </div>
            <div class="row" style="gap:6px">
              <button class="btn btn-sm" id="wl-export-csv">${TV.icon('download', 12)} Export CSV</button>
              <button class="btn btn-sm" id="wl-reset">${TV.icon('refresh', 12)} Reset Sandbox</button>
            </div>
          </div>
          <div id="wl-body"></div>
        </section>

        <!-- Sticky Mobile-Friendly Buy/Sell Bar -->
        <div class="wl-sticky-bar">
          <button class="btn btn-bull" style="flex:1" id="wl-quick-buy">Quick BUY</button>
          <button class="btn btn-bear" style="flex:1" id="wl-quick-sell">Quick SELL</button>
        </div>
      </div>
    `;

    renderTab(container, st);

    container.querySelectorAll('[data-wt]').forEach((b) => {
      b.onclick = () => { activeTab = b.dataset.wt; render(container); };
    });
    container.querySelector('#wl-reset').onclick = () => {
      if (!confirm('Reset sandbox wallet ledger back to 25,000.00 USDT?')) return;
      saveState(defaultLedger());
      TV.store.toast('Sandbox ledger reset', 'info');
      render(container);
    };
    container.querySelector('#wl-export-csv').onclick = () => exportLedgerCsv(st);
    container.querySelector('#wl-quick-buy').onclick = () => TV.app.navigate('trading');
    container.querySelector('#wl-quick-sell').onclick = () => TV.app.navigate('trading');
  }

  function renderTab(container, st) {
    const body = container.querySelector('#wl-body');
    const esc = TV.store.escapeHtml;

    if (activeTab === 'balances') {
      body.innerHTML = `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Asset</th>
                <th class="text-right">Available</th>
                <th class="text-right">Locked (Orders)</th>
                <th class="text-right">Pending Deposit</th>
                <th class="text-right">Pending Withdrawal</th>
                <th class="text-right">Live Price</th>
                <th class="text-right">Total Valuation</th>
              </tr>
            </thead>
            <tbody>
              ${Object.entries(st.accounts).map(([asset, a]) => {
                const px = livePriceOf(asset);
                const valUsd = (Number(fromMinor(a.available, 8)) + Number(fromMinor(a.locked, 8)) + Number(fromMinor(a.pending_withdrawal, 8))) * px;
                return `
                  <tr>
                    <td><strong>${asset}</strong></td>
                    <td class="text-right mono text-bull"><strong>${fromMinor(a.available, 6)}</strong></td>
                    <td class="text-right mono">${fromMinor(a.locked, 6)}</td>
                    <td class="text-right mono text-warn">${fromMinor(a.pending_deposit, 6)}</td>
                    <td class="text-right mono" style="color:var(--accent-purple)">${fromMinor(a.pending_withdrawal, 6)}</td>
                    <td class="text-right mono">${TV.data.formatCurrency(px)}</td>
                    <td class="text-right mono"><strong>${TV.data.formatCurrency(valUsd)}</strong></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `;
    } else if (activeTab === 'deposit') {
      body.innerHTML = `
        <div class="panel-body grid-calc" style="align-items:start">
          <form id="wl-demo-form" class="stack">
            <div class="banner banner-info" style="font-size:12px">
              ${TV.icon('shield', 15)}
              <span><strong>Instant Custom Demo Funds (Virtual Only):</strong> Enter any positive custom amount to immediately update your local Demo / Virtual balance. Never touches live tables or payment gateways.</span>
            </div>
            <div class="field">
              <label for="wl-demo-asset">Virtual Asset</label>
              <select id="wl-demo-asset" class="select">
                <option value="USDT">USDT (Demo Dollar)</option>
                <option value="BTC">BTC (Demo Bitcoin)</option>
                <option value="ETH">ETH (Demo Ethereum)</option>
                <option value="XAU">XAU (Demo Gold oz)</option>
                <option value="XAG">XAG (Demo Silver oz)</option>
              </select>
            </div>
            <div class="field">
              <label for="wl-demo-amt">Custom Demo Amount (Any Positive Value)</label>
              <input id="wl-demo-amt" class="input mono" type="text" inputmode="decimal" value="10000" required />
              <div class="row" style="gap:6px;margin-top:4px">
                ${['1000', '10000', '100000', '1000000'].map((v) => `<button type="button" class="chip" style="flex:1;justify-content:center" data-wl-preset="${v}">${Number(v).toLocaleString()}</button>`).join('')}
              </div>
            </div>
            <button type="submit" class="btn btn-bull">Add Demo / Virtual Funds Immediately</button>
          </form>

          <div class="stack">
            <div style="background:var(--bg-card);border:1px solid var(--bear);border-radius:var(--radius-md);padding:14px" class="stack">
              <div class="row-between">
                <strong style="color:var(--bear)">Real-Money Deposit</strong>
                <span class="badge badge-bear">403 DISABLED</span>
              </div>
              <p class="text-muted" style="margin:0;font-size:12px">Real fiat (UPI/Card/Bank) and live on-chain deposits are permanently disabled in both the UI and backend API (<code>403 REAL_MONEY_DISABLED</code>).</p>
              <button type="button" class="btn btn-sm" id="wl-real-dep-blocked" style="border-color:var(--bear);color:var(--bear)">Attempt Real-Money Deposit (Blocked)</button>
              <div id="wl-real-err"></div>
            </div>

            <strong style="font-size:13px">Recent Demo Fund Receipts (Virtual)</strong>
            ${st.deposits.length ? st.deposits.map((d) => `
              <div style="background:var(--bg-card);border:1px solid var(--border-subtle);border-radius:var(--radius-sm);padding:10px;font-size:12px" class="stack">
                <div class="row-between">
                  <strong>+${fromMinor(d.netMinor, 6)} ${d.asset} <span class="badge badge-warn" style="font-size:9px">DEMO / VIRTUAL</span></strong>
                  <span class="badge badge-bull">CREDITED</span>
                </div>
                <div class="mono text-muted" style="font-size:10.5px">${d.id} · Idem: ${d.idempotencyKey}</div>
              </div>
            `).join('') : '<div class="empty-state" style="padding:18px">No custom demo deposits yet. Add any positive amount on the left to credit immediately.</div>'}
          </div>
        </div>
      `;

      body.querySelectorAll('[data-wl-preset]').forEach((b) => {
        b.onclick = () => { body.querySelector('#wl-demo-amt').value = b.dataset.wlPreset; };
      });
      body.querySelector('#wl-real-dep-blocked').onclick = () => {
        const msg = '403 REAL_MONEY_DISABLED: Real-money deposits are disabled. Use Add Demo / Virtual Funds instead.';
        TV.store.toast(msg, 'bear');
        const box = body.querySelector('#wl-real-err');
        if (box) box.innerHTML = `<div class="banner banner-bear" style="font-size:11.5px;margin-top:4px">${TV.icon('alert', 14)}<span>${esc(msg)}</span></div>`;
      };
      body.querySelector('#wl-demo-form').onsubmit = (e) => {
        e.preventDefault();
        const asset = body.querySelector('#wl-demo-asset').value;
        const amtStr = body.querySelector('#wl-demo-amt').value.trim();
        const num = Number(amtStr);
        const amtMinor = toMinor(amtStr);
        if (!Number.isFinite(num) || num <= 0 || amtMinor <= 0n) {
          TV.store.toast('Enter a valid positive amount of Demo / Virtual funds.', 'bear');
          return;
        }
        const acct = ensureAsset(st, asset);
        acct.available = (BigInt(acct.available) + amtMinor).toString();
        const depId = 'DEMO-DEP-' + Date.now().toString().slice(-6);
        const idem = newIdem('demo_dep');
        st.deposits.unshift({
          id: depId, railId: 'demo_virtual', asset, network: 'DEMO / VIRTUAL',
          grossMinor: amtMinor.toString(), feeMinor: '0', netMinor: amtMinor.toString(),
          idempotencyKey: idem, confs: 1, reqConfs: 1, status: 'credited', ts: Date.now()
        });
        st.entries.unshift({
          txId: 'TX-' + Date.now().toString().slice(-5), idempotencyKey: idem, ts: Date.now(),
          asset, bucket: 'available', type: 'demo_funds_credit', debit: '0', credit: amtMinor.toString(), ref: depId
        });
        st.audit.unshift({ ts: Date.now(), event: `DEMO / VIRTUAL funds credited (${depId}): +${fromMinor(amtMinor, 6)} ${asset} (NOT REAL MONEY).` });
        saveState(st);
        TV.store.toast(`Added +${fromMinor(amtMinor, 6)} ${asset} (DEMO / VIRTUAL)!`, 'bull');
        render(container);
      };
    } else if (activeTab === 'withdraw') {
      const rail = RAILS.find((r) => r.id === wdRail) || RAILS[5];
      const acct = ensureAsset(st, rail.asset);
      const matchingDests = st.destinations.filter((d) => d.railId === rail.id || d.railId === 'crypto_usdt_trc20');
      body.innerHTML = `
        <div class="panel-body grid-calc" style="align-items:start">
          <form id="wl-wd-form" class="stack">
            <div class="field">
              <label for="wl-wd-rail">Withdrawal Rail</label>
              <select id="wl-wd-rail" class="select">
                ${RAILS.map((r) => `<option value="${r.id}" ${r.id === wdRail ? 'selected' : ''}>${r.label} (Fee: ${r.feeFlat} ${r.asset})</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="wl-wd-dest">Whitelisted Destination</label>
              <select id="wl-wd-dest" class="select">
                ${st.destinations.map((d) => `<option value="${d.id}">${esc(d.label)} — ${esc(d.addr)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="wl-wd-amt">Amount (${rail.asset}) <span class="mono text-bull">Avail: ${fromMinor(acct.available, 6)}</span></label>
              <input id="wl-wd-amt" class="input mono" type="text" inputmode="decimal" value="100" required />
              <div class="text-muted" style="font-size:11px">Flat Fee: <strong>${rail.feeFlat} ${rail.asset}</strong> · Compliance review hold ≥ ${rail.holdThreshold} ${rail.asset}</div>
            </div>
            <div class="field">
              <label for="wl-wd-2fa">Step-Up 2FA Code (Enter any 6 digits in Sandbox)</label>
              <input id="wl-wd-2fa" class="input mono" maxlength="6" pattern="\\d{6}" placeholder="123456" required />
            </div>
            <button type="submit" class="btn btn-bear">Lock &amp; Request Demo Withdrawal (Virtual)</button>
          </form>

          <div class="stack">
            <strong style="font-size:13px">Withdrawal Queue & Automatic Refunds</strong>
            ${st.withdrawals.length ? st.withdrawals.map((w) => `
              <div style="background:var(--bg-card);border:1px solid var(--border-subtle);border-radius:var(--radius-sm);padding:10px;font-size:12px" class="stack">
                <div class="row-between">
                  <strong>${fromMinor(w.grossMinor, 6)} ${w.asset} <small class="text-muted">(Net: ${fromMinor(w.netMinor, 6)})</small></strong>
                  <span class="badge ${w.status === 'completed' ? 'badge-bull' : w.status === 'failed' || w.status === 'cancelled' ? 'badge-neutral' : 'badge-purple'}">${w.status}</span>
                </div>
                <div class="mono text-muted" style="font-size:10.5px">${w.id} · ${w.holdReason ? esc(w.holdReason) : 'Ready for broadcast'}</div>
                ${['requested', 'under_review', 'approved', 'broadcasting'].includes(w.status) ? `
                  <div class="row" style="gap:6px">
                    <button type="button" class="btn btn-sm btn-bull" data-wd-done="${w.id}">Complete</button>
                    <button type="button" class="btn btn-sm btn-bear" data-wd-refund="${w.id}">Fail / Cancel (Auto-Refund)</button>
                  </div>
                ` : ''}
              </div>
            `).join('') : '<div class="empty-state" style="padding:20px">No withdrawal requests yet.</div>'}
          </div>
        </div>
      `;
      body.querySelector('#wl-wd-rail').onchange = (e) => { wdRail = e.target.value; renderTab(container, st); };
      body.querySelector('#wl-wd-form').onsubmit = (e) => {
        e.preventDefault();
        const grossMinor = toMinor(body.querySelector('#wl-wd-amt').value);
        const feeMinor = toMinor(String(rail.feeFlat));
        const netMinor = grossMinor - feeMinor;
        const availMinor = BigInt(acct.available);
        if (netMinor <= 0n) { TV.store.toast(`Amount must exceed fee (${rail.feeFlat} ${rail.asset})`, 'bear'); return; }
        if (grossMinor > availMinor) { TV.store.toast('Insufficient available balance (locked/pending funds excluded)', 'bear'); return; }

        acct.available = (availMinor - grossMinor).toString();
        acct.pending_withdrawal = (BigInt(acct.pending_withdrawal) + grossMinor).toString();
        const wdId = 'WD-' + Date.now().toString().slice(-6);
        const idem = newIdem('wd');
        const hold = grossMinor >= toMinor(String(rail.holdThreshold));
        const status = hold ? 'under_review' : 'requested';
        st.withdrawals.unshift({
          id: wdId, asset: rail.asset, grossMinor: grossMinor.toString(), feeMinor: feeMinor.toString(),
          netMinor: netMinor.toString(), status, idempotencyKey: idem, holdReason: hold ? 'Large-amount compliance hold' : null, ts: Date.now()
        });
        const tx = 'TX-' + Date.now().toString().slice(-5);
        st.entries.unshift(
          { txId: tx, idempotencyKey: idem + ':dr_av', ts: Date.now(), asset: rail.asset, bucket: 'available', type: 'withdrawal_lock', debit: grossMinor.toString(), credit: '0', ref: wdId },
          { txId: tx, idempotencyKey: idem + ':cr_pw', ts: Date.now(), asset: rail.asset, bucket: 'pending_withdrawal', type: 'withdrawal_lock', debit: '0', credit: grossMinor.toString(), ref: wdId }
        );
        st.audit.unshift({ ts: Date.now(), event: `Withdrawal ${wdId} locked (${status}): ${fromMinor(grossMinor, 6)} ${rail.asset} moved available -> pending_withdrawal.` });
        saveState(st);
        TV.store.toast(`Withdrawal locked (${status})`, 'warn');
        render(container);
      };
      body.querySelectorAll('[data-wd-done]').forEach((b) => {
        b.onclick = () => {
          const w = st.withdrawals.find((x) => x.id === b.dataset.wdDone);
          if (!w) return;
          const a = ensureAsset(st, w.asset);
          a.pending_withdrawal = (BigInt(a.pending_withdrawal) - BigInt(w.grossMinor)).toString();
          w.status = 'completed';
          st.entries.unshift({ txId: 'TX-' + Date.now().toString().slice(-5), idempotencyKey: w.idempotencyKey + ':done', ts: Date.now(), asset: w.asset, bucket: 'pending_withdrawal', type: 'withdrawal_complete', debit: w.grossMinor, credit: '0', ref: w.id });
          st.audit.unshift({ ts: Date.now(), event: `Withdrawal completed (${w.id}): settled ${fromMinor(w.netMinor, 6)} ${w.asset}.` });
          saveState(st);
          TV.store.toast(`Withdrawal ${w.id} completed`, 'bull');
          render(container);
        };
      });
      body.querySelectorAll('[data-wd-refund]').forEach((b) => {
        b.onclick = () => {
          const w = st.withdrawals.find((x) => x.id === b.dataset.wdRefund);
          if (!w) return;
          const a = ensureAsset(st, w.asset);
          const g = BigInt(w.grossMinor);
          a.pending_withdrawal = (BigInt(a.pending_withdrawal) - g).toString();
          a.available = (BigInt(a.available) + g).toString();
          w.status = 'failed';
          const tx = 'TX-' + Date.now().toString().slice(-5);
          st.entries.unshift(
            { txId: tx, idempotencyKey: w.idempotencyKey + ':ref_dr', ts: Date.now(), asset: w.asset, bucket: 'pending_withdrawal', type: 'withdrawal_refund', debit: w.grossMinor, credit: '0', ref: w.id },
            { txId: tx, idempotencyKey: w.idempotencyKey + ':ref_cr', ts: Date.now(), asset: w.asset, bucket: 'available', type: 'withdrawal_refund', debit: '0', credit: w.grossMinor, ref: w.id }
          );
          st.audit.unshift({ ts: Date.now(), event: `AUTO-REFUND on failed withdrawal ${w.id}: restored ${fromMinor(g, 6)} ${w.asset} pending_withdrawal -> available.` });
          saveState(st);
          TV.store.toast(`Auto-refunded ${fromMinor(g, 6)} ${w.asset} back to Available!`, 'bull');
          render(container);
        };
      });
    } else if (activeTab === 'ledger') {
      const q = ledgerFilter.toLowerCase();
      const rows = st.entries.filter((e) => !q || (e.type + ' ' + e.asset + ' ' + e.ref + ' ' + e.idempotencyKey).toLowerCase().includes(q));
      body.innerHTML = `
        <div style="padding:10px 14px;border-bottom:1px solid var(--border-subtle)">
          <input id="wl-led-q" class="input" placeholder="Search idempotency key, type, asset, ref ID..." value="${esc(ledgerFilter)}" style="max-width:340px;padding:6px 10px" />
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Time</th><th>Type</th><th>Asset / Bucket</th><th class="text-right">Debit</th><th class="text-right">Credit</th><th>Idempotency Key</th></tr></thead>
            <tbody>
              ${rows.map((e) => `
                <tr>
                  <td class="mono text-muted" style="font-size:11px;white-space:nowrap">${new Date(e.ts).toLocaleString()}</td>
                  <td><span class="badge badge-info">${esc(e.type)}</span></td>
                  <td><strong>${e.asset}</strong> <small class="text-muted">${e.bucket}</small></td>
                  <td class="text-right mono text-bear">${BigInt(e.debit) > 0n ? '-' + fromMinor(e.debit, 6) : '—'}</td>
                  <td class="text-right mono text-bull">${BigInt(e.credit) > 0n ? '+' + fromMinor(e.credit, 6) : '—'}</td>
                  <td class="mono text-muted" style="font-size:10.5px">${esc(e.idempotencyKey)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
      const qi = body.querySelector('#wl-led-q');
      qi.oninput = () => {
        const pos = qi.selectionStart;
        ledgerFilter = qi.value;
        renderTab(container, st);
        const nextQi = body.querySelector('#wl-led-q');
        if (nextQi) { nextQi.focus(); nextQi.setSelectionRange(pos, pos); }
      };
    } else {
      body.innerHTML = `
        <div class="panel-body stack">
          <div class="grid-3">
            <div class="stat-card"><div class="stat-label">Anti-Phishing Code</div><div class="stat-value" style="font-size:17px">${esc(st.antiPhishing)}</div><div class="stat-meta">Shown on verified NexoPulse emails</div></div>
            <div class="stat-card"><div class="stat-label">Step-Up 2FA (TOTP)</div><div class="stat-value text-bull" style="font-size:17px">${st.totpEnabled ? 'ENABLED' : 'OFF'}</div><div class="stat-meta">Required for withdrawals</div></div>
            <div class="stat-card"><div class="stat-label">Verification Tier</div><div class="stat-value" style="font-size:17px">KYC Tier ${st.kycTier}</div><div class="stat-meta">Higher limits unlocked</div></div>
          </div>
          <strong style="font-size:13px">Immutable Audit Log</strong>
          <div class="stack" style="gap:6px;max-height:260px;overflow-y:auto">
            ${st.audit.map((a) => `
              <div class="row-between" style="background:var(--bg-card);padding:7px 10px;border-radius:var(--radius-sm);font-size:12px;border:1px solid var(--border-subtle)">
                <span>${esc(a.event)}</span>
                <span class="mono text-muted" style="font-size:10.5px;white-space:nowrap">${new Date(a.ts).toLocaleString()}</span>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }
  }

  function exportLedgerCsv(st) {
    const rows = [['Timestamp', 'TxID', 'Type', 'Asset', 'Bucket', 'Debit', 'Credit', 'IdempotencyKey', 'Ref']];
    st.entries.forEach((e) => {
      rows.push([new Date(e.ts).toISOString(), e.txId, e.type, e.asset, e.bucket, fromMinor(e.debit, 8), fromMinor(e.credit, 8), e.idempotencyKey, e.ref]);
    });
    const csv = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    a.download = 'nexopulse-demo-ledger.csv';
    a.click();
    TV.store.toast('Exported DEMO / VIRTUAL ledger CSV', 'bull');
  }

  TV.views = TV.views || {};
  TV.views.wallet = { render };
})(window.TV = window.TV || {});
