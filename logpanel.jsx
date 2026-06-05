/* ============================================================
   GOLDEN — Log Trade slide-in panel
   ============================================================ */

const EMOTIONS = [
  { k: "focused", e: "🎯" }, { k: "calm", e: "🧊" },
  { k: "patient", e: "🧘" }, { k: "confident", e: "😎" },
  { k: "anxious", e: "😰" }, { k: "fomo", e: "🤤" },
  { k: "tilted", e: "🤬" }, { k: "bored", e: "🥱" },
];

const CHECK_DEFS = [
  { key: "window", label: "Inside my trading window?" },
  { key: "setup", label: "Defined setup present?" },
  { key: "confluence", label: "Confluence / confirmation?" },
  { key: "risk", label: "Risk ≤ $330?" },
];

function blankForm(today) {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  return {
    date: today, time: `${hh}:${mm}`, dir: "long",
    entry: "", sl: "", tp: "", exit: "", lots: "1.0", maxdd: "",
    checklist: { window: false, setup: false, confluence: false, risk: false },
    confidence: 3, emotion: "focused", notes: "", shot: "",
  };
}

function LogPanel({ open, onClose, onSave, today }) {
  const [f, setF] = useState(blankForm(today));
  useEffect(() => { if (open) setF(blankForm(today)); }, [open, today]);

  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const toggleCheck = (k) => setF((p) => ({ ...p, checklist: { ...p.checklist, [k]: !p.checklist[k] } }));

  const calc = GENGINE.calcTrade(f);
  const sessCls = calc.session.replace(" ", "");
  const allChecks = CHECK_DEFS.every((c) => f.checklist[c.key]);
  const sideWarn = f.entry && f.sl && f.tp && !calc.sideValid;

  function save() {
    const t = {
      ...f,
      id: "t-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
      entry: +f.entry || 0, sl: +f.sl || 0, tp: +f.tp || 0,
      exit: f.exit === "" ? "" : +f.exit,
      lots: +f.lots || 0,
      maxdd: f.maxdd === "" ? "" : +f.maxdd,
    };
    onSave(t, GENGINE.tradeFlags(t).clean);
  }

  const canSave = f.entry && f.sl && f.tp && f.exit !== "" && +f.lots > 0;

  return (
    <>
      <div className={"scrim" + (open ? " open" : "")} onClick={onClose} style={{ opacity: open ? 1 : 0, pointerEvents: open ? "auto" : "none" }}></div>
      <div className={"panel" + (open ? " open" : "")} style={{ right: open ? 0 : "-101vw" }}>
        <div className="panel-head">
          <h2>Log Trade</h2>
          <button className="x" onClick={onClose}>✕</button>
        </div>
        <div className="panel-body">
          {/* date / time / session */}
          <div className="fld">
            <label>Date &amp; time (IST)</label>
            <div className="row2">
              <input type="date" value={f.date} onChange={(e) => set("date", e.target.value)} />
              <input type="time" value={f.time} onChange={(e) => set("time", e.target.value)} />
            </div>
            <div className="sess-detect">
              auto session: <span className={"pill " + sessCls}>{calc.session}</span>
              {calc.inWindow
                ? <span className="pos mono" style={{ fontSize: 11 }}>● in window</span>
                : <span className="warn mono" style={{ fontSize: 11 }}>● outside window</span>}
            </div>
          </div>

          {/* direction */}
          <div className="fld">
            <label>Direction</label>
            <div className="seg">
              <button className={f.dir === "long" ? "on long" : ""} onClick={() => set("dir", "long")}>▲ Long</button>
              <button className={f.dir === "short" ? "on short" : ""} onClick={() => set("dir", "short")}>▼ Short</button>
            </div>
          </div>

          {/* prices */}
          <div className="fld">
            <label>Entry / Stop / Target ($)</label>
            <div className="row3">
              <input type="number" step="0.01" placeholder="entry" value={f.entry} onChange={(e) => set("entry", e.target.value)} />
              <input type="number" step="0.01" placeholder="SL" value={f.sl} onChange={(e) => set("sl", e.target.value)} />
              <input type="number" step="0.01" placeholder="TP" value={f.tp} onChange={(e) => set("tp", e.target.value)} />
            </div>
            {sideWarn && <div className="side-warn">⚠ SL/TP on wrong side for a {f.dir === "short" ? "SELL" : "BUY"} — {f.dir === "short" ? "SL above & TP below entry" : "SL below & TP above entry"}</div>}
          </div>
          <div className="fld">
            <label>Exit price (actual close) / Lot size</label>
            <div className="row2">
              <input type="number" step="0.01" placeholder="exit" value={f.exit} onChange={(e) => set("exit", e.target.value)} />
              <input type="number" step="0.01" placeholder="lots" value={f.lots} onChange={(e) => set("lots", e.target.value)} />
            </div>
          </div>

          {/* live calc — everything derived */}
          <div className="calc-box calc-6">
            <div className="ci"><div className="ck">Risk</div><div className={"cv " + (calc.riskOk ? "pos" : "neg")}>{calc.riskDollars ? GENGINE.money2(calc.riskDollars) : "—"}</div></div>
            <div className="ci"><div className="ck">Reward</div><div className="cv">{calc.rewardDollars ? GENGINE.money2(calc.rewardDollars) : "—"}</div></div>
            <div className="ci"><div className="ck">Planned R:R</div><div className="cv">{calc.rr ? "1:" + calc.rr.toFixed(2) : "—"}</div></div>
            <div className="ci"><div className="ck">Realized PnL</div><div className={"cv " + (calc.pnl > 0 ? "pos" : calc.pnl < 0 ? "neg" : "")}>{calc.hasExit ? GENGINE.money2(calc.pnl, true) : "—"}</div></div>
            <div className="ci"><div className="ck">PnL pips</div><div className={"cv " + (calc.pnlPips > 0 ? "pos" : calc.pnlPips < 0 ? "neg" : "")}>{calc.hasExit ? (calc.pnlPips > 0 ? "+" : "") + calc.pnlPips : "—"}</div></div>
            <div className="ci"><div className="ck">Actual R</div><div className={"cv " + (calc.actualR > 0 ? "pos" : calc.actualR < 0 ? "neg" : "")}>{calc.hasExit && calc.riskDollars ? (calc.actualR > 0 ? "+" : "") + calc.actualR.toFixed(2) + "R" : "—"}</div></div>
          </div>

          {/* derived result badge */}
          <div className="fld">
            <label>Result <span style={{ textTransform: "none", letterSpacing: 0, color: "var(--ink-faint)" }}>· auto from exit</span></label>
            <div className={"result-badge " + calc.result}>
              {calc.result === "win" ? "✓ WIN" : calc.result === "loss" ? "✕ LOSS" : calc.result === "be" ? "= BREAK-EVEN" : "— enter an exit price"}
              {calc.hasExit && <span className="rb-pnl">{GENGINE.money2(calc.pnl, true)} · {(calc.actualR > 0 ? "+" : "") + calc.actualR.toFixed(2)}R</span>}
            </div>
          </div>

          {/* optional floating-risk field */}
          <div className="fld">
            <label>Max drawdown during trade ($) <span style={{ textTransform: "none", letterSpacing: 0, color: "var(--ink-faint)" }}>· optional</span></label>
            <input type="number" step="1" placeholder="worst floating loss before close" value={f.maxdd} onChange={(e) => set("maxdd", e.target.value)} />
          </div>

          {/* checklist */}
          <div className="fld">
            <label>Setup checklist {!allChecks && <span className="warn" style={{ textTransform: "none", letterSpacing: 0 }}>· incomplete, don't fk it up</span>}</label>
            <div className="checks">
              {CHECK_DEFS.map((c) => (
                <div key={c.key} className={"check" + (f.checklist[c.key] ? " on" : "")} onClick={() => toggleCheck(c.key)}>
                  <div className="box">{f.checklist[c.key] ? "✓" : ""}</div>
                  {c.label}
                </div>
              ))}
            </div>
          </div>

          {/* confidence */}
          <div className="fld">
            <label>Confidence at entry</label>
            <div className="stars">
              {[1, 2, 3, 4, 5].map((s) => (
                <button key={s} className={s <= f.confidence ? "on" : ""} onClick={() => set("confidence", s)}>★</button>
              ))}
            </div>
          </div>

          {/* emotion */}
          <div className="fld">
            <label>State / emotion</label>
            <div className="emotion-grid">
              {EMOTIONS.map((em) => (
                <button key={em.k} className={f.emotion === em.k ? "on" : ""} onClick={() => set("emotion", em.k)}>
                  <span className="e">{em.e}</span>{em.k}
                </button>
              ))}
            </div>
          </div>

          {/* notes + shot */}
          <div className="fld">
            <label>Notes</label>
            <textarea placeholder="what was the read? did you follow the plan?" value={f.notes} onChange={(e) => set("notes", e.target.value)}></textarea>
          </div>
          <div className="fld">
            <label>Screenshot URL (optional)</label>
            <input type="url" placeholder="https://…" value={f.shot} onChange={(e) => set("shot", e.target.value)} />
          </div>
        </div>
        <div className="panel-foot">
          <button className="btn ghost" onClick={onClose}>Cancel</button>
          <button className="btn" disabled={!canSave} style={{ opacity: canSave ? 1 : 0.5, cursor: canSave ? "pointer" : "not-allowed" }} onClick={save}>Save trade</button>
        </div>
      </div>
    </>
  );
}

Object.assign(window, { LogPanel });
