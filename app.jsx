/* ============================================================
   GOLDEN — main app
   ============================================================ */
const { useMemo } = React;
const G = window.GENGINE;
const STORE_KEY = "golden_trades_v1";

function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function loadTrades() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return null;
}

const GRADE_COLOR = { S: "var(--green)", A: "var(--green)", B: "var(--cyan)", C: "var(--amber)", F: "var(--red)" };

const TWEAK_DEFAULTS = /*EDITMODE-BEGIN*/{
  "accent": ["#ffcf5c", "#f368c8"],
  "displayFont": "Unbounded",
  "auroraGlow": 72,
  "grain": true
}/*EDITMODE-END*/;

const ACCENT_OPTIONS = [
  ["#ffcf5c", "#f368c8"], // amber → magenta (default)
  ["#5b8cf5", "#45d6e0"], // blue → cyan
  ["#4ef0a0", "#bef264"], // green → lime
  ["#b794f6", "#f9a8d4"], // lilac → pink
];

function applyTweaks(t) {
  const root = document.documentElement;
  root.style.setProperty("--accent-1", t.accent[0]);
  root.style.setProperty("--accent-2", t.accent[1]);
  root.style.setProperty("--blob-opacity", (t.auroraGlow / 100).toFixed(2));
  root.style.setProperty("--grain-opacity", t.grain ? "0.05" : "0");
  const fontMap = {
    "Unbounded": '"Unbounded", system-ui, sans-serif',
    "Syne": '"Syne", system-ui, sans-serif',
    "Space Grotesk": '"Space Grotesk", system-ui, sans-serif',
  };
  root.style.setProperty("--font-display", fontMap[t.displayFont] || fontMap.Unbounded);
}

function SyncControl({ sync }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  if (!sync.configured) {
    return <div className="sync-chip local" title="Cloud sync not set up — trades stay on this device only. See SYNC-SETUP.md">☁ local only</div>;
  }
  if (sync.signedIn) {
    return (
      <div style={{ position: "relative" }}>
        <button className="sync-chip on" onClick={() => setOpen((v) => !v)}>☁ synced ✓</button>
        {open && (
          <div className="sync-pop">
            <div className="sp-email">{sync.email}</div>
            <div className="sp-note">Your trades sync across every device you sign in on.</div>
            <button className="btn ghost sm" style={{ width: "100%", justifyContent: "center" }} onClick={() => { window.GSYNC.signOut(); setOpen(false); }}>Sign out</button>
          </div>
        )}
      </div>
    );
  }
  async function send() {
    setBusy(true); setErr("");
    try { await window.GSYNC.signIn(email.trim()); setSent(true); }
    catch (e) { setErr(e.message || "Couldn't send link"); }
    setBusy(false);
  }
  return (
    <div style={{ position: "relative" }}>
      <button className="sync-chip" onClick={() => setOpen((v) => !v)}>☁ Sign in to sync</button>
      {open && (
        <div className="sync-pop">
          {sent ? (
            <div className="sp-note">✉️ Check your inbox and tap the sign-in link — on this device <em>and</em> any other you want synced.</div>
          ) : (
            <>
              <div className="sp-note">Enter your email — we'll send a one-tap sign-in link. Use it on each device to share one trade log.</div>
              <input className="sp-input" type="email" placeholder="you@email.com" value={email}
                onChange={(e) => setEmail(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && email) send(); }} />
              {err && <div className="sp-err">{err}</div>}
              <button className="btn sm" style={{ width: "100%", justifyContent: "center", opacity: busy || !email ? 0.5 : 1 }}
                disabled={busy || !email} onClick={send}>{busy ? "Sending…" : "Send sign-in link"}</button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function App() {
  const today = localToday();
  const [t, setTweak] = useTweaks(TWEAK_DEFAULTS);
  const [trades, setTrades] = useState(() => loadTrades() || window.GENGINE_SEED || []);
  const [panelOpen, setPanelOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [sync, setSync] = useState(() => window.GSYNC.status());
  const prevPhasePnl = useRef(0);
  const mergedRef = useRef(false);

  useEffect(() => { applyTweaks(t); }, [t]);

  useEffect(() => {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(trades)); } catch (e) {}
  }, [trades]);

  // subscribe to auth/sync status
  useEffect(() => window.GSYNC.onChange(setSync), []);

  // on sign-in: merge local + remote once (keep both histories), then push
  useEffect(() => {
    if (!sync.signedIn) { mergedRef.current = false; return; }
    if (mergedRef.current) return;
    mergedRef.current = true;
    let cancelled = false;
    (async () => {
      const remote = await window.GSYNC.pull();
      if (cancelled) return;
      setTrades((local) => {
        const map = {};
        (remote || []).forEach((tr) => { if (tr && tr.id) map[tr.id] = tr; });
        (local || []).forEach((tr) => { if (tr && tr.id) map[tr.id] = tr; });
        const merged = Object.values(map);
        window.GSYNC.push(merged);
        return merged;
      });
    })();
    return () => { cancelled = true; };
  }, [sync.signedIn]);

  // push trade changes up (debounced) while signed in
  useEffect(() => {
    if (!sync.signedIn || !mergedRef.current) return;
    const id = setTimeout(() => window.GSYNC.push(trades), 700);
    return () => clearTimeout(id);
  }, [trades, sync.signedIn]);

  // when returning to the tab, pull the canonical remote copy
  useEffect(() => {
    if (!sync.signedIn) return;
    const refresh = async () => {
      if (document.hidden) return;
      const remote = await window.GSYNC.pull();
      if (Array.isArray(remote)) setTrades(remote);
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [sync.signedIn]);

  // derived
  const agg = useMemo(() => G.aggregate(trades), [trades]);
  const disc = useMemo(() => G.disciplineScore(trades), [trades]);
  const strk = useMemo(() => G.streaks(trades), [trades]);
  const bdg = useMemo(() => G.badges(trades), [trades]);
  const td = useMemo(() => G.todayStats(trades, today), [trades, today]);

  useEffect(() => { prevPhasePnl.current = agg.totalPnl; }, []); // baseline

  function handleSave(t, clean) {
    const prevTotal = agg.totalPnl;
    const tradePnl = G.pnlOf(t);
    setTrades((p) => [...p, t]);
    setPanelOpen(false);
    setTimeout(() => {
      const newTotal = prevTotal + tradePnl;
      if (!clean) {
        window.GFX.shake();
      } else if (newTotal >= G.ACCOUNT.phase1Target && prevTotal < G.ACCOUNT.phase1Target) {
        window.GFX.confetti(200);
      } else if (tradePnl > 0) {
        window.GFX.confetti(90);
      }
    }, 80);
  }

  function deleteTrade(id) { setTrades((p) => p.filter((t) => t.id !== id)); }
  function reloadDemo() { setTrades(window.GENGINE_SEED || []); setMenuOpen(false); }
  function clearAll() { setTrades([]); setMenuOpen(false); }

  // --- tilt detector ---
  let tilt = { cls: "ok", icon: "🎯", msg: "no trades logged yet — wait for your window." };
  if (td.count > 0) {
    if (td.count >= G.RULES.maxTradesPerDay && !td.killHit) tilt = { cls: "warn", icon: "🛑", msg: `${td.count} trades in — you're done for the day. Step away.` };
    if (td.outsideWindow) tilt = { cls: "warn", icon: "⚠️", msg: "you're trading outside your window. that's how it slips." };
    if (td.pnl <= -700 && !td.killHit) tilt = { cls: "warn", icon: "🩸", msg: "closing in on your daily stop. tighten up." };
    if (td.killHit) tilt = { cls: "danger", icon: "💀", msg: "kill-switch hit. you're on tilt — log off." };
    if (td.count > G.RULES.maxTradesPerDay) tilt = { cls: "danger", icon: "💀", msg: `${td.count} trades — overtrading hard. close the platform.` };
    if (tilt.cls === "ok" && td.clean) tilt = { cls: "ok", icon: "🔥", msg: "clean session so far. W behavior — protect it." };
  }

  // --- today PnL bar geometry ---
  const tNeg = td.pnl < 0 ? Math.min(70, (Math.abs(td.pnl) / G.RULES.killSwitch) * 70) : 0;
  const tPos = td.pnl > 0 ? Math.min(30, (td.pnl / 1500) * 30) : 0;

  // --- account health ---
  const buffer = agg.distanceToFloor; // equity - 90k
  const bufferPct = Math.max(0, Math.min(100, (buffer / (G.ACCOUNT.size - G.ACCOUNT.floor)) * 100));
  const bufferFill = buffer < 2000 ? "fill-red" : buffer < 5000 ? "fill-amber" : "fill-green";
  const phasePct = Math.max(0, Math.min(100, (agg.totalPnl / G.ACCOUNT.phase1Target) * 100));

  // --- report card (today) ---
  let report;
  if (td.count === 0) {
    report = { grade: "–", color: "var(--ink-faint)", note: "market's open, journal's clean. Log your first trade when your window hits.", small: `${today} · 0 trades` };
  } else {
    const dScore = G.disciplineScore(td.trades);
    report = {
      grade: dScore.grade,
      color: GRADE_COLOR[dScore.grade],
      note: dScore.verdict,
      small: `${today} · ${td.count} trade${td.count > 1 ? "s" : ""} · ${G.money(td.pnl, true)}`,
    };
  }

  const phases = [
    { n: 1, label: "Phase 1", state: agg.phase > 1 ? "done" : "active" },
    { n: 2, label: "Phase 2", state: agg.phase === 2 ? "active" : "" },
    { n: 3, label: "Funded", state: "" },
  ];

  return (
    <div className="wrap">
      {/* ---------- top bar ---------- */}
      <div className="topbar fade-up">
        <div className="brand">
          <div className="mark">G</div>
          <div>
            <h1>GOLDEN</h1>
            <div className="sub">XAUUSD · FundingPips 100K</div>
          </div>
        </div>
        <div className="spacer"></div>
        <SyncControl sync={sync} />
        <div className="phasechips">
          {phases.map((p) => (
            <div key={p.n} className={"phasechip " + p.state}>{p.state === "done" ? "✓ " : ""}{p.label}</div>
          ))}
        </div>
        <div style={{ position: "relative" }}>
          <button className="btn ghost sm" onClick={() => setMenuOpen((v) => !v)}>⋯</button>
          {menuOpen && (
            <div style={{ position: "absolute", right: 0, top: 44, zIndex: 30, background: "#12121e", border: "1px solid var(--stroke-2)", borderRadius: 14, padding: 6, width: 180, boxShadow: "0 20px 50px -12px rgba(0,0,0,.6)" }}>
              <button className="btn ghost sm" style={{ width: "100%", justifyContent: "flex-start", marginBottom: 4 }} onClick={reloadDemo}>↺ Reload demo data</button>
              <button className="btn ghost sm" style={{ width: "100%", justifyContent: "flex-start", color: "var(--red)" }} onClick={clearAll}>🗑 Clear all trades</button>
            </div>
          )}
        </div>
        <button className="btn" onClick={() => setPanelOpen(true)}>＋ Log Trade</button>
      </div>

      {/* ---------- bento ---------- */}
      <div className="bento">
        {/* discipline score */}
        <div className="card hover s5 fade-up" style={{ animationDelay: ".05s" }}>
          <h3 className="card-title"><span className="dot"></span>Discipline Score</h3>
          <div className="gauge-wrap">
            <Gauge score={disc.score} grade={disc.grade} gradeColor={GRADE_COLOR[disc.grade]} />
            <div>
              <div className="verdict">{disc.verdict}</div>
              <div className="score-parts">
                {disc.parts.map((p) => (
                  <div className="score-part" key={p.label}>
                    <div className="row"><span>{p.label}</span><span>{Math.round(p.val * 100)}%</span></div>
                    <div className="mini-bar"><i style={{ width: Math.round(p.val * 100) + "%" }}></i></div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* daily dashboard */}
        <div className="card hover s4 fade-up" style={{ animationDelay: ".1s" }}>
          <h3 className="card-title"><span className="dot" style={{ background: "var(--amber)", boxShadow: "0 0 10px var(--amber)" }}></span>Today</h3>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 4 }}>
            <CountMoney value={td.pnl} sign className={"big-num " + (td.pnl >= 0 ? "pos glow-pos" : "neg glow-neg")} style={{ fontSize: 38 }} />
            <span className="mono" style={{ fontSize: 12, color: "var(--ink-faint)" }}>stop −$1,000</span>
          </div>
          <div className="pnl-bar" style={{ marginTop: 6 }}>
            <div className="f-neg" style={{ width: tNeg + "%" }}></div>
            <div className="f-pos" style={{ width: tPos + "%" }}></div>
            <div className="center"></div>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 16 }}>
            <span className="mono" style={{ fontSize: 12.5, color: "var(--ink-dim)" }}>Trades {td.count} / {G.RULES.maxTradesPerDay}</span>
            <div className="trade-dots">
              {[0, 1, 2].map((i) => {
                const t = td.trades[i];
                const r = t ? G.resultOf(t) : null;
                const cls = r ? (r === "win" ? "win" : r === "loss" ? "loss" : "be") : "";
                return <div key={i} className={"d " + cls}>{r ? (r === "win" ? "W" : r === "loss" ? "L" : "B") : (i + 1)}</div>;
              })}
              {td.count > 3 && <div className="d loss">+{td.count - 3}</div>}
            </div>
          </div>
          <div className={"tilt " + tilt.cls}><span style={{ fontSize: 17 }}>{tilt.icon}</span>{tilt.msg}</div>
        </div>

        {/* streak */}
        <div className="card hover s3 fade-up" style={{ animationDelay: ".15s" }}>
          <h3 className="card-title"><span className="dot" style={{ background: "var(--amber)", boxShadow: "0 0 10px var(--amber)" }}></span>Streak</h3>
          <div className="flame">
            <div className="ico">🔥</div>
            <div>
              <div className="num">{strk.current}</div>
            </div>
          </div>
          <div className="flame" style={{ marginTop: 4 }}>
            <div className="meta">
              <strong style={{ color: "var(--ink)" }}>{strk.current}</strong> clean day{strk.current === 1 ? "" : "s"} in a row<br />
              best run · <strong style={{ color: "var(--ink)" }}>{strk.best}</strong> · {strk.totalDays} days logged
            </div>
          </div>
        </div>

        {/* equity curve */}
        <div className="card hover s8 fade-up" style={{ animationDelay: ".2s" }}>
          <h3 className="card-title"><span className="dot" style={{ background: "var(--green)", boxShadow: "0 0 10px var(--green)" }}></span>Equity Curve
            <span style={{ marginLeft: "auto", fontFamily: "var(--font-mono)", textTransform: "none", letterSpacing: 0 }}>
              <span style={{ color: "var(--ink)", fontSize: 15, fontWeight: 700 }}>${Math.round(agg.equity).toLocaleString()}</span>
              <span className={agg.totalPnl >= 0 ? "pos" : "neg"} style={{ marginLeft: 8 }}>{G.money(agg.totalPnl, true)}</span>
            </span>
          </h3>
          <EquityChart curve={agg.curve} floor={G.ACCOUNT.floor} start={G.ACCOUNT.size} />
        </div>

        {/* account health */}
        <div className="card hover s4 fade-up" style={{ animationDelay: ".25s" }}>
          <h3 className="card-title"><span className="dot" style={{ background: "var(--red)", boxShadow: "0 0 10px var(--red)" }}></span>Account Health</h3>
          <Meter label={"Phase 1 progress · $" + G.ACCOUNT.phase1Target.toLocaleString() + " target"}
            valueText={G.money(agg.totalPnl, true)} pct={phasePct} fill="fill-blue" glow={agg.totalPnl >= 0 ? "var(--cyan)" : "var(--red)"} />
          <Meter label="Daily loss used · $5,000 firm limit"
            valueText={G.money(td.dailyLossUsed) + " / $5k"} pct={(td.dailyLossUsed / G.ACCOUNT.dailyLossLimit) * 100}
            fill={td.dailyLossUsed > 3500 ? "fill-red" : td.dailyLossUsed > 1500 ? "fill-amber" : "fill-green"}
            glow={td.dailyLossUsed > 1500 ? "var(--amber)" : "var(--green)"} />
          <Meter label="Distance to breach · $90k static floor"
            valueText={"$" + Math.round(buffer).toLocaleString()} pct={bufferPct} fill={bufferFill}
            glow={buffer < 2000 ? "var(--red)" : "var(--green)"} />
          <div className="ah-note">Live breaches use equity incl. floating PnL — this journal tracks <strong>realized</strong> (closed) trades. Log "max DD during trade" to track floating risk.</div>
        </div>

        {/* stats */}
        <div className="card hover s4 fade-up" style={{ animationDelay: ".3s" }}>
          <h3 className="card-title"><span className="dot" style={{ background: "var(--cyan)", boxShadow: "0 0 10px var(--cyan)" }}></span>Performance</h3>
          <div className="statgrid">
            <div className="stat"><div className="k">Win Rate</div><CountNum value={agg.winRate} decimals={0} suffix="%" className="v" /></div>
            <div className="stat"><div className="k">Avg R:R</div><CountNum value={agg.avgRR} decimals={2} className="v" /></div>
            <div className="stat"><div className="k">Profit Factor</div><div className="v">{agg.profitFactor === Infinity ? "∞" : agg.profitFactor.toFixed(2)}</div></div>
            <div className="stat"><div className="k">W / L</div><div className="v"><span className="pos">{agg.wins}</span><span style={{ color: "var(--ink-faint)" }}> / </span><span className="neg">{agg.losses}</span></div></div>
          </div>
        </div>

        {/* session breakdown */}
        <div className="card hover s4 fade-up" style={{ animationDelay: ".35s" }}>
          <h3 className="card-title"><span className="dot" style={{ background: "var(--lilac)", boxShadow: "0 0 10px var(--lilac)" }}></span>By Session</h3>
          <SessionBars sessions={agg.sessions} />
        </div>

        {/* report card */}
        <div className="card hover s4 fade-up" style={{ animationDelay: ".4s" }}>
          <h3 className="card-title"><span className="dot" style={{ background: "var(--magenta)", boxShadow: "0 0 10px var(--magenta)" }}></span>Daily Report Card</h3>
          <div className="report">
            <div className="rgrade" style={{ color: report.color, borderColor: "color-mix(in oklch," + report.color + " 35%, transparent)", background: "color-mix(in oklch," + report.color + " 8%, transparent)" }}>{report.grade}</div>
            <div className="rnote">{report.note}<span className="small">{report.small}</span></div>
          </div>
        </div>

        {/* badges */}
        <div className="card hover s4 fade-up" style={{ animationDelay: ".45s" }}>
          <h3 className="card-title"><span className="dot" style={{ background: "var(--amber)", boxShadow: "0 0 10px var(--amber)" }}></span>Badges</h3>
          <Badges list={bdg} />
        </div>

        {/* trade log */}
        <div className="card s12 fade-up" style={{ animationDelay: ".5s" }}>
          <h3 className="card-title"><span className="dot"></span>Trade Log
            <span style={{ marginLeft: "auto", textTransform: "none", letterSpacing: 0, fontFamily: "var(--font-mono)" }}>{trades.length} logged</span>
          </h3>
          {trades.length === 0
            ? <div className="empty">no trades yet — hit <strong style={{ color: "var(--ink)" }}>＋ Log Trade</strong> to start your journal 🪙</div>
            : <div className="tlog">
              {[...trades].reverse().map((t) => {
                const fl = G.tradeFlags(t);
                const c = fl.calc;
                const sessCls = c.session.replace(" ", "");
                const rcls = c.result === "win" ? "pos" : c.result === "loss" ? "neg" : "warn";
                return (
                  <div className={"trow2" + (fl.clean ? "" : " dirty")} key={t.id}>
                    <div className="trow-main">
                      <div className="when">{t.date.slice(5)} · {t.time}</div>
                      <span className={"pill " + sessCls}>{c.session}</span>
                      <span className={"dir " + t.dir}>{t.dir === "long" ? "▲ LONG" : "▼ SHORT"}</span>
                      <span className="px">{(+t.entry).toFixed(2)} → {c.hasExit ? (+c.exit).toFixed(2) : "—"}</span>
                      <span className={"result-tag " + c.result}>{c.result === "be" ? "BE" : c.result.toUpperCase()}</span>
                      <div className="grow"></div>
                      <div className={"rpnl " + rcls}>{c.hasExit ? G.money2(c.pnl, true) : "open"}<span className="pips">{c.hasExit ? (c.pnlPips > 0 ? "+" : "") + c.pnlPips + "p" : ""}</span></div>
                      <button className="del" onClick={() => deleteTrade(t.id)} title="delete">✕</button>
                    </div>
                    <div className="trow-metrics">
                      <span>lots<b>{(+t.lots).toFixed(2)}</b></span>
                      <span>risk<b>{G.money2(c.riskDollars)}</b></span>
                      <span>reward<b>{G.money2(c.rewardDollars)}</b></span>
                      <span>R:R<b>1:{c.rr.toFixed(2)}</b></span>
                      <span>actual<b className={c.actualR > 0 ? "pos" : c.actualR < 0 ? "neg" : ""}>{(c.actualR > 0 ? "+" : "") + c.actualR.toFixed(2)}R</b></span>
                      {!c.sideValid && c.pricesValid && <span className="metric-warn">⚠ SL/TP side</span>}
                      <div className="grow"></div>
                      <div className="flagdot">
                        {fl.flags.map((f) => <i key={f.key} className={f.ok ? "g" : "r"} title={f.label}></i>)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>}
        </div>
      </div>

      <LogPanel open={panelOpen} onClose={() => setPanelOpen(false)} onSave={handleSave} today={today} />

      <TweaksPanel>
        <TweakSection label="Vibe" />
        <TweakColor label="Accent" value={t.accent} options={ACCENT_OPTIONS}
          onChange={(v) => setTweak("accent", v)} />
        <TweakSlider label="Aurora glow" value={t.auroraGlow} min={20} max={100} unit="%"
          onChange={(v) => setTweak("auroraGlow", v)} />
        <TweakToggle label="Film grain" value={t.grain}
          onChange={(v) => setTweak("grain", v)} />
        <TweakSection label="Type" />
        <TweakRadio label="Display font" value={t.displayFont}
          options={["Unbounded", "Syne", "Space Grotesk"]}
          onChange={(v) => setTweak("displayFont", v)} />
      </TweaksPanel>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
