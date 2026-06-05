/* ============================================================
   GOLDEN — widgets (charts, gauges, meters)
   ============================================================ */
const { useState, useEffect, useRef } = React;

/* ---- animated count-up number ---- */
function useCountUp(target, dur = 900) {
  const [val, setVal] = useState(0);
  const prev = useRef(0);
  useEffect(() => {
    const from = prev.current;
    const to = target || 0;
    let raf, start, done = false;
    const ease = (t) => 1 - Math.pow(1 - t, 3);
    const finish = () => { if (!done) { done = true; setVal(to); prev.current = to; } };
    const step = (ts) => {
      if (!start) start = ts;
      const p = Math.min(1, (ts - start) / dur);
      setVal(from + (to - from) * ease(p));
      if (p < 1) raf = requestAnimationFrame(step);
      else finish();
    };
    raf = requestAnimationFrame(step);
    // fallback: timers still fire when rAF is throttled (background/offscreen)
    const fb = setTimeout(finish, dur + 250);
    return () => { cancelAnimationFrame(raf); clearTimeout(fb); };
  }, [target, dur]);
  return val;
}

function CountMoney({ value, sign, className, style }) {
  const v = useCountUp(value);
  const r = Math.round(v);
  const txt = (sign && r > 0 ? "+" : "") + (r < 0 ? "-" : "") + "$" + Math.abs(r).toLocaleString();
  return <span className={className} style={style}>{txt}</span>;
}
function CountNum({ value, decimals = 0, suffix = "", className, style }) {
  const v = useCountUp(value);
  return <span className={className} style={style}>{v.toFixed(decimals)}{suffix}</span>;
}

/* ---- circular discipline gauge (svg arc path) ---- */
function polar(cx, cy, r, deg) {
  const a = (deg - 90) * Math.PI / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
}
function Gauge({ score, grade, gradeColor }) {
  const v = useCountUp(score, 1100);
  const pct = Math.max(0, Math.min(100, v)) / 100;
  const deg = Math.min(360, pct * 360);
  const segs = Math.max(1, Math.round((deg / 360) * 120));
  let arc = "";
  for (let i = 0; i <= segs; i++) {
    const [px, py] = polar(84, 84, 72, (deg * i) / segs);
    arc += (i === 0 ? "M " : " L ") + px.toFixed(2) + " " + py.toFixed(2);
  }
  const arcColor = score >= 70 ? "#4ef0a0" : score >= 55 ? "#ffcf5c" : "#ff6470";
  return (
    <div className="gauge">
      <svg width="168" height="168" viewBox="0 0 168 168">
        <circle cx="84" cy="84" r="72" fill="none" stroke="rgba(255,255,255,0.09)" strokeWidth="13" />
        {deg > 1 && <path d={arc} fill="none" stroke={arcColor} strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" />}
      </svg>
      <div className="grade">
        <div className="g" style={{ color: gradeColor }}>{grade}</div>
        <div className="s">{Math.round(v)}<span style={{ opacity: 0.5 }}>/100</span></div>
      </div>
    </div>
  );
}

/* ---- horizontal meter ---- */
function Meter({ label, valueText, pct, fill, glow }) {
  const w = Math.max(0, Math.min(100, pct));
  return (
    <div className="meter">
      <div className="lab">
        <span className="k">{label}</span>
        <span className="v mono" style={glow ? { color: glow } : null}>{valueText}</span>
      </div>
      <div className="track">
        <i className={fill} style={{ width: w + "%" }}></i>
      </div>
    </div>
  );
}

/* ---- equity curve (smooth area) ---- */
function EquityChart({ curve, floor, start }) {
  const W = 640, H = 200, pad = 8;
  if (!curve || curve.length < 2) {
    return <div className="empty">log trades to grow your equity curve 📈</div>;
  }
  const eqs = curve.map((c) => c.equity);
  const lo = Math.min(floor, ...eqs);
  const hi = Math.max(start, ...eqs);
  const span = hi - lo || 1;
  const n = curve.length;
  const x = (i) => pad + (i / (n - 1)) * (W - pad * 2);
  const y = (e) => H - pad - ((e - lo) / span) * (H - pad * 2);

  // smooth path (catmull-rom -> bezier)
  const pts = curve.map((c, i) => [x(i), y(c.equity)]);
  let d = `M ${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C ${c1x} ${c1y}, ${c2x} ${c2y}, ${p2[0]} ${p2[1]}`;
  }
  const area = d + ` L ${x(n - 1)} ${H - pad} L ${x(0)} ${H - pad} Z`;
  const yStart = y(start);
  const last = curve[curve.length - 1].equity;
  const up = last >= start;
  const stroke = up ? "oklch(0.86 0.19 150)" : "oklch(0.7 0.21 22)";

  const [draw, setDraw] = useState(0);
  useEffect(() => { const t = setTimeout(() => setDraw(1), 60); return () => clearTimeout(t); }, [curve.length]);

  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ height: 200 }}>
      <defs>
        <linearGradient id="eqFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.32" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* start baseline */}
      <line x1={pad} y1={yStart} x2={W - pad} y2={yStart} stroke="rgba(255,255,255,0.18)" strokeWidth="1" strokeDasharray="4 5" />
      <text x={W - pad} y={yStart - 6} textAnchor="end" fontSize="10" fill="rgba(255,255,255,0.4)" fontFamily="JetBrains Mono">start $100k</text>
      <path d={area} fill="url(#eqFill)" style={{ opacity: draw, transition: "opacity 0.9s" }} />
      <path d={d} fill="none" stroke={stroke} strokeWidth="2.5" strokeLinejoin="round"
        style={{ filter: `drop-shadow(0 0 6px ${stroke})`,
          strokeDasharray: 2000, strokeDashoffset: draw ? 0 : 2000, transition: "stroke-dashoffset 1.3s ease-out" }} />
      <circle cx={x(n - 1)} cy={y(last)} r="4.5" fill={stroke} style={{ filter: `drop-shadow(0 0 7px ${stroke})` }} />
    </svg>
  );
}

/* ---- session breakdown bars ---- */
function SessionBars({ sessions }) {
  const keys = ["ASIA", "LONDON", "NEW YORK"];
  const max = Math.max(1, ...keys.map((k) => Math.abs(sessions[k].pnl)));
  const cls = { ASIA: "--lilac", LONDON: "--blue", "NEW YORK": "--magenta" };
  return (
    <div>
      {keys.map((k) => {
        const s = sessions[k];
        const pos = s.pnl >= 0;
        const w = (Math.abs(s.pnl) / max) * 100;
        return (
          <div className="sess-row" key={k}>
            <div className="name">{k}</div>
            <div className="sess-bar">
              <i style={{
                width: w + "%",
                background: pos ? "linear-gradient(90deg, var(--green-deep), var(--green))" : "linear-gradient(90deg, oklch(0.6 0.2 22), var(--red))",
                boxShadow: pos ? "0 0 12px var(--green)" : "0 0 12px var(--red)",
              }}></i>
            </div>
            <div className={"amt " + (pos ? "pos" : "neg")}>
              {(pos ? "+" : "-") + "$" + Math.abs(Math.round(s.pnl)).toLocaleString()}
              <span style={{ color: "var(--ink-faint)", fontWeight: 400 }}> · {s.n}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ---- badges grid ---- */
function Badges({ list }) {
  return (
    <div className="badges">
      {list.map((b) => (
        <div className={"badge" + (b.got ? " got" : "")} key={b.id} title={b.label}>
          <div className="bi">{b.icon}</div>
          <div className="bl">{b.label}</div>
        </div>
      ))}
    </div>
  );
}

Object.assign(window, { useCountUp, CountMoney, CountNum, Gauge, Meter, EquityChart, SessionBars, Badges });
