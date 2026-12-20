/* NexoPulse – Supabase Backend Connector (Publishable Key Only, Automatic Local Fallback) */
(function (TV) {
  const CFG_KEY = 'np_supabase_config';
  // Optional: fill directly here OR configure in Account & Preferences modal!
  // NEVER put a service_role / secret key in frontend code — only your publishable/anon key.
  const DEFAULT_URL = '';
  const DEFAULT_PUBLISHABLE_KEY = '';

  let client = null;
  let initPromise = null;

  function loadConfig() {
    try {
      const raw = localStorage.getItem(CFG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.url && parsed.publishableKey) return parsed;
      }
    } catch (_) {}
    if (DEFAULT_URL && DEFAULT_PUBLISHABLE_KEY) {
      return { url: DEFAULT_URL, publishableKey: DEFAULT_PUBLISHABLE_KEY };
    }
    return null;
  }

  function saveConfig(url, publishableKey) {
    const cleanUrl = String(url || '').trim().replace(/\/+$/, '');
    const cleanKey = String(publishableKey || '').trim();
    if (!cleanUrl.startsWith('https://') || !cleanUrl.includes('.supabase.co')) {
      throw new Error('Enter a valid Supabase Project URL (https://<ref>.supabase.co).');
    }
    if (cleanKey.length < 20) {
      throw new Error('Enter a valid Supabase publishable / anon key.');
    }
    if (/service_role/i.test(cleanKey)) {
      throw new Error('Refused: never paste a service_role secret key into frontend code.');
    }
    localStorage.setItem(CFG_KEY, JSON.stringify({ url: cleanUrl, publishableKey: cleanKey }));
    client = null;
    initPromise = null;
    return { url: cleanUrl, publishableKey: cleanKey };
  }

  function clearConfig() {
    localStorage.removeItem(CFG_KEY);
    client = null;
    initPromise = null;
  }

  function loadSdkScript() {
    return new Promise((resolve, reject) => {
      if (window.supabase && window.supabase.createClient) { resolve(); return; }
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.1/dist/umd/supabase.min.js';
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error('Could not load @supabase/supabase-js SDK'));
      document.head.appendChild(s);
    });
  }

  async function getClient() {
    if (client) return client;
    const cfg = loadConfig();
    if (!cfg) return null;
    if (!initPromise) {
      initPromise = (async () => {
        await loadSdkScript();
        client = window.supabase.createClient(cfg.url, cfg.publishableKey, {
          auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
        });
        return client;
      })();
    }
    return initPromise;
  }

  function isConfigured() {
    return Boolean(loadConfig());
  }

  async function testConnection() {
    const sb = await getClient();
    if (!sb) throw new Error('Supabase is not configured yet.');
    const { error } = await sb.auth.getSession();
    if (error) throw error;
    return true;
  }

  // Ensure authenticated user has a row in public.profiles (strictly respects column-level grants)
  async function ensureProfile(user, meta) {
    const sb = await getClient();
    if (!sb || !user) return null;
    const { data: existing, error: selErr } = await sb
      .from('profiles')
      .select('id, display_name, experience_level, base_currency, default_risk_pct, updated_at')
      .eq('id', user.id)
      .maybeSingle();
    if (selErr && selErr.code !== 'PGRST116') {
      throw selErr;
    }
    const um = user.user_metadata || {};
    const displayName = (meta && meta.name) || um.display_name || (user.email ? user.email.split('@')[0] : 'Trader');
    const exp = (meta && meta.experience) || um.experience_level || 'Intermediate';
    const curr = (meta && meta.currency) || um.base_currency || '$';
    const validExp = ['Beginner', 'Intermediate', 'Advanced'].includes(exp) ? exp : 'Intermediate';
    const validCurr = ['$', '€', '£', '₹'].includes(curr) ? curr : '$';

    if (!existing) {
      const { data: inserted, error: insErr } = await sb
        .from('profiles')
        .insert({
          id: user.id,
          display_name: displayName,
          experience_level: validExp,
          base_currency: validCurr,
          default_risk_pct: 1.00
        })
        .select('id, display_name, experience_level, base_currency, default_risk_pct, updated_at')
        .maybeSingle();
      if (insErr) throw insErr;
      return inserted;
    }

    // Touch updated_at on login without modifying subscription_tier / plan_type / pro_expires_at
    const patch = { updated_at: new Date().toISOString() };
    if (meta && meta.name) patch.display_name = meta.name;
    if (meta && meta.experience && ['Beginner', 'Intermediate', 'Advanced'].includes(meta.experience)) patch.experience_level = meta.experience;
    if (meta && meta.currency && ['$', '€', '£', '₹'].includes(meta.currency)) patch.base_currency = meta.currency;
    const { data: updated, error: updErr } = await sb
      .from('profiles')
      .update(patch)
      .eq('id', user.id)
      .select('id, display_name, experience_level, base_currency, default_risk_pct, updated_at')
      .maybeSingle();
    if (updErr) return existing;
    return updated || existing;
  }

  async function updateProfileRow(patch) {
    const sb = await getClient();
    if (!sb) return null;
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return null;
    const allowed = { updated_at: new Date().toISOString() };
    if (patch.name !== undefined) allowed.display_name = String(patch.name).trim();
    if (patch.experience && ['Beginner', 'Intermediate', 'Advanced'].includes(patch.experience)) allowed.experience_level = patch.experience;
    if (patch.currency && ['$', '€', '£', '₹'].includes(patch.currency)) allowed.base_currency = patch.currency;
    if (patch.defaultRisk !== undefined) {
      const r = Number(patch.defaultRisk);
      if (Number.isFinite(r) && r > 0 && r <= 10) allowed.default_risk_pct = r;
    }
    const { data, error } = await sb
      .from('profiles')
      .update(allowed)
      .eq('id', user.id)
      .select('id, display_name, experience_level, base_currency, default_risk_pct, updated_at')
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  // Auth helpers (credentials validated strictly by Supabase Auth; sessions managed by SDK)
  async function signUp(email, password, displayName, meta) {
    const sb = await getClient();
    if (!sb) throw new Error('Supabase not configured');
    const cleanMeta = {
      display_name: (displayName || (meta && meta.name) || (email ? email.split('@')[0] : '')).trim(),
      experience_level: (meta && meta.experience) || 'Intermediate',
      base_currency: (meta && meta.currency) || '$'
    };
    const { data, error } = await sb.auth.signUp({
      email: String(email || '').trim().toLowerCase(),
      password,
      options: { data: cleanMeta }
    });
    if (error) throw error;
    let profile = null;
    if (data.user && data.session) {
      profile = await ensureProfile(data.user, {
        name: cleanMeta.display_name,
        experience: cleanMeta.experience_level,
        currency: cleanMeta.base_currency
      });
    }
    return { ...data, profile, needsEmailConfirm: Boolean(data.user && !data.session) };
  }

  async function signIn(email, password) {
    const sb = await getClient();
    if (!sb) throw new Error('Supabase not configured');
    const { data, error } = await sb.auth.signInWithPassword({
      email: String(email || '').trim().toLowerCase(),
      password
    });
    if (error) throw error;
    const profile = data.user ? await ensureProfile(data.user) : null;
    return { ...data, profile };
  }

  async function restoreSession() {
    const sb = await getClient();
    if (!sb) return null;
    const { data: { session }, error } = await sb.auth.getSession();
    if (error || !session || !session.user) return null;
    const profile = await ensureProfile(session.user);
    return { session, user: session.user, profile };
  }

  let authSub = null;
  async function onAuthStateChange(callback) {
    const sb = await getClient();
    if (!sb || typeof callback !== 'function') return null;
    if (authSub && authSub.unsubscribe) {
      try { authSub.unsubscribe(); } catch (_) {}
    }
    const { data } = sb.auth.onAuthStateChange(async (event, session) => {
      let profile = null;
      if (session && session.user && (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED')) {
        try { profile = await ensureProfile(session.user); } catch (_) {}
      }
      callback(event, session, profile);
    });
    authSub = data && data.subscription ? data.subscription : null;
    return authSub;
  }

  async function signOut() {
    const sb = await getClient();
    if (sb) {
      if (proChannel) {
        try { await sb.removeChannel(proChannel); } catch (_) {}
        proChannel = null;
      }
      await sb.auth.signOut();
    }
  }

  // Sync Watchlist <-> public.watchlists
  async function syncWatchlistPush(symbols) {
    const sb = await getClient();
    if (!sb) return false;
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return false;
    await sb.from('watchlists').delete().eq('user_id', user.id);
    if (symbols.length) {
      const rows = symbols.map((symbol) => ({ user_id: user.id, symbol }));
      const { error } = await sb.from('watchlists').insert(rows);
      if (error) throw error;
    }
    return true;
  }

  async function syncWatchlistPull() {
    const sb = await getClient();
    if (!sb) return null;
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return null;
    const { data, error } = await sb.from('watchlists').select('symbol').order('created_at', { ascending: false });
    if (error) throw error;
    return (data || []).map((r) => r.symbol);
  }

  // Submit UPI / Billing pending request safely (always pending_verification)
  async function submitBillingRequest({ planId, cycle, paymentMethod, amountUsd, utrReference, payerEmail }) {
    const sb = await getClient();
    if (!sb) return null;
    const { data: { user } } = await sb.auth.getUser();
    const { data, error } = await sb.from('billing_records').insert({
      user_id: user ? user.id : null,
      payer_email: payerEmail || (user && user.email) || '',
      plan_id: planId,
      cycle,
      payment_method: paymentMethod,
      amount_usd: amountUsd,
      utr_reference: utrReference || '',
      status: 'pending_verification'
    });
    if (error) throw error;
    return { saved: true, data };
  }

  // Submit Contact / Website Inquiry Form into public.inquiries
  async function submitInquiry({ name, email, phone, topic, symbol, message }) {
    const sb = await getClient();
    if (!sb) return { saved: false, reason: 'not_configured' };
    const { data: { user } } = await sb.auth.getUser();
    const { error } = await sb.from('inquiries').insert({
      user_id: user ? user.id : null,
      name: String(name || '').trim(),
      email: String(email || '').trim(),
      phone: String(phone || '').trim(),
      topic: topic || 'General Inquiry',
      symbol: String(symbol || '').trim(),
      message: String(message || '').trim(),
      status: 'new'
    });
    if (error) throw error;
    return { saved: true };
  }

  // Invoke server-side Edge Function verify-utr-payment (never mutates tier from client!)
  async function invokeVerifyUtr({ planType, utrNumber, currency = 'INR' }) {
    const sb = await getClient();
    if (!sb) return { ok: false, reason: 'not_configured' };
    const { data: { session } } = await sb.auth.getSession();
    if (!session) return { ok: false, reason: 'not_authenticated', message: 'Please log in with your Supabase account first.' };
    const { data, error } = await sb.functions.invoke('verify-utr-payment', {
      body: { action: 'submit', plan_type: planType, utr_number: utrNumber, currency }
    });
    if (error) {
      let msg = error.message || 'Verification submission failed.';
      let code = 'ERROR';
      try {
        if (error.context && typeof error.context.json === 'function') {
          const body = await error.context.json();
          msg = body.message || body.error || msg;
          code = body.error || code;
        }
      } catch (_) {}
      return { ok: false, code, message: msg };
    }
    return { ok: true, data };
  }

  async function fetchSubscriptionStatus() {
    const sb = await getClient();
    if (!sb) return null;
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return null;
    const [profRes, pvRes] = await Promise.all([
      sb.from('profiles').select('subscription_tier, plan_type, pro_expires_at, updated_at').eq('id', user.id).maybeSingle(),
      sb.from('payment_verifications').select('id, plan_type, amount, currency, utr_number, payment_provider, status, created_at, verified_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(10)
    ]);
    return {
      userId: user.id,
      profile: profRes.data || null,
      verifications: pvRes.data || []
    };
  }

  let proChannel = null;
  async function subscribeProUpdates(onChange) {
    const sb = await getClient();
    if (!sb) return null;
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return null;
    if (proChannel) {
      try { await sb.removeChannel(proChannel); } catch (_) {}
      proChannel = null;
    }
    proChannel = sb
      .channel(`np_pro_${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles', filter: `id=eq.${user.id}` }, (payload) => {
        if (onChange) onChange('profile', payload.new);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'subscriptions', filter: `user_id=eq.${user.id}` }, (payload) => {
        if (onChange) onChange('subscription', payload.new);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payment_verifications', filter: `user_id=eq.${user.id}` }, (payload) => {
        if (onChange) onChange('verification', payload.new);
      })
      .subscribe();
    return proChannel;
  }

  TV.supabase = {
    loadConfig,
    saveConfig,
    clearConfig,
    isConfigured,
    getClient,
    testConnection,
    signUp,
    signIn,
    signOut,
    restoreSession,
    onAuthStateChange,
    ensureProfile,
    updateProfileRow,
    syncWatchlistPush,
    syncWatchlistPull,
    submitBillingRequest,
    submitInquiry,
    invokeVerifyUtr,
    fetchSubscriptionStatus,
    subscribeProUpdates
  };
})(window.TV = window.TV || {});
