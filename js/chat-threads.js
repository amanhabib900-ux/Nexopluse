/* NexoPulse – AI Chat Threads & History Store (URL Sync, Drafts, Cache, Optimistic Supabase Sync) */
(function (TV) {
  const STORE_KEY = 'np_ai_threads_v1';
  const ACTIVE_KEY = 'np_ai_active_thread_v1';
  const drafts = new Map(); // threadId -> unsent composer draft
  const msgCache = new Map(); // threadId -> messages[]

  function uuid() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
    return 'th_' + Date.now() + '_' + Math.random().toString(36).slice(2, 9);
  }

  function detectAssetTags(text) {
    const t = String(text || '').toLowerCase();
    const tags = new Set();
    if (/\b(btc|bitcoin)\b/.test(t)) { tags.add('BTC'); tags.add('CRYPTO'); }
    if (/\b(eth|ethereum)\b/.test(t)) { tags.add('ETH'); tags.add('CRYPTO'); }
    if (/\b(sol|solana|bnb|xrp|doge|ada|avax|crypto|altcoin)\b/.test(t)) tags.add('CRYPTO');
    if (/\b(xau|gold)\b/.test(t)) { tags.add('XAU'); tags.add('GOLD'); }
    if (/\b(xag|silver)\b/.test(t)) { tags.add('XAG'); tags.add('SILVER'); }
    if (!tags.size) tags.add('GENERAL');
    return Array.from(tags);
  }

  function generateTitle(text) {
    const cleaned = String(text || '').replace(/[^\w\s/\-]/g, ' ').replace(/\s+/g, ' ').trim();
    const words = cleaned.split(' ').filter(Boolean).slice(0, 6);
    return (words.join(' ') || 'New Chat').slice(0, 120);
  }

  function relativeTime(iso) {
    const ts = Date.parse(iso) || Date.now();
    const diff = Math.max(0, Date.now() - ts);
    const m = Math.floor(diff / 60000);
    if (m < 1) return 'Just now';
    if (m < 60) return `${m}m`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h}h`;
    const d = Math.floor(h / 24);
    if (d === 1) return '1d';
    if (d < 7) return `${d}d`;
    return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }

  function loadAll() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (Array.isArray(parsed) && parsed.length) {
        parsed.forEach((t) => { if (Array.isArray(t.messages)) msgCache.set(t.id, t.messages); });
        return parsed;
      }
    } catch (_) {}
    return [];
  }

  let threads = loadAll();
  let activeId = null;
  let remoteReady = false;

  function saveLocal() {
    try {
      const slim = threads.slice(0, 150).map((t) => ({
        ...t,
        messages: (msgCache.get(t.id) || t.messages || []).slice(-100)
      }));
      localStorage.setItem(STORE_KEY, JSON.stringify(slim));
      if (activeId) localStorage.setItem(ACTIVE_KEY, activeId);
    } catch (_) {}
  }

  function readUrlThreadId() {
    const h = window.location.hash || '';
    const m = h.match(/[?&]thread=([^&]+)/);
    return m ? decodeURIComponent(m[1]) : null;
  }

  function syncUrl(id) {
    if (!id) return;
    if ((window.location.hash || '').startsWith('#assistant')) {
      const next = `#assistant?thread=${encodeURIComponent(id)}`;
      if (window.location.hash !== next) {
        try { history.replaceState(null, '', next); } catch (_) {}
      }
    }
  }

  function makeWelcomeMessage() {
    return {
      role: 'ai',
      title: 'Welcome to NexoPulse AI Assistant',
      html: `<p>Start a thread for <strong>Crypto (BTC/ETH)</strong>, <strong>Gold (XAU/USD)</strong>, or <strong>Silver (XAG/USD)</strong>. Conversations are auto-titled, tagged, searchable, and isolated per thread so switching never drops context or drafts.</p>`,
      disclaimer: 'Educational analysis only — never guaranteed profits or automatic execution.'
    };
  }

  function ensureActive() {
    const fromUrl = readUrlThreadId();
    if (fromUrl && threads.some((t) => t.id === fromUrl)) {
      activeId = fromUrl;
    } else if (!activeId || !threads.some((t) => t.id === activeId)) {
      const savedId = (() => { try { return localStorage.getItem(ACTIVE_KEY); } catch (_) { return null; } })();
      if (savedId && threads.some((t) => t.id === savedId)) activeId = savedId;
      else if (threads.length) activeId = threads[0].id;
      else {
        const legacy = (TV.store && Array.isArray(TV.store.state.aiMessages) && TV.store.state.aiMessages.length)
          ? TV.store.state.aiMessages.slice()
          : [makeWelcomeMessage()];
        const t = createThread({ title: 'Welcome Session', asset_tags: ['GENERAL'], messages: legacy, skipRemote: true });
        activeId = t.id;
      }
    }
    syncUrl(activeId);
    return getThread(activeId);
  }

  function getThread(id) {
    return threads.find((t) => t.id === id) || null;
  }

  function getMessages(id) {
    if (msgCache.has(id)) return msgCache.get(id);
    const t = getThread(id);
    const arr = (t && Array.isArray(t.messages)) ? t.messages : [makeWelcomeMessage()];
    msgCache.set(id, arr);
    return arr;
  }

  async function remoteClient() {
    if (!TV.supabase || !TV.supabase.isConfigured()) return null;
    try {
      const sb = await TV.supabase.getClient();
      const { data: { user } } = sb ? await sb.auth.getUser() : { data: { user: null } };
      return sb && user ? { sb, user } : null;
    } catch (_) { return null; }
  }

  async function hydrateFromSupabase() {
    if (remoteReady) return;
    const rc = await remoteClient();
    if (!rc) return;
    remoteReady = true;
    try {
      const { data, error } = await rc.sb
        .from('ai_chat_threads')
        .select('*')
        .eq('user_id', rc.user.id)
        .order('is_pinned', { ascending: false })
        .order('updated_at', { ascending: false })
        .limit(100);
      if (!error && Array.isArray(data) && data.length) {
        threads = data.map((r) => ({ ...r, messages: msgCache.get(r.id) || [] }));
        saveLocal();
      }
    } catch (_) {}
  }

  function createThread(opts) {
    const o = opts || {};
    const nowIso = new Date().toISOString();
    const id = uuid();
    const msgs = Array.isArray(o.messages) && o.messages.length ? o.messages : [makeWelcomeMessage()];
    const rec = {
      id,
      title: o.title || 'New Chat',
      asset_tags: Array.isArray(o.asset_tags) && o.asset_tags.length ? o.asset_tags : [],
      is_pinned: false,
      last_message_preview: o.preview || '',
      message_count: msgs.length,
      created_at: nowIso,
      updated_at: nowIso
    };
    threads.unshift(rec);
    msgCache.set(id, msgs);
    activeId = id;
    saveLocal();
    syncUrl(id);
    if (!o.skipRemote) {
      remoteClient().then((rc) => {
        if (!rc) return;
        rc.sb.from('ai_chat_threads').insert({
          id, user_id: rc.user.id, title: rec.title, asset_tags: rec.asset_tags,
          is_pinned: false, last_message_preview: rec.last_message_preview, message_count: 0
        }).then(() => {});
      }).catch(() => {});
    }
    return rec;
  }

  function selectThread(id) {
    const t = getThread(id);
    if (!t) return null;
    activeId = id;
    syncUrl(id);
    saveLocal();
    return t;
  }

  function appendMessage(threadId, msg, meta) {
    const t = getThread(threadId);
    if (!t) return;
    const list = getMessages(threadId);
    list.push({ ...msg, ts: Date.now() });
    msgCache.set(threadId, list);
    t.message_count = list.length;
    t.updated_at = new Date().toISOString();
    if (msg.role === 'user' && msg.text) {
      t.last_message_preview = String(msg.text).slice(0, 140);
      const det = detectAssetTags(msg.text);
      t.asset_tags = Array.from(new Set([...(t.asset_tags || []), ...det])).slice(0, 5);
      if (t.title === 'New Chat' || t.title === 'Welcome Session') {
        t.title = generateTitle(msg.text);
      }
    }
    saveLocal();
    remoteClient().then((rc) => {
      if (!rc) return;
      rc.sb.from('ai_chat_messages').insert({
        thread_id: threadId, user_id: rc.user.id,
        role: msg.role === 'ai' ? 'assistant' : 'user',
        content: { text: msg.text || '', title: msg.title || '', html: msg.html || '' },
        metadata: meta || {}
      }).then(() => {});
      rc.sb.from('ai_chat_threads').update({
        title: t.title, asset_tags: t.asset_tags, last_message_preview: t.last_message_preview,
        message_count: t.message_count, updated_at: t.updated_at
      }).eq('id', threadId).eq('user_id', rc.user.id).then(() => {});
    }).catch(() => {});
  }

  async function renameThread(id, nextTitle, onRollback) {
    const t = getThread(id);
    const cleaned = String(nextTitle || '').trim().slice(0, 120);
    if (!t || !cleaned) return false;
    const prev = t.title;
    t.title = cleaned;
    t.updated_at = new Date().toISOString();
    saveLocal();
    const rc = await remoteClient();
    if (rc) {
      const { error } = await rc.sb.from('ai_chat_threads').update({ title: cleaned, updated_at: t.updated_at }).eq('id', id).eq('user_id', rc.user.id);
      if (error) {
        t.title = prev; saveLocal();
        if (TV.store) TV.store.toast('Rename failed — reverted', 'bear');
        if (onRollback) onRollback();
        return false;
      }
    }
    return true;
  }

  async function togglePin(id, onRollback) {
    const t = getThread(id);
    if (!t) return false;
    const prev = t.is_pinned;
    t.is_pinned = !prev;
    saveLocal();
    const rc = await remoteClient();
    if (rc) {
      const { error } = await rc.sb.from('ai_chat_threads').update({ is_pinned: t.is_pinned }).eq('id', id).eq('user_id', rc.user.id);
      if (error) {
        t.is_pinned = prev; saveLocal();
        if (TV.store) TV.store.toast('Pin update failed — reverted', 'bear');
        if (onRollback) onRollback();
        return false;
      }
    }
    return t.is_pinned;
  }

  async function deleteThread(id, onRollback) {
    const idx = threads.findIndex((t) => t.id === id);
    if (idx < 0) return false;
    const removed = threads.splice(idx, 1)[0];
    const cachedMsgs = msgCache.get(id);
    msgCache.delete(id);
    drafts.delete(id);
    if (activeId === id) {
      activeId = threads[0] ? threads[0].id : null;
      if (!activeId) ensureActive();
      else syncUrl(activeId);
    }
    saveLocal();
    const rc = await remoteClient();
    if (rc) {
      const { error } = await rc.sb.from('ai_chat_threads').delete().eq('id', id).eq('user_id', rc.user.id);
      if (error) {
        threads.splice(idx, 0, removed);
        if (cachedMsgs) msgCache.set(id, cachedMsgs);
        saveLocal();
        if (TV.store) TV.store.toast('Delete failed — restored thread', 'bear');
        if (onRollback) onRollback();
        return false;
      }
    }
    return true;
  }

  function listGrouped(search, category) {
    const q = String(search || '').trim().toLowerCase();
    const cat = String(category || 'ALL').toUpperCase();
    const filtered = threads.filter((t) => {
      if (cat !== 'ALL') {
        const tags = (t.asset_tags || []).map((x) => x.toUpperCase());
        const ok =
          cat === 'CRYPTO' ? tags.some((x) => ['CRYPTO', 'BTC', 'ETH'].includes(x)) :
          cat === 'GOLD' ? tags.some((x) => ['GOLD', 'XAU'].includes(x)) :
          cat === 'SILVER' ? tags.some((x) => ['SILVER', 'XAG'].includes(x)) :
          tags.includes(cat) || (cat === 'GENERAL' && tags.length === 0);
        if (!ok) return false;
      }
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        (t.last_message_preview || '').toLowerCase().includes(q) ||
        (t.asset_tags || []).some((x) => x.toLowerCase().includes(q))
      );
    }).sort((a, b) => {
      if (Boolean(a.is_pinned) !== Boolean(b.is_pinned)) return a.is_pinned ? -1 : 1;
      return Date.parse(b.updated_at) - Date.parse(a.updated_at);
    });

    const now = new Date();
    const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startYest = startToday - 86400000;
    const start7d = startToday - 7 * 86400000;
    const buckets = { Pinned: [], Today: [], Yesterday: [], 'Previous 7 Days': [], Older: [] };
    filtered.forEach((t) => {
      if (t.is_pinned) { buckets.Pinned.push(t); return; }
      const ts = Date.parse(t.updated_at) || 0;
      if (ts >= startToday) buckets.Today.push(t);
      else if (ts >= startYest) buckets.Yesterday.push(t);
      else if (ts >= start7d) buckets['Previous 7 Days'].push(t);
      else buckets.Older.push(t);
    });
    return ['Pinned', 'Today', 'Yesterday', 'Previous 7 Days', 'Older']
      .filter((k) => buckets[k].length)
      .map((label) => ({ label, items: buckets[label] }));
  }

  function setDraft(id, text) {
    if (!id) return;
    if (!text) drafts.delete(id);
    else drafts.set(id, text);
  }
  function getDraft(id) {
    return drafts.get(id) || '';
  }

  TV.threads = {
    ensureActive,
    getActiveId: () => activeId,
    getThread,
    getMessages,
    createThread,
    selectThread,
    appendMessage,
    renameThread,
    togglePin,
    deleteThread,
    listGrouped,
    relativeTime,
    setDraft,
    getDraft,
    hydrateFromSupabase
  };
})(window.TV = window.TV || {});
