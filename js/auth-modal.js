/* NexoPulse – Sign Up, Login & Account Preferences Modal */
(function (TV) {
  let currentMode = 'login';

  function open(mode) {
    currentMode = mode || (TV.store.state.user ? 'profile' : 'login');
    renderModal();
  }

  function close() {
    const existing = document.getElementById('tv-auth-modal');
    if (existing) existing.remove();
  }

  function passwordStrength(pw) {
    let score = 0;
    if (pw.length >= 8) score++;
    if (/[A-Z]/.test(pw)) score++;
    if (/[0-9]/.test(pw)) score++;
    if (/[^A-Za-z0-9]/.test(pw)) score++;
    const labels = ['Too weak', 'Weak', 'Fair', 'Good', 'Strong'];
    const colors = ['var(--bear)', 'var(--bear)', 'var(--warn)', 'var(--accent)', 'var(--bull)'];
    return { score, label: labels[score], color: colors[score] };
  }

  function renderModal() {
    close();
    const esc = TV.store.escapeHtml;
    const u = TV.store.state.user;
    const wrap = document.createElement('div');
    wrap.id = 'tv-auth-modal';
    wrap.className = 'modal-backdrop';
    wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });

    let bodyHtml = '';
    let title = '';

    if (currentMode === 'welcome' && u) {
      title = 'You’re All Set!';
      bodyHtml = `
        <div style="text-align:center;padding:12px 6px">
          <div style="width:58px;height:58px;border-radius:50%;background:var(--bull-soft);color:var(--bull-bright);display:flex;align-items:center;justify-content:center;margin:0 auto 14px">
            ${TV.icon('check', 30)}
          </div>
          <h3 style="margin:0 0 6px;font-size:20px">Welcome, ${esc(u.name)}!</h3>
          <p class="text-secondary" style="margin:0 auto 20px;max-width:390px;font-size:13.5px">
            Your account is ready. Click below to enter the protected <strong>Trading Area</strong> ($25,000 paper sandbox with live Binance crypto prices & manual order confirmation).
          </p>
          <button type="button" id="btn-welcome-start-trading" class="btn btn-bull" style="width:100%;padding:12px 18px;font-size:15px;margin-bottom:10px">
            Start Trading ${TV.icon('arrowRight', 16)}
          </button>
          <button type="button" id="btn-welcome-dashboard" class="btn btn-ghost" style="width:100%">Explore Dashboard First</button>
        </div>
      `;
    } else if (currentMode === 'profile' && u) {
      title = 'Account & Trading Preferences';
      bodyHtml = `
        <div class="row" style="margin-bottom:16px">
          <div class="avatar" style="width:46px;height:46px;font-size:16px">${esc(u.name.split(' ').map((x) => x[0]).join('').slice(0, 2).toUpperCase())}</div>
          <div>
            <div style="font-weight:700;font-size:15px">${esc(u.name)}</div>
            <div class="text-muted" style="font-size:12.5px">${esc(u.email)}</div>
          </div>
          <span class="badge badge-cyan" style="margin-left:auto">${esc(u.experience || 'Trader')}</span>
        </div>
        <form id="profile-form" class="stack">
          <div class="field">
            <label for="prof-name">Display Name</label>
            <input id="prof-name" class="input" value="${esc(u.name)}" required />
          </div>
          <div class="grid-2">
            <div class="field">
              <label for="prof-exp">Experience Level</label>
              <select id="prof-exp" class="select">
                <option ${u.experience === 'Beginner' ? 'selected' : ''}>Beginner</option>
                <option ${u.experience === 'Intermediate' ? 'selected' : ''}>Intermediate</option>
                <option ${u.experience === 'Advanced' ? 'selected' : ''}>Advanced</option>
              </select>
            </div>
            <div class="field">
              <label for="prof-curr">Base Currency</label>
              <select id="prof-curr" class="select">
                <option value="$" ${u.currency === '$' ? 'selected' : ''}>USD ($)</option>
                <option value="€" ${u.currency === '€' ? 'selected' : ''}>EUR (€)</option>
                <option value="£" ${u.currency === '£' ? 'selected' : ''}>GBP (£)</option>
                <option value="₹" ${u.currency === '₹' ? 'selected' : ''}>INR (₹)</option>
              </select>
            </div>
          </div>
          <div class="field">
            <label for="prof-risk">Default Risk % per Trade <span class="mono">${Number(u.defaultRisk || 1).toFixed(2)}%</span></label>
            <input id="prof-risk" type="range" min="0.25" max="3" step="0.25" value="${u.defaultRisk || 1}" />
          </div>
          <div class="banner banner-info" style="font-size:11.5px">
            ${TV.icon('shield', 15)}
            <span>${u.authProvider === 'supabase'
              ? '<strong>Supabase Auth Verified Session</strong> — Your profile and preferences are synced to <code>public.profiles</code> with JWT auto-refresh.'
              : 'Local browser session only (no external server). Connect Supabase in <strong>Contact &amp; Inquiries</strong> to use verified Supabase Auth.'}</span>
          </div>
          <div class="row-between" style="margin-top:6px">
            <button type="button" id="btn-logout" class="btn btn-ghost text-bear">${TV.icon('logout', 14)} Sign Out</button>
            <button type="submit" class="btn btn-primary">Save Preferences</button>
          </div>
        </form>
      `;
    } else if (currentMode === 'signup') {
      title = 'Create NexoPulse Account';
      bodyHtml = `
        <div class="seg-group" style="width:100%;margin-bottom:14px">
          <button type="button" class="seg-btn" style="flex:1" data-auth-tab="login">Log In</button>
          <button type="button" class="seg-btn active" style="flex:1" data-auth-tab="signup">Sign Up</button>
        </div>
        <form id="auth-form" class="stack">
          <div class="field">
            <label for="auth-name">Full Name</label>
            <input id="auth-name" class="input" placeholder="Jordan Taylor" required />
          </div>
          <div class="field">
            <label for="auth-email">Email Address</label>
            <input id="auth-email" class="input" type="email" placeholder="you@example.com" required />
          </div>
          <div class="grid-2">
            <div class="field">
              <label for="auth-exp">Trading Level</label>
              <select id="auth-exp" class="select">
                <option>Beginner</option>
                <option selected>Intermediate</option>
                <option>Advanced</option>
              </select>
            </div>
            <div class="field">
              <label for="auth-curr">Currency</label>
              <select id="auth-curr" class="select">
                <option value="$">USD ($)</option>
                <option value="€">EUR (€)</option>
                <option value="£">GBP (£)</option>
                <option value="₹">INR (₹)</option>
              </select>
            </div>
          </div>
          <div class="field">
            <label for="auth-pw">Password <span id="pw-strength-lbl" style="font-size:11px"></span></label>
            <input id="auth-pw" class="input" type="password" placeholder="At least 8 characters" minlength="6" required />
            <div class="progress-track"><div id="pw-strength-bar" class="progress-fill" style="width:0%"></div></div>
          </div>
          <div class="field">
            <label for="auth-pw2">Confirm Password</label>
            <input id="auth-pw2" class="input" type="password" placeholder="Re-enter password" required />
          </div>
          <div id="auth-error" class="banner banner-bear" style="display:none"></div>
          <div id="auth-success" class="banner banner-bull" style="display:none"></div>
          <button type="submit" id="auth-submit-btn" class="btn btn-primary" style="width:100%">Create Account</button>
          <p class="text-muted" style="font-size:11px;margin:0;text-align:center">${TV.supabase && TV.supabase.isConfigured()
            ? '● Connected to <strong>Supabase Auth</strong> — profile recorded automatically in <code>public.profiles</code>.'
            : 'Demo local mode — connect Supabase in <a href="#contact" id="auth-go-sb">Contact &amp; Inquiries</a> for live Supabase Auth.'}</p>
        </form>
      `;
    } else {
      title = 'Sign In to NexoPulse';
      bodyHtml = `
        <div class="seg-group" style="width:100%;margin-bottom:14px">
          <button type="button" class="seg-btn active" style="flex:1" data-auth-tab="login">Log In</button>
          <button type="button" class="seg-btn" style="flex:1" data-auth-tab="signup">Sign Up</button>
        </div>
        <form id="auth-form" class="stack">
          <div class="field">
            <label for="auth-email">Email Address</label>
            <input id="auth-email" class="input" type="email" placeholder="trader@nexopulse.app" required />
          </div>
          <div class="field">
            <label for="auth-pw">Password</label>
            <input id="auth-pw" class="input" type="password" placeholder="Enter your password" required />
          </div>
          <div id="auth-error" class="banner banner-bear" style="display:none"></div>
          <button type="submit" id="auth-submit-btn" class="btn btn-primary" style="width:100%">Sign In</button>
          ${TV.supabase && TV.supabase.isConfigured()
            ? `<p class="text-muted" style="font-size:11px;margin:0;text-align:center">● Validated directly against <strong>Supabase Auth</strong>. Session auto-refreshes securely; redirects to Dashboard on login.</p>`
            : `<button type="button" id="btn-demo-login" class="btn" style="width:100%">${TV.icon('sparkle', 14)} Quick Demo Sign In (Alex Morgan)</button>
               <p class="text-muted" style="font-size:11px;margin:0;text-align:center">Demo credentials: <code>trader@nexopulse.app</code> / <code>NexoPulse2026!</code><br/>Connect Supabase in <a href="#contact" id="auth-go-sb">Contact &amp; Inquiries</a> to validate against Supabase Auth.</p>`}
        </form>
      `;
    }

    wrap.innerHTML = `
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="auth-modal-title">
        <div class="modal-header">
          <h3 id="auth-modal-title">${title}</h3>
          <button type="button" class="btn-icon" id="auth-close" aria-label="Close modal">${TV.icon('x', 16)}</button>
        </div>
        <div class="modal-body">${bodyHtml}</div>
      </div>
    `;
    document.body.appendChild(wrap);

    wrap.querySelector('#auth-close').onclick = close;
    wrap.querySelectorAll('[data-auth-tab]').forEach((b) => {
      b.onclick = () => { currentMode = b.dataset.authTab; renderModal(); };
    });
    const goSb = wrap.querySelector('#auth-go-sb');
    if (goSb) goSb.onclick = (e) => { e.preventDefault(); close(); TV.app.navigate('contact'); };

    if (currentMode === 'welcome' && u) {
      wrap.querySelector('#btn-welcome-start-trading').onclick = () => {
        close();
        TV.app.navigate('trading');
      };
      wrap.querySelector('#btn-welcome-dashboard').onclick = () => {
        close();
      };
    } else if (currentMode === 'profile' && u) {
      const riskInput = wrap.querySelector('#prof-risk');
      const riskLabel = wrap.querySelector('label[for="prof-risk"] span');
      riskInput.oninput = () => { riskLabel.textContent = Number(riskInput.value).toFixed(2) + '%'; };
      wrap.querySelector('#profile-form').onsubmit = (e) => {
        e.preventDefault();
        TV.store.updateProfile({
          name: wrap.querySelector('#prof-name').value.trim() || u.name,
          experience: wrap.querySelector('#prof-exp').value,
          currency: wrap.querySelector('#prof-curr').value,
          defaultRisk: Number(riskInput.value)
        });
        TV.store.toast('Profile preferences saved', 'bull');
        close();
        TV.app.renderAuthButton();
      };
      wrap.querySelector('#btn-logout').onclick = async () => {
        if (TV.supabase && TV.supabase.isConfigured()) {
          try { await TV.supabase.signOut(); } catch (_) {}
        }
        TV.store.logout();
        TV.store.toast('Signed out successfully', 'info');
        close();
        TV.app.renderAuthButton();
      };
    } else if (currentMode === 'signup') {
      const pw = wrap.querySelector('#auth-pw');
      const bar = wrap.querySelector('#pw-strength-bar');
      const lbl = wrap.querySelector('#pw-strength-lbl');
      pw.oninput = () => {
        const s = passwordStrength(pw.value);
        bar.style.width = (s.score * 25) + '%';
        bar.style.background = s.color;
        lbl.textContent = pw.value ? s.label : '';
        lbl.style.color = s.color;
      };
      wrap.querySelector('#auth-form').onsubmit = async (e) => {
        e.preventDefault();
        const err = wrap.querySelector('#auth-error');
        const okBox = wrap.querySelector('#auth-success');
        const btn = wrap.querySelector('#auth-submit-btn');
        err.style.display = 'none';
        if (okBox) okBox.style.display = 'none';
        const p1 = pw.value;
        const p2 = wrap.querySelector('#auth-pw2').value;
        if (p1 !== p2) {
          err.textContent = 'Passwords do not match.';
          err.style.display = 'flex';
          return;
        }
        const meta = {
          name: wrap.querySelector('#auth-name').value.trim(),
          experience: wrap.querySelector('#auth-exp').value,
          currency: wrap.querySelector('#auth-curr').value
        };
        const email = wrap.querySelector('#auth-email').value.trim();
        btn.disabled = true;
        btn.textContent = 'Creating account…';
        try {
          if (TV.supabase && TV.supabase.isConfigured()) {
            const res = await TV.supabase.signUp(email, p1, meta.name, meta);
            if (res.needsEmailConfirm) {
              if (okBox) {
                okBox.textContent = 'Account created! Please check your email to confirm your address before signing in.';
                okBox.style.display = 'flex';
              }
              TV.store.toast('Check your email to confirm your Supabase account', 'info');
              btn.disabled = false;
              btn.textContent = 'Create Account';
              return;
            }
            const user = TV.store.setSupabaseSession({ user: res.user, profile: res.profile });
            if (TV.billing && TV.billing.initRealtimeSubscription) TV.billing.initRealtimeSubscription();
            TV.store.toast(`Welcome to NexoPulse, ${user.name}! Profile saved to Supabase.`, 'bull');
            close();
            TV.app.renderAuthButton();
            TV.app.navigate('dashboard');
            return;
          }
          const user = await TV.store.signup({ name: meta.name, email, password: p1, experience: meta.experience, currency: meta.currency });
          TV.store.toast(`Welcome to NexoPulse, ${user.name}! (Local Demo)`, 'bull');
          TV.app.renderAuthButton();
          close();
          TV.app.navigate('dashboard');
        } catch (ex) {
          err.textContent = ex.message || 'Sign up failed. Please try again.';
          err.style.display = 'flex';
          btn.disabled = false;
          btn.textContent = 'Create Account';
        }
      };
    } else {
      const demoBtn = wrap.querySelector('#btn-demo-login');
      if (demoBtn) {
        demoBtn.onclick = async () => {
          const user = await TV.store.login({ email: 'trader@nexopulse.app', password: 'NexoPulse2026!' });
          TV.store.toast(`Signed in as ${user.name} (Demo)`, 'bull');
          TV.app.renderAuthButton();
          close();
          TV.app.navigate('dashboard');
        };
      }
      wrap.querySelector('#auth-form').onsubmit = async (e) => {
        e.preventDefault();
        const err = wrap.querySelector('#auth-error');
        const btn = wrap.querySelector('#auth-submit-btn');
        err.style.display = 'none';
        const email = wrap.querySelector('#auth-email').value.trim();
        const password = wrap.querySelector('#auth-pw').value;
        btn.disabled = true;
        btn.textContent = 'Signing in…';
        try {
          if (TV.supabase && TV.supabase.isConfigured()) {
            const res = await TV.supabase.signIn(email, password);
            const user = TV.store.setSupabaseSession({ user: res.user, profile: res.profile });
            if (TV.billing && TV.billing.initRealtimeSubscription) TV.billing.initRealtimeSubscription();
            TV.store.toast(`Welcome back, ${user.name}! Signed in via Supabase Auth.`, 'bull');
            close();
            TV.app.renderAuthButton();
            TV.app.navigate('dashboard');
            return;
          }
          const user = await TV.store.login({ email, password });
          TV.store.toast(`Welcome back, ${user.name}!`, 'bull');
          TV.app.renderAuthButton();
          close();
          TV.app.navigate('dashboard');
        } catch (ex) {
          err.textContent = ex.message || 'Invalid email or password.';
          err.style.display = 'flex';
          btn.disabled = false;
          btn.textContent = 'Sign In';
        }
      };
    }
  }

  TV.auth = { open, close };
})(window.TV = window.TV || {});
