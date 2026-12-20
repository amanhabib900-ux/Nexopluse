/* NexoPulse – Pro Version Upgrade Flow: Annual ($19) / Monthly, Pre-filled QR, UTR Verification & Realtime Unlock */
(function (TV) {
  const BILLING_KEY = 'tv_billing_';
  const UTR_LIST_KEY = 'np_submitted_utrs_v1';
  const UTR_REGEX = /^[A-Z0-9]{12,22}$/;

  let selectedPlanType = 'annual'; // 'annual' | 'monthly'
  let paymentTab = 'upi_qr';       // 'upi_qr' | 'gateway'
  let utrState = 'idle';           // 'idle' | 'validating' | 'pending' | 'verified' | 'error'
  let utrMessage = '';
  let lastUtrRecord = null;
  let qrLibPromise = null;
  let realtimeAttached = false;

  const COMPARISON_ROWS = [
    { feature: 'AI Analyze (Entry, SL & TP1–TP3 with strict 1:3 R:R)', free: 'Basic summary', pro: 'Full Entry / SL / TP1–TP3 + Chart Overlay' },
    { feature: 'Watchlists (Crypto, Gold XAU/USD, Silver)', free: 'Up to 5 symbols', pro: 'Unlimited watchlists & starred assets' },
    { feature: 'Order Book Depth & Liquidity Heatmap', free: 'Delayed snapshot', pro: 'Full live L2 Depth, Heatmap, Footprint & CVD' },
    { feature: 'Real-Time Price Alerts', free: 'Up to 3 active alerts', pro: 'Unlimited instant real-time alerts' },
    { feature: 'Charts, Technical Indicators & Drawing Rail', free: 'Included', pro: 'Included (Full Suite)' },
    { feature: 'Paper Trading Terminal, Journal & Beginners Hub', free: 'Included', pro: 'Included' }
  ];

  function cfg() {
    return TV.config ? TV.config.pricing : {
      ANNUAL_PRICE_USD: 19,
      MONTHLY_PRICE_USD: 5,
      MONTHLY_PRICE_FINALIZED: false,
      DEFAULT_USD_TO_INR: 85,
      MERCHANT_UPI_VPA: '7892570421-p53d@ybl',
      MERCHANT_NAME: 'NexoPulse'
    };
  }

  function amountFor(planType) {
    if (TV.config && TV.config.getPlanAmount) return TV.config.getPlanAmount(planType);
    const c = cfg();
    const usd = planType === 'monthly' ? c.MONTHLY_PRICE_USD : c.ANNUAL_PRICE_USD;
    return { planType, usd, inr: Number((usd * c.DEFAULT_USD_TO_INR).toFixed(2)), fxRate: c.DEFAULT_USD_TO_INR, fxSource: 'configured' };
  }

  function upiUriFor(planType) {
    if (TV.config && TV.config.buildUpiUri) return TV.config.buildUpiUri(planType);
    const c = cfg();
    const { inr } = amountFor(planType);
    return `upi://pay?pa=${encodeURIComponent(c.MERCHANT_UPI_VPA)}&pn=${encodeURIComponent(c.MERCHANT_NAME)}&am=${inr.toFixed(2)}&cu=INR`;
  }

  function getPlans() {
    const c = cfg();
    return [
      { id: 'free', name: 'Free Starter', priceMo: 0, priceYr: 0, badge: 'Included', tagline: 'Core charts, news, education & paper sandbox' },
      { id: 'pro', name: 'NexoPulse Pro', priceMo: c.MONTHLY_PRICE_USD, priceYr: c.ANNUAL_PRICE_USD, badge: 'Best Value', tagline: 'AI Entry/SL/TP1–TP3, full depth, unlimited watchlists & alerts' }
    ];
  }

  function storageKey() {
    const uid = TV.store.state.user ? TV.store.state.user.id : 'guest';
    return BILLING_KEY + uid;
  }

  function getBilling() {
    try {
      const raw = localStorage.getItem(storageKey());
      if (raw) return JSON.parse(raw);
    } catch (_) {}
    return { subscription_tier: 'free', planId: 'free', plan_type: null, cycle: 'annual', pro_expires_at: null, method: null, activeSince: null, invoices: [] };
  }

  function saveBilling(b) {
    try { localStorage.setItem(storageKey(), JSON.stringify(b)); } catch (_) {}
  }

  function hasProAccess() {
    const b = getBilling();
    if (b.subscription_tier === 'pro' || b.planId === 'pro' || b.planId === 'elite') {
      if (b.pro_expires_at && new Date(b.pro_expires_at).getTime() < Date.now()) return false;
      return true;
    }
    return false;
  }

  function currentPlan() {
    const plans = getPlans();
    return hasProAccess() ? plans[1] : plans[0];
  }

  function loadSubmittedUtrs() {
    try { return JSON.parse(localStorage.getItem(UTR_LIST_KEY) || '[]'); } catch (_) { return []; }
  }
  function saveSubmittedUtr(utr) {
    const list = loadSubmittedUtrs();
    if (!list.includes(utr)) {
      list.unshift(utr);
      try { localStorage.setItem(UTR_LIST_KEY, JSON.stringify(list.slice(0, 200))); } catch (_) {}
    }
  }

  function ensureQrLibrary() {
    if (window.qrcode) return Promise.resolve(true);
    if (qrLibPromise) return qrLibPromise;
    qrLibPromise = new Promise((resolve) => {
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.min.js';
      s.async = true;
      s.onload = () => resolve(Boolean(window.qrcode));
      s.onerror = () => resolve(false);
      document.head.appendChild(s);
    });
    return qrLibPromise;
  }

  async function renderQrInto(targetEl, uri) {
    if (!targetEl) return;
    const ok = await ensureQrLibrary();
    if (ok && window.qrcode) {
      try {
        const qr = window.qrcode(0, 'M');
        qr.addData(uri);
        qr.make();
        const svg = qr.createSvgTag({ cellSize: 5, margin: 2, scalable: true });
        targetEl.innerHTML = svg;
        const svgEl = targetEl.querySelector('svg');
        if (svgEl) {
          svgEl.style.width = '204px';
          svgEl.style.height = '204px';
          svgEl.style.display = 'block';
          svgEl.setAttribute('aria-label', 'Scannable UPI QR Code with pre-filled amount');
        }
        return;
      } catch (_) {}
    }
    // Offline fallback: static bundled QR image
    targetEl.innerHTML = `<img src="assets/upi-qr.jpg" alt="UPI QR Code (${cfg().MERCHANT_UPI_VPA})" style="width:204px;height:204px;object-fit:contain;display:block;border-radius:6px" />`;
  }

  function applyRemoteTier({ subscription_tier, plan_type, pro_expires_at, source }) {
    const b = getBilling();
    const wasPro = hasProAccess();
    b.subscription_tier = subscription_tier === 'pro' ? 'pro' : 'free';
    b.planId = b.subscription_tier;
    b.plan_type = plan_type || b.plan_type;
    b.cycle = plan_type || b.cycle;
    b.pro_expires_at = pro_expires_at || b.pro_expires_at;
    if (b.subscription_tier === 'pro') {
      b.method = source || b.method || 'Server Verified';
      b.activeSince = b.activeSince || new Date().toISOString();
      utrState = 'verified';
      utrMessage = 'Payment verified! NexoPulse Pro is now unlocked across all features.';
    }
    saveBilling(b);
    if (TV.app && TV.app.updatePlanBadge) TV.app.updatePlanBadge();
    if (!wasPro && b.subscription_tier === 'pro') {
      TV.store.toast('NexoPulse Pro unlocked in real time!', 'bull');
      if (TV.app && TV.app.rerender) TV.app.rerender();
    }
  }

  async function initRealtimeSubscription() {
    if (!TV.supabase || !TV.supabase.isConfigured()) return;
    try {
      const status = await TV.supabase.fetchSubscriptionStatus();
      if (status && status.profile) {
        applyRemoteTier({
          subscription_tier: status.profile.subscription_tier,
          plan_type: status.profile.plan_type,
          pro_expires_at: status.profile.pro_expires_at,
          source: 'Supabase Sync'
        });
      }
      if (!realtimeAttached) {
        realtimeAttached = true;
        await TV.supabase.subscribeProUpdates((kind, row) => {
          if (!row) return;
          if (kind === 'profile' || kind === 'subscription') {
            applyRemoteTier({
              subscription_tier: row.subscription_tier,
              plan_type: row.plan_type,
              pro_expires_at: row.pro_expires_at,
              source: kind === 'subscription' ? (row.provider || 'Supabase Realtime') : 'Supabase Realtime'
            });
          } else if (kind === 'verification') {
            lastUtrRecord = row;
            if (row.status === 'verified') {
              utrState = 'verified';
              utrMessage = `UTR ${row.utr_number} verified! Pro unlocked immediately.`;
              if (TV.app && TV.app.rerender) TV.app.rerender();
            } else if (row.status === 'rejected') {
              utrState = 'error';
              utrMessage = `UTR ${row.utr_number} was rejected. Please double-check your payment reference or contact support.`;
              if (TV.app && TV.app.rerender) TV.app.rerender();
            }
          }
        });
      }
    } catch (_) {}
  }

  function unlockLocalSandboxPro(planType, methodLabel, utrRef) {
    const exp = new Date();
    if (planType === 'annual') exp.setFullYear(exp.getFullYear() + 1);
    else exp.setMonth(exp.getMonth() + 1);
    const { usd } = amountFor(planType);
    const b = getBilling();
    b.subscription_tier = 'pro';
    b.planId = 'pro';
    b.plan_type = planType;
    b.cycle = planType;
    b.pro_expires_at = exp.toISOString();
    b.method = methodLabel;
    b.activeSince = new Date().toISOString();
    b.invoices.unshift({
      id: 'INV-' + Date.now().toString().slice(-6),
      date: new Date().toISOString(),
      plan: `NexoPulse Pro (${planType})`,
      cycle: planType,
      method: utrRef ? `${methodLabel} · UTR ${utrRef}` : methodLabel,
      amount: usd,
      status: methodLabel.includes('SANDBOX') ? 'VERIFIED (DEMO)' : 'VERIFIED'
    });
    saveBilling(b);
    utrState = 'verified';
    utrMessage = `Pro unlocked (${planType}) until ${exp.toLocaleDateString()}.`;
    if (TV.app && TV.app.updatePlanBadge) TV.app.updatePlanBadge();
  }

  function downgradeLocal() {
    const b = getBilling();
    b.subscription_tier = 'free';
    b.planId = 'free';
    b.plan_type = null;
    b.pro_expires_at = null;
    b.method = null;
    b.invoices.unshift({
      id: 'CNL-' + Date.now().toString().slice(-5),
      date: new Date().toISOString(),
      plan: 'Downgraded to Free Starter',
      cycle: '—',
      method: '—',
      amount: 0,
      status: 'CANCELLED'
    });
    saveBilling(b);
    utrState = 'idle';
    utrMessage = '';
    if (TV.app && TV.app.updatePlanBadge) TV.app.updatePlanBadge();
  }

  async function submitUtrVerification(rawUtr, planType) {
    const utr = String(rawUtr || '').trim().replace(/\s+/g, '').toUpperCase();
    if (!UTR_REGEX.test(utr)) {
      utrState = 'error';
      utrMessage = 'Invalid UTR format. Enter 12–22 letters/numbers (standard UPI UTR is 12 digits, e.g., 432198765432).';
      return { ok: false, state: 'error', message: utrMessage };
    }

    const amt = amountFor(planType);
    utrState = 'validating';
    utrMessage = 'Submitting UTR to server-side verification...';

    // Real Supabase Edge Function path (verify-utr-payment)
    if (TV.supabase && TV.supabase.isConfigured()) {
      const res = await TV.supabase.invokeVerifyUtr({
        planType,
        utrNumber: utr,
        currency: 'INR'
      });
      if (res.ok) {
        saveSubmittedUtr(utr);
        lastUtrRecord = res.data?.verification || { utr_number: utr, plan_type: planType, status: 'pending', amount: amt.inr, currency: 'INR' };
        utrState = res.data?.state === 'verified' ? 'verified' : 'pending';
        utrMessage = res.data?.message || 'UTR submitted and pending verification. Pro unlocks automatically via Realtime once confirmed.';
        if (utrState === 'verified') initRealtimeSubscription();
        return { ok: true, state: utrState, message: utrMessage };
      }
      if (res.reason !== 'not_configured') {
        utrState = 'error';
        utrMessage = res.message || 'Verification failed. Please check your UTR and login state.';
        return { ok: false, state: 'error', message: utrMessage };
      }
    }

    // Safe local sandbox fallback when Supabase URL/key is not configured yet
    if (loadSubmittedUtrs().includes(utr)) {
      utrState = 'error';
      utrMessage = 'Duplicate UTR: this transaction reference has already been submitted.';
      return { ok: false, state: 'error', message: utrMessage };
    }

    saveSubmittedUtr(utr);
    const b = getBilling();
    lastUtrRecord = { utr_number: utr, plan_type: planType, amount: amt.inr, currency: 'INR', status: 'pending', sandbox: true };
    b.invoices.unshift({
      id: 'UTR-' + Date.now().toString().slice(-6),
      date: new Date().toISOString(),
      plan: `NexoPulse Pro (${planType})`,
      cycle: planType,
      method: `UPI QR · UTR ${utr}`,
      amount: amt.usd,
      status: 'PENDING VERIFICATION'
    });
    saveBilling(b);
    utrState = 'pending';
    utrMessage = `UTR ${utr} recorded as Pending Verification (Sandbox mode — connect Supabase & deploy verify-utr-payment for live server verification).`;
    return { ok: true, state: 'pending', message: utrMessage, sandbox: true };
  }

  function renderStatusBanner(esc) {
    if (utrState === 'validating') {
      return `<div class="banner banner-info" role="status">${TV.icon('refresh', 15)} <span><strong>Validating…</strong> ${esc(utrMessage)}</span></div>`;
    }
    if (utrState === 'pending') {
      return `
        <div class="banner banner-warn" role="status" style="flex-direction:column;align-items:stretch;gap:8px">
          <div class="row" style="gap:8px">
            ${TV.icon('clock', 15)}
            <span><strong>Pending Verification:</strong> ${esc(utrMessage)}</span>
          </div>
          ${lastUtrRecord && lastUtrRecord.sandbox ? `
            <div class="row" style="gap:8px;justify-content:flex-end">
              <button type="button" class="btn btn-sm btn-bull" id="utr-demo-approve">Simulate Admin Approval [DEMO ONLY]</button>
            </div>
          ` : ''}
        </div>
      `;
    }
    if (utrState === 'verified') {
      return `<div class="banner banner-bull" role="status">${TV.icon('check', 16)} <span><strong>Verified — Pro Unlocked!</strong> ${esc(utrMessage)}</span></div>`;
    }
    if (utrState === 'error') {
      return `<div class="banner banner-bear" role="alert">${TV.icon('alert', 15)} <span><strong>Verification Error:</strong> ${esc(utrMessage)}</span></div>`;
    }
    return '';
  }

  function buildUpgradeHtml(esc, isModal) {
    const c = cfg();
    const amt = amountFor(selectedPlanType);
    const annualAmt = amountFor('annual');
    const monthlyAmt = amountFor('monthly');
    const upiUri = upiUriFor(selectedPlanType);
    const isPro = hasProAccess();
    const b = getBilling();

    return `
      <div class="stack" style="gap:16px">
        ${isPro ? `
          <div class="banner banner-bull">
            ${TV.icon('check', 16)}
            <div style="flex:1">
              <strong>NexoPulse Pro is Active</strong> (${esc(b.plan_type || b.cycle || 'pro')})${b.pro_expires_at ? ` · Renews/expires ${new Date(b.pro_expires_at).toLocaleDateString()}` : ''}.
              All Pro features (AI Entry/SL/TP1–TP3, unlimited watchlists, full depth & alerts) are unlocked.
            </div>
            <span class="badge badge-purple">★ PRO</span>
          </div>
        ` : ''}

        <!-- Plan Selector: Annual ($19) vs Monthly (configurable in config/env) -->
        <div class="grid-2" style="gap:12px">
          <button type="button" class="plan-card ${selectedPlanType === 'annual' ? 'featured' : ''}" data-plan-select="annual" style="text-align:left;cursor:pointer;position:relative;color:inherit;font:inherit">
            <div class="row-between" style="width:100%">
              <strong style="font-size:16px">Annual Plan</strong>
              <span class="badge badge-purple">BEST VALUE · 12 MONTHS</span>
            </div>
            <div style="margin:8px 0 4px">
              <span class="mono" style="font-size:28px;font-weight:800">$${annualAmt.usd}</span>
              <span class="text-muted" style="font-size:12.5px">/year</span>
              <span class="text-muted mono" style="font-size:12px;margin-left:6px">(≈ ₹${annualAmt.inr.toFixed(0)})</span>
            </div>
            <div class="text-muted" style="font-size:12px">Just $${(annualAmt.usd / 12).toFixed(2)}/mo billed annually · Full Pro access for 365 days</div>
          </button>

          <button type="button" class="plan-card ${selectedPlanType === 'monthly' ? 'featured' : ''}" data-plan-select="monthly" style="text-align:left;cursor:pointer;color:inherit;font:inherit">
            <div class="row-between" style="width:100%">
              <strong style="font-size:16px">Monthly Plan</strong>
              <span class="badge badge-neutral">${c.MONTHLY_PRICE_FINALIZED ? 'FLEXIBLE' : 'CONFIGURABLE'}</span>
            </div>
            <div style="margin:8px 0 4px">
              <span class="mono" style="font-size:28px;font-weight:800">$${monthlyAmt.usd}</span>
              <span class="text-muted" style="font-size:12.5px">/month</span>
              <span class="text-muted mono" style="font-size:12px;margin-left:6px">(≈ ₹${monthlyAmt.inr.toFixed(0)})</span>
            </div>
            <div class="text-muted" style="font-size:12px">${c.MONTHLY_PRICE_FINALIZED ? 'Billed monthly · Cancel anytime' : 'Set in <code>js/config.js</code> / env <code>MONTHLY_PRICE_USD</code>'}</div>
          </button>
        </div>

        <!-- Free vs. Pro Comparison Table -->
        <section class="panel" style="margin:0">
          <div class="panel-header" style="padding:10px 14px">
            <h3 class="panel-title" style="font-size:14px">Free vs. Pro Feature Comparison</h3>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr><th>Feature</th><th>Free</th><th style="color:var(--accent-cyan)">★ Pro</th></tr>
              </thead>
              <tbody>
                ${COMPARISON_ROWS.map((r) => `
                  <tr>
                    <td><strong>${esc(r.feature)}</strong></td>
                    <td class="text-muted">${esc(r.free)}</td>
                    <td class="text-bull"><strong>${esc(r.pro)}</strong></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </section>

        <!-- Payment Method Switch: Pre-filled QR + UTR vs. Stripe/Razorpay -->
        <div class="seg-group" style="width:100%">
          <button type="button" class="seg-btn ${paymentTab === 'upi_qr' ? 'active' : ''}" data-pay-tab="upi_qr" style="flex:1">UPI QR Code + UTR Verification</button>
          <button type="button" class="seg-btn ${paymentTab === 'gateway' ? 'active' : ''}" data-pay-tab="gateway" style="flex:1">Card / Stripe / Razorpay</button>
        </div>

        ${paymentTab === 'upi_qr' ? `
          <div class="panel" style="margin:0;border-color:var(--border-default)">
            <div class="panel-body stack" style="gap:14px">
              <div class="row-between" style="flex-wrap:wrap;gap:8px">
                <div>
                  <strong style="font-size:15px">Pay Exact Amount: <span class="mono text-bull">₹${amt.inr.toFixed(2)}</span> <span class="text-muted" style="font-size:12.5px">($${amt.usd} USD · ${selectedPlanType})</span></strong>
                  <div class="text-muted" style="font-size:11.5px">FX Rate: 1 USD = ₹${amt.fxRate.toFixed(2)} (${esc(amt.fxSource)}) · Click or scan QR code to open pre-filled UPI intent</div>
                </div>
                <span class="badge badge-info">PRE-FILLED URI</span>
              </div>

              <div class="grid-calc" style="align-items:center;gap:16px">
                <div style="text-align:center">
                  <a href="${esc(upiUri)}" id="up-qr-link" title="Click to open UPI app with pre-filled ₹${amt.inr.toFixed(2)}" style="display:inline-block;padding:12px;background:#ffffff;border-radius:14px;box-shadow:0 8px 24px rgba(0,0,0,0.35);text-decoration:none">
                    <div id="up-qr-container" style="width:204px;height:204px;display:flex;align-items:center;justify-content:center;color:#0f172a;font-size:12px">Generating QR…</div>
                  </a>
                  <div class="text-muted" style="font-size:11px;margin-top:6px">Click QR on mobile or scan with PhonePe / GPay / Paytm / BHIM</div>
                </div>

                <div class="stack" style="gap:10px">
                  <div style="background:var(--bg-input);border:1px solid var(--border-subtle);border-radius:var(--radius-sm);padding:10px 12px">
                    <div class="text-muted" style="font-size:11px;text-transform:uppercase">Merchant UPI ID</div>
                    <div class="row-between" style="margin-top:3px;gap:8px">
                      <strong class="mono" style="font-size:14px;color:var(--accent-cyan);user-select:all">${esc(c.MERCHANT_UPI_VPA)}</strong>
                      <button type="button" class="btn btn-sm" id="up-copy-vpa">${TV.icon('copy', 12)} Copy ID</button>
                    </div>
                  </div>
                  <div style="background:var(--bg-input);border:1px solid var(--border-subtle);border-radius:var(--radius-sm);padding:10px 12px">
                    <div class="text-muted" style="font-size:11px;text-transform:uppercase">Payable Amount (${selectedPlanType.toUpperCase()})</div>
                    <div class="row-between" style="margin-top:3px;gap:8px">
                      <strong class="mono" style="font-size:15px;color:var(--bull-bright)">₹${amt.inr.toFixed(2)} <span class="text-muted" style="font-size:11.5px">($${amt.usd})</span></strong>
                      <button type="button" class="btn btn-sm" id="up-copy-amt">${TV.icon('copy', 12)} Copy ₹</button>
                    </div>
                  </div>
                  <a class="btn btn-bull" href="${esc(upiUri)}" style="justify-content:center">Open UPI App (₹${amt.inr.toFixed(2)} Pre-Filled)</a>
                </div>
              </div>

              <!-- UTR Submission & Verification Form -->
              <form id="up-utr-form" class="stack" style="gap:10px;border-top:1px solid var(--border-subtle);padding-top:14px">
                <div class="field">
                  <label for="up-utr-input"><strong>Enter UTR / Transaction Reference Number</strong></label>
                  <div class="row" style="gap:8px;flex-wrap:wrap">
                    <input id="up-utr-input" class="input mono" style="flex:1;min-width:220px;text-transform:uppercase" maxlength="22" placeholder="12-digit UPI UTR (e.g., 432198765432)" value="${esc(lastUtrRecord?.utr_number || '')}" required />
                    <button type="submit" class="btn btn-primary" id="up-utr-submit" ${utrState === 'validating' ? 'disabled' : ''}>
                      ${utrState === 'validating' ? 'Validating…' : 'Verify Payment'}
                    </button>
                  </div>
                  <span class="text-muted" style="font-size:11px">Submits securely to the server-side <code>verify-utr-payment</code> Edge Function. Duplicate UTRs are blocked by database UNIQUE constraint; Pro unlocks automatically via Supabase Realtime once verified.</span>
                </div>
                <div id="up-utr-status">${renderStatusBanner(esc)}</div>
              </form>
            </div>
          </div>
        ` : `
          <div class="panel" style="margin:0">
            <div class="panel-body stack" style="gap:12px">
              <div class="banner banner-info" style="font-size:12px">
                ${TV.icon('shield', 15)}
                <span><strong>Unified Gateway Architecture:</strong> Both Stripe and Razorpay signed webhooks converge via <code>supabase/functions/subscription-webhook</code> on the exact same <code>profiles.subscription_tier</code> column as UPI/UTR verification. No raw card details ever touch your browser.</span>
              </div>
              <div class="grid-2" style="gap:12px">
                <button type="button" class="btn btn-primary" id="up-pay-stripe" style="padding:12px">Pay $${amt.usd} with Stripe Checkout</button>
                <button type="button" class="btn btn-bull" id="up-pay-razorpay" style="padding:12px">Pay ₹${amt.inr.toFixed(0)} with Razorpay</button>
              </div>
              <div class="text-muted" style="font-size:11.5px">When live hosted checkout URLs are empty in <code>js/config.js</code>, clicking above runs a safe <strong>$0 Sandbox Demo Upgrade</strong> so you can test Pro features immediately.</div>
            </div>
          </div>
        `}
      </div>
    `;
  }

  function wireUpgradeInteractions(root, redraw) {
    const amt = amountFor(selectedPlanType);
    const upiUri = upiUriFor(selectedPlanType);
    const c = cfg();

    renderQrInto(root.querySelector('#up-qr-container'), upiUri);

    root.querySelectorAll('[data-plan-select]').forEach((btn) => {
      btn.onclick = () => {
        selectedPlanType = btn.dataset.planSelect;
        if (utrState === 'error') { utrState = 'idle'; utrMessage = ''; }
        redraw();
      };
    });

    root.querySelectorAll('[data-pay-tab]').forEach((btn) => {
      btn.onclick = () => { paymentTab = btn.dataset.payTab; redraw(); };
    });

    const copyVpa = root.querySelector('#up-copy-vpa');
    if (copyVpa) {
      copyVpa.onclick = async () => {
        try { await navigator.clipboard.writeText(c.MERCHANT_UPI_VPA); } catch (_) {}
        TV.store.toast(`Copied UPI ID: ${c.MERCHANT_UPI_VPA}`, 'bull');
      };
    }

    const copyAmt = root.querySelector('#up-copy-amt');
    if (copyAmt) {
      copyAmt.onclick = async () => {
        try { await navigator.clipboard.writeText(amt.inr.toFixed(2)); } catch (_) {}
        TV.store.toast(`Copied payable amount: ₹${amt.inr.toFixed(2)}`, 'bull');
      };
    }

    const utrForm = root.querySelector('#up-utr-form');
    if (utrForm) {
      utrForm.onsubmit = async (e) => {
        e.preventDefault();
        const input = root.querySelector('#up-utr-input');
        const val = input ? input.value : '';
        utrState = 'validating';
        utrMessage = 'Checking format & contacting verify-utr-payment…';
        redraw();
        await submitUtrVerification(val, selectedPlanType);
        redraw();
      };
    }

    const demoApprove = root.querySelector('#utr-demo-approve');
    if (demoApprove) {
      demoApprove.onclick = () => {
        unlockLocalSandboxPro(selectedPlanType, 'UPI QR (SANDBOX APPROVED)', lastUtrRecord?.utr_number || '');
        TV.store.toast('Sandbox Demo: UTR verified & Pro unlocked!', 'bull');
        redraw();
        if (TV.app && TV.app.rerender) TV.app.rerender();
      };
    }

    const stripeBtn = root.querySelector('#up-pay-stripe');
    if (stripeBtn) {
      stripeBtn.onclick = () => {
        if (c.STRIPE_CHECKOUT_URL) { window.open(c.STRIPE_CHECKOUT_URL, '_blank', 'noopener'); return; }
        unlockLocalSandboxPro(selectedPlanType, 'Stripe Checkout (SANDBOX)', '');
        TV.store.toast(`Stripe Sandbox: Unlocked Pro (${selectedPlanType}) — $0 charged`, 'bull');
        redraw();
        if (TV.app && TV.app.rerender) TV.app.rerender();
      };
    }

    const rzpBtn = root.querySelector('#up-pay-razorpay');
    if (rzpBtn) {
      rzpBtn.onclick = () => {
        if (c.RAZORPAY_CHECKOUT_URL) { window.open(c.RAZORPAY_CHECKOUT_URL, '_blank', 'noopener'); return; }
        unlockLocalSandboxPro(selectedPlanType, 'Razorpay Checkout (SANDBOX)', '');
        TV.store.toast(`Razorpay Sandbox: Unlocked Pro (${selectedPlanType}) — $0 charged`, 'bull');
        redraw();
        if (TV.app && TV.app.rerender) TV.app.rerender();
      };
    }
  }

  // Modal launcher callable from anywhere (e.g., Order Flow Pro, AI Analyze, Watchlist limit)
  function openCheckout(planId, cycle, onComplete) {
    if (cycle === 'monthly' || cycle === 'annual') selectedPlanType = cycle;
    const existing = document.getElementById('tv-checkout-modal');
    if (existing) existing.remove();

    const esc = TV.store.escapeHtml;
    const wrap = document.createElement('div');
    wrap.id = 'tv-checkout-modal';
    wrap.className = 'modal-backdrop';
    wrap.onclick = (e) => { if (e.target === wrap) wrap.remove(); };

    const draw = () => {
      wrap.innerHTML = `
        <div class="modal" role="dialog" aria-modal="true" aria-labelledby="up-modal-title" style="max-width:740px">
          <div class="modal-header">
            <h3 id="up-modal-title">${TV.icon('sparkle', 16)} Upgrade to NexoPulse Pro</h3>
            <button type="button" class="btn-icon" id="up-modal-close" aria-label="Close">${TV.icon('x', 16)}</button>
          </div>
          <div class="modal-body">${buildUpgradeHtml(esc, true)}</div>
          <div class="modal-footer">
            <button type="button" class="btn" id="up-modal-done">Close</button>
          </div>
        </div>
      `;
      wrap.querySelector('#up-modal-close').onclick = () => { wrap.remove(); if (onComplete) onComplete(); };
      wrap.querySelector('#up-modal-done').onclick = () => { wrap.remove(); if (onComplete) onComplete(); };
      wireUpgradeInteractions(wrap, draw);
    };

    draw();
    document.body.appendChild(wrap);
    if (TV.config && TV.config.refreshUsdToInr) {
      TV.config.refreshUsdToInr().then(() => {
        if (document.body.contains(wrap)) draw();
      });
    }
  }

  function render(container) {
    const b = getBilling();
    const esc = TV.store.escapeHtml;

    const draw = () => {
      container.innerHTML = `
        <div class="stack">
          <section class="panel">
            <div class="panel-header">
              <div>
                <h2 class="panel-title">Upgrade to NexoPulse Pro</h2>
                <div class="panel-subtitle">Choose Annual ($${cfg().ANNUAL_PRICE_USD}/yr) or Monthly · Pre-filled UPI QR + Server UTR Verification + Stripe/Razorpay</div>
              </div>
              <div class="row" style="gap:8px">
                <span class="badge ${hasProAccess() ? 'badge-bull' : 'badge-neutral'}">${hasProAccess() ? '★ PRO UNLOCKED' : 'FREE TIER'}</span>
                ${hasProAccess() ? `<button type="button" class="btn btn-sm text-bear" id="btn-cancel-plan">Downgrade to Free</button>` : ''}
              </div>
            </div>
            <div class="panel-body">
              ${buildUpgradeHtml(esc, false)}
            </div>
          </section>

          <section class="panel">
            <div class="panel-header"><h3 class="panel-title">Payment & Verification History</h3></div>
            <div class="table-wrap">
              ${b.invoices && b.invoices.length ? `
                <table class="data-table">
                  <thead><tr><th>Date</th><th>Ref ID</th><th>Plan</th><th>Method / UTR</th><th class="text-right">Amount</th><th>Status</th></tr></thead>
                  <tbody>
                    ${b.invoices.map((inv) => `
                      <tr>
                        <td class="mono text-muted" style="font-size:11.5px">${new Date(inv.date).toLocaleString()}</td>
                        <td class="mono" style="font-size:11.5px">${esc(inv.id)}</td>
                        <td><strong>${esc(inv.plan)}</strong></td>
                        <td class="mono" style="font-size:11.5px">${esc(inv.method)}</td>
                        <td class="text-right mono">$${Number(inv.amount || 0).toFixed(2)}</td>
                        <td><span class="badge ${String(inv.status).includes('VERIFIED') ? 'badge-bull' : String(inv.status).includes('PENDING') ? 'badge-warn' : 'badge-neutral'}">${esc(inv.status)}</span></td>
                      </tr>
                    `).join('')}
                  </tbody>
                </table>
              ` : '<div class="empty-state">No payments or UTR verifications yet.</div>'}
            </div>
          </section>
        </div>
      `;
      wireUpgradeInteractions(container, draw);
      const cancelBtn = container.querySelector('#btn-cancel-plan');
      if (cancelBtn) {
        cancelBtn.onclick = () => {
          downgradeLocal();
          TV.store.toast('Switched back to Free Starter', 'info');
          render(container);
        };
      }
    };

    draw();
    initRealtimeSubscription();
    if (TV.config && TV.config.refreshUsdToInr) {
      TV.config.refreshUsdToInr().then(() => {
        if (TV.store.state.route === 'billing') draw();
      });
    }
  }

  TV.billing = {
    get PLANS() { return getPlans(); },
    getBilling,
    hasProAccess,
    currentPlan,
    openCheckout,
    initRealtimeSubscription,
    submitUtrVerification,
    render
  };
  TV.views = TV.views || {};
  TV.views.billing = { render };
})(window.TV = window.TV || {});
