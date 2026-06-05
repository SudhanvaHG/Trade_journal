/* ============================================================
   GOLDEN — cloud sync layer (Supabase)
   Exposes window.GSYNC. Degrades gracefully to local-only when
   not configured or signed out. Stores the whole trades array
   as one JSON blob per user (row in `journals`, keyed by user_id).
   ============================================================ */
(function () {
  "use strict";
  const cfg = window.GOLDEN_CONFIG || {};
  let client = null;
  let user = null;
  let listeners = [];

  function isConfigured() {
    return !!(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && window.supabase && window.supabase.createClient);
  }

  function status() {
    return { configured: isConfigured(), signedIn: !!user, email: user ? user.email : null };
  }
  function emit() { listeners.forEach((fn) => { try { fn(status()); } catch (e) {} }); }
  function onChange(fn) { listeners.push(fn); return () => { listeners = listeners.filter((l) => l !== fn); }; }

  function init() {
    if (!isConfigured()) return;
    try {
      client = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      });
      client.auth.getSession().then(({ data }) => {
        user = (data && data.session && data.session.user) || null;
        emit();
      });
      client.auth.onAuthStateChange((_evt, session) => {
        user = (session && session.user) || null;
        emit();
      });
    } catch (e) {
      console.warn("[sync] init failed", e);
      client = null;
    }
  }

  async function signIn(email) {
    if (!client) throw new Error("Cloud sync is not configured.");
    const redirect = location.href.split("#")[0];
    const { error } = await client.auth.signInWithOtp({
      email: email,
      options: { emailRedirectTo: redirect },
    });
    if (error) throw error;
  }

  async function signOut() {
    if (client) { try { await client.auth.signOut(); } catch (e) {} }
    user = null; emit();
  }

  async function pull() {
    if (!client || !user) return null;
    try {
      const { data, error } = await client
        .from("journals").select("data").eq("user_id", user.id).maybeSingle();
      if (error) { console.warn("[sync] pull", error.message); return null; }
      return data && Array.isArray(data.data) ? data.data : null;
    } catch (e) { console.warn("[sync] pull ex", e); return null; }
  }

  async function push(trades) {
    if (!client || !user) return;
    try {
      const { error } = await client.from("journals").upsert(
        { user_id: user.id, data: trades, updated_at: new Date().toISOString() },
        { onConflict: "user_id" }
      );
      if (error) console.warn("[sync] push", error.message);
    } catch (e) { console.warn("[sync] push ex", e); }
  }

  window.GSYNC = { init, status, onChange, signIn, signOut, pull, push };
  init();
})();
