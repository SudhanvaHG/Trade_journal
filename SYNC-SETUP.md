# GOLDEN — Cross-Device Sync Setup (Supabase)

Follow these once. Takes ~5–10 minutes. After this, your trades live in the cloud
and follow you to **any device** — sign in with your email and the same journal appears.

Until you complete steps 1–4, the app runs in **local-only mode** (the chip says
"☁ local only") and works exactly as before — data just stays on one device.

---

## 1. Create a free Supabase project
1. Go to **https://supabase.com** → sign up (free).
2. **New project** → give it a name (e.g. `golden`), set a database password (save it
   somewhere), pick the closest region → **Create new project**.
3. Wait ~2 minutes for it to provision.

## 2. Create the table (copy-paste SQL)
1. In your project, open the **SQL Editor** (left sidebar) → **New query**.
2. Paste this in and click **Run**:

```sql
-- One row per user, holding the whole trade journal as JSON
create table if not exists public.journals (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  data       jsonb not null default '[]',
  updated_at timestamptz not null default now()
);

-- Lock it down: each user can only see/edit their own row
alter table public.journals enable row level security;

create policy "own journal - select" on public.journals
  for select using (auth.uid() = user_id);
create policy "own journal - insert" on public.journals
  for insert with check (auth.uid() = user_id);
create policy "own journal - update" on public.journals
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
```

You should see "Success. No rows returned." ✅

## 3. Allow your site to sign in
1. Left sidebar → **Authentication** → **URL Configuration**.
2. Set **Site URL** to your live address, e.g.
   `https://YOUR-USERNAME.github.io/trade-journal/`
3. Under **Redirect URLs**, add the same URL (click **Add URL**). Save.
   - Testing locally too? Also add `http://localhost:3000` (or whatever you use).

> Email sign-in is on by default and uses Supabase's built-in mailer — no extra config
> needed for personal/low volume.

## 4. Paste your keys into `config.js`
1. Left sidebar → **Project Settings** → **API**.
2. Copy **Project URL** and the **anon public** key.
3. Open `config.js` in this project and fill them in:

```js
window.GOLDEN_CONFIG = {
  SUPABASE_URL: "https://abcd1234.supabase.co",   // your Project URL
  SUPABASE_ANON_KEY: "eyJhbGciOi...long string...", // your anon public key
};
```

The anon key is **safe to commit publicly** — Row Level Security (step 2) is what
protects the data, not key secrecy.

4. Re-upload `config.js` to your GitHub repo (or commit + push).

---

## Daily use
- Open your site → click **☁ Sign in to sync** (top right) → enter your email →
  **Send sign-in link**.
- Check your inbox, tap the link. You're in — the chip turns green **☁ synced ✓**.
- Do the same on your phone / other laptop with the **same email**. One shared journal.
- Log a trade on any device; switch to another and it pulls the latest when the tab
  regains focus.

## How it works / good to know
- Your whole trade list is stored as one JSON record keyed to your account.
- **First sign-in merges** whatever was already on that device with the cloud copy, so
  you don't lose pre-sync history.
- After that the cloud copy is the source of truth; the app re-pulls it when you return
  to the tab, so deletes and edits propagate across devices.
- Use one device at a time for editing. If you log trades on two devices simultaneously
  offline, the last one to sync wins (fine for a personal journal).
- **Sign out** from the green chip to detach a device (local cached data stays).

## Troubleshooting
- Chip still says "local only" → keys not filled in, or `config.js` not re-uploaded, or
  the Supabase script was blocked. Hard-refresh.
- "Couldn't send link" / redirect error → the Site URL / Redirect URL in step 3 must
  match your live URL **exactly** (including the trailing slash and `https://`).
- Link opens but doesn't sign in → make sure you opened it in the same kind of browser
  context (not a private/incognito tab that blocks storage).
