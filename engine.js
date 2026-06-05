/* ============================================================
   GOLDEN — trade journal engine (plain JS, attaches to window)
   XAUUSD / FundingPips 100K 2-Step Standard
   ============================================================ */
(function () {
  "use strict";

  // ---- Account / firm config -------------------------------
  const ACCOUNT = {
    size: 100000,
    floor: 90000,            // static max drawdown floor
    dailyLossLimit: 5000,    // firm hard breach (5%)
    maxDrawdown: 10000,      // 10% static
    phase1Target: 8000,      // +8%
    phase2Target: 5000,      // +5%
    minTradingDays: 3,
  };

  // ---- Personal discipline rules ---------------------------
  const RULES = {
    killSwitch: 1000,        // daily stop -$1,000
    maxTradesPerDay: 3,
    maxRiskPerTrade: 330,
    // trading windows in IST minutes-from-midnight
    windows: [
      { name: "London open", start: 12 * 60 + 30, end: 14 * 60 + 30 },
      { name: "LDN–NY overlap", start: 17 * 60 + 30, end: 20 * 60 + 30 },
    ],
  };

  const PIP = 0.01;          // 1 pip = 0.01 price (one cent) → $1 move = 100 pips
  const CONTRACT = 100;      // 1.00 lot gold = $100 per $1.00 move (100 oz)

  const round2 = (n) => Math.round(n * 100) / 100;

  // ---- Session detection (IST hour) ------------------------
  // Asia 04:00–12:30 · London 12:30–17:30 · New York 17:30–04:00
  function sessionFor(minutes) {
    const m = ((minutes % 1440) + 1440) % 1440;
    if (m >= 4 * 60 && m < 12 * 60 + 30) return "ASIA";
    if (m >= 12 * 60 + 30 && m < 17 * 60 + 30) return "LONDON";
    return "NEW YORK";
  }

  function minutesFromTime(t) {
    // t = "HH:MM"
    if (!t) return 0;
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
  }

  function inWindow(minutes) {
    return RULES.windows.some((w) => minutes >= w.start && minutes <= w.end);
  }

  // ---- Trade-level calculations ----------------------------
  // Contract: 1.00 lot = 100 oz. $1.00 move = $100/lot. 1 pip = 0.01 price = $1/lot.
  // USD account, USD quote → no FX conversion.
  function calcTrade(t) {
    const entry = +t.entry || 0;
    const sl = +t.sl || 0;
    const tp = +t.tp || 0;
    const lots = +t.lots || 0;
    const hasExit = t.exit != null && t.exit !== "" && !isNaN(+t.exit);
    const exit = hasExit ? +t.exit : null;
    const sign = (t.dir === "short" || t.dir === "sell") ? -1 : 1; // long/BUY=+1, short/SELL=-1

    const riskDist = Math.abs(entry - sl);
    const rewardDist = Math.abs(tp - entry);

    // $ value of a price distance = distance × 100 × lots
    const riskDollars = round2(riskDist * CONTRACT * lots);
    const rewardDollars = round2(rewardDist * CONTRACT * lots);

    // pip count of a price distance = distance ÷ 0.01
    const stopPips = Math.round(riskDist / PIP);
    const targetPips = Math.round(rewardDist / PIP);

    // realized PnL (only when an exit price is logged)
    const live = hasExit && entry > 0 && lots > 0;
    const pnl = live ? round2((exit - entry) * sign * CONTRACT * lots) : 0;
    const pnlPips = live ? Math.round((exit - entry) * sign / PIP) : 0;

    // planned R:R and actual R achieved
    const rr = riskDollars > 0 ? round2(rewardDollars / riskDollars) : 0;
    const actualR = riskDollars > 0 ? round2(pnl / riskDollars) : 0;

    // result derived from realized PnL
    const result = !live ? "open" : (Math.abs(pnl) < 0.005 ? "be" : pnl > 0 ? "win" : "loss");

    // SL/TP side validation
    let sideValid = true;
    if (entry > 0 && sl > 0 && tp > 0) {
      sideValid = sign === 1 ? (sl < entry && tp > entry) : (sl > entry && tp < entry);
    }
    const pricesValid = entry > 0 && sl > 0 && tp > 0 && lots > 0;

    const minutes = minutesFromTime(t.time);
    const session = sessionFor(minutes);
    const checklist = t.checklist || {};
    const checkKeys = ["window", "setup", "confluence", "risk"];
    const checksDone = checkKeys.filter((k) => checklist[k]).length;
    const setupComplete = checksDone === checkKeys.length;
    return {
      sign, hasExit: live, exit,
      riskDist, rewardDist,
      riskDollars, rewardDollars,
      stopPips, targetPips,
      pnl, pnlPips, rr, actualR, result,
      sideValid, pricesValid,
      minutes, session,
      inWindow: inWindow(minutes),
      checksDone, setupComplete,
      riskOk: riskDollars <= RULES.maxRiskPerTrade && riskDollars > 0,
    };
  }

  // realized PnL of a trade (single source of truth, derived from exit)
  function pnlOf(t) { return calcTrade(t).pnl; }
  function resultOf(t) { return calcTrade(t).result; }

  // ---- Per-trade rule verdicts -----------------------------
  function tradeFlags(t) {
    const c = calcTrade(t);
    const flags = [];
    flags.push({ key: "window", label: "In trading window", ok: c.inWindow });
    flags.push({ key: "setup", label: "Setup checklist complete", ok: c.setupComplete });
    flags.push({ key: "risk", label: "Risk ≤ $330", ok: c.riskOk });
    const clean = flags.every((f) => f.ok);
    return { flags, clean, calc: c };
  }

  // ---- Date helpers ----------------------------------------
  // Trading day resets at 02:30 IST (00:00 UTC+3). Trades logged 00:00–02:29 IST
  // belong to the PREVIOUS trading day.
  const RESET_MIN = 2 * 60 + 30; // 02:30 IST
  function shiftDate(dateStr, deltaDays) {
    const d = new Date(dateStr + "T00:00:00");
    d.setDate(d.getDate() + deltaDays);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  function dayKey(t) {
    const mins = minutesFromTime(t.time);
    return mins < RESET_MIN ? shiftDate(t.date, -1) : t.date;
  }

  function groupByDay(trades) {
    const map = {};
    trades.forEach((t) => {
      const k = dayKey(t);
      (map[k] = map[k] || []).push(t);
    });
    return map;
  }

  // ---- Daily verdicts --------------------------------------
  function dayStats(trades) {
    const pnl = trades.reduce((s, t) => s + pnlOf(t), 0);
    const count = trades.length;
    const killHit = pnl <= -RULES.killSwitch;
    const overtraded = count > RULES.maxTradesPerDay;
    const outsideWindow = trades.some((t) => !calcTrade(t).inWindow);
    const badSetup = trades.some((t) => !tradeFlags(t).clean);
    const clean = !killHit && !overtraded && !outsideWindow && !badSetup;
    return { pnl: round2(pnl), count, killHit, overtraded, outsideWindow, badSetup, clean };
  }

  // ---- Account-wide aggregation ----------------------------
  function aggregate(trades) {
    const sorted = [...trades].sort(
      (a, b) => (a.date + a.time).localeCompare(b.date + b.time)
    );
    let equity = ACCOUNT.size;
    let peak = ACCOUNT.size;
    let minEquity = ACCOUNT.size;
    const curve = [{ equity, label: "start" }];
    sorted.forEach((t) => {
      equity += pnlOf(t);
      peak = Math.max(peak, equity);
      minEquity = Math.min(minEquity, equity);
      curve.push({ equity: round2(equity), label: t.date, t });
    });
    equity = round2(equity);
    const totalPnl = round2(equity - ACCOUNT.size);

    const decided = sorted.filter((t) => { const r = resultOf(t); return r === "win" || r === "loss"; });
    const wins = decided.filter((t) => resultOf(t) === "win");
    const losses = decided.filter((t) => resultOf(t) === "loss");
    const winRate = decided.length ? (wins.length / decided.length) * 100 : 0;
    const grossWin = wins.reduce((s, t) => s + pnlOf(t), 0);
    const grossLoss = Math.abs(losses.reduce((s, t) => s + pnlOf(t), 0));
    const profitFactor = grossLoss > 0 ? grossWin / grossLoss : (grossWin > 0 ? Infinity : 0);
    // avg R = mean of actual R achieved over closed trades
    const closed = sorted.filter((t) => calcTrade(t).hasExit);
    const avgRR = closed.length
      ? closed.reduce((s, t) => s + calcTrade(t).actualR, 0) / closed.length
      : 0;

    // session breakdown
    const sessions = { ASIA: { pnl: 0, n: 0 }, LONDON: { pnl: 0, n: 0 }, "NEW YORK": { pnl: 0, n: 0 } };
    sorted.forEach((t) => {
      const s = calcTrade(t).session;
      sessions[s].pnl = round2(sessions[s].pnl + pnlOf(t));
      sessions[s].n += 1;
    });

    // phase logic
    let phase = 1, phaseTarget = ACCOUNT.phase1Target, phaseLabel = "Phase 1";
    if (totalPnl >= ACCOUNT.phase1Target) {
      phase = 2; phaseTarget = ACCOUNT.phase2Target; phaseLabel = "Phase 2";
    }
    // (we keep totalPnl as cumulative; phase2 progress measured from current)
    const phaseProgress = Math.max(0, Math.min(1, totalPnl / ACCOUNT.phase1Target));

    return {
      equity, totalPnl, peak, minEquity, curve,
      wins: wins.length, losses: losses.length,
      winRate, profitFactor, avgRR,
      grossWin, grossLoss,
      sessions, phase, phaseTarget, phaseLabel, phaseProgress,
      distanceToFloor: equity - ACCOUNT.floor,
      tradingDays: Object.keys(groupByDay(sorted)).length,
    };
  }

  // ---- Discipline score (0–100) ----------------------------
  function disciplineScore(trades) {
    if (!trades.length) return { score: 100, grade: "S", verdict: "no trades yet — clean slate ✨", parts: [] };
    const byDay = groupByDay(trades);
    const days = Object.values(byDay);

    const totalTrades = trades.length;
    const inWindowTrades = trades.filter((t) => calcTrade(t).inWindow).length;
    const riskOkTrades = trades.filter((t) => calcTrade(t).riskOk).length;
    const setupTrades = trades.filter((t) => calcTrade(t).setupComplete).length;

    const respectedKill = days.filter((d) => !dayStats(d).killHit).length;
    const respectedCount = days.filter((d) => !dayStats(d).overtraded).length;

    const parts = [
      { label: "Clean setups", val: setupTrades / totalTrades, w: 0.25 },
      { label: "In window", val: inWindowTrades / totalTrades, w: 0.2 },
      { label: "Risk in bounds", val: riskOkTrades / totalTrades, w: 0.2 },
      { label: "Daily stop held", val: respectedKill / days.length, w: 0.2 },
      { label: "Max 3 / day", val: respectedCount / days.length, w: 0.15 },
    ];
    const score = Math.round(parts.reduce((s, p) => s + p.val * p.w, 0) * 100);

    let grade = "F", verdict = "rough — reset the system 💀";
    if (score >= 95) { grade = "S"; verdict = "elite discipline. W behavior 🔥"; }
    else if (score >= 85) { grade = "A"; verdict = "locked in. keep stacking clean days ✅"; }
    else if (score >= 70) { grade = "B"; verdict = "solid, a few leaks to plug 🧊"; }
    else if (score >= 55) { grade = "C"; verdict = "shaky — tighten the rules ⚠️"; }
    else { grade = "F"; verdict = "you're on tilt. log off 💀"; }

    return { score, grade, verdict, parts };
  }

  // ---- Streaks & badges ------------------------------------
  function streaks(trades) {
    const byDay = groupByDay(trades);
    const days = Object.keys(byDay).sort();
    let current = 0, best = 0, run = 0;
    days.forEach((d) => {
      if (dayStats(byDay[d]).clean) { run += 1; best = Math.max(best, run); }
      else run = 0;
    });
    // current streak = trailing clean days
    for (let i = days.length - 1; i >= 0; i--) {
      if (dayStats(byDay[days[i]]).clean) current += 1; else break;
    }
    return { current, best, totalDays: days.length };
  }

  function badges(trades) {
    const agg = aggregate(trades);
    const st = streaks(trades);
    const ds = disciplineScore(trades);
    const list = [
      { id: "first", icon: "🎯", label: "First Log", got: trades.length >= 1 },
      { id: "clean3", icon: "🔥", label: "3 Clean Days", got: st.best >= 3 },
      { id: "clean5", icon: "🧊", label: "No-Tilt Week", got: st.best >= 5 },
      { id: "sgrade", icon: "👑", label: "S-Grade Day", got: ds.score >= 95 && trades.length >= 3 },
      { id: "p1", icon: "🚀", label: "Phase 1 Cleared", got: agg.totalPnl >= ACCOUNT.phase1Target },
      { id: "green10", icon: "💎", label: "+$10K Equity", got: agg.totalPnl >= 10000 },
    ];
    return list;
  }

  // ---- Today (uses provided "today" trading-day key) -------
  function todayStats(trades, todayStr) {
    const today = trades.filter((t) => dayKey(t) === todayStr);
    const s = dayStats(today);

    // equity at start of today's trading day = size + PnL of all earlier trades
    const earlier = trades.filter((t) => dayKey(t) < todayStr);
    const dayStartEquity = round2(ACCOUNT.size + earlier.reduce((a, t) => a + pnlOf(t), 0));
    const currentEquity = round2(dayStartEquity + s.pnl);

    // FundingPips daily loss: drawdown from the HIGHER of day-start balance or equity
    const reference = Math.max(ACCOUNT.size, dayStartEquity);
    const dailyLossUsed = round2(Math.max(0, reference - currentEquity));
    const distanceToFloor = round2(currentEquity - ACCOUNT.floor);

    return {
      ...s, trades: today,
      dayStartEquity, currentEquity,
      dailyLossUsed, dailyLossLimit: ACCOUNT.dailyLossLimit,
      distanceToFloor,
      killProgress: Math.max(0, Math.min(1, (-s.pnl) / RULES.killSwitch)),
    };
  }

  // ---- Formatting ------------------------------------------
  function money(n, sign) {
    const v = Math.round(n);
    const s = (sign && v > 0 ? "+" : "") + (v < 0 ? "-" : "") + "$" + Math.abs(v).toLocaleString();
    return s;
  }
  function money2(n, sign) {
    const neg = n < 0;
    const s = (sign && n > 0 ? "+" : "") + (neg ? "-" : "") + "$" +
      Math.abs(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return s;
  }

  window.GENGINE = {
    ACCOUNT, RULES, PIP, CONTRACT, round2,
    sessionFor, minutesFromTime, inWindow, dayKey,
    calcTrade, pnlOf, resultOf, tradeFlags, dayStats, groupByDay, aggregate,
    disciplineScore, streaks, badges, todayStats, money, money2,
  };
})();
