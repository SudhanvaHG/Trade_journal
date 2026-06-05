/* ============================================================
   GOLDEN — demo seed trades (only loaded on first run)
   Per-trade PnL & result are DERIVED from the exit price by the
   engine (1.00 lot = $100 per $1 move). Nothing is hard-coded.
   ============================================================ */
(function () {
  "use strict";
  const C = { window: true, setup: true, confluence: true, risk: true };
  const D = { window: false, setup: false, confluence: false, risk: false };

  let n = 0;
  const id = () => "seed-" + (++n);

  // T(date, time, dir, entry, sl, tp, exit, lots, checklist, conf, emotion, notes)
  function T(date, time, dir, entry, sl, tp, exit, lots, checklist, conf, emotion, notes) {
    return { id: id(), date, time, dir, entry, sl, tp, exit, lots, maxdd: "",
      checklist, confidence: conf, emotion, notes: notes || "", shot: "" };
  }

  window.GENGINE_SEED = [
    // Tue May 26 — clean, green (+$1,100)
    T("2026-05-26", "13:10", "long", 4452, 4449, 4457, 4457, 1.0, C, 4, "calm", "London sweep + reclaim, textbook. Full TP."),
    T("2026-05-26", "18:05", "short", 4470, 4473, 4464, 4464, 1.0, C, 5, "focused", "Overlap rejection at PDH, ran to target."),

    // Wed May 27 — clean, mixed (+$800)
    T("2026-05-27", "12:50", "long", 4448, 4445, 4453, 4453, 1.0, C, 4, "calm", ""),
    T("2026-05-27", "13:40", "short", 4460, 4463, 4454, 4463, 1.0, C, 3, "patient", "Stopped out, plan respected. Took the L clean."),
    T("2026-05-27", "18:20", "long", 4475, 4472, 4481, 4481, 1.0, C, 4, "focused", "Trend continuation, full target."),

    // Thu May 28 — single clean loss (−$300)
    T("2026-05-28", "17:50", "long", 4490, 4487, 4496, 4487, 1.0, C, 3, "patient", "Followed plan, market chopped. No regret."),

    // Fri May 29 — TILT DAY: kill-switch breached, overtraded, out of window (−$1,300)
    T("2026-05-29", "12:40", "short", 4500, 4503, 4494, 4503, 1.0, C, 3, "anxious", "First L of the day, in window."),
    T("2026-05-29", "15:30", "long", 4495, 4491, 4501, 4491, 1.0, D, 2, "tilted", "Outside window, oversized ($400 risk). Revenge."),
    T("2026-05-29", "16:10", "short", 4498, 4501, 4492, 4501, 1.0, D, 1, "tilted", "Forcing it. Should've logged off."),
    T("2026-05-29", "16:40", "long", 4490, 4487, 4495, 4487, 1.0, D, 1, "tilted", "4th trade. Blew the day. 💀"),

    // Mon Jun 1 — clean, green (+$1,300)
    T("2026-06-01", "13:00", "long", 4520, 4517, 4526, 4526, 1.0, C, 5, "focused", "Back to the rules. Best window only."),
    T("2026-06-01", "18:30", "short", 4540, 4543, 4533, 4533, 1.0, C, 4, "calm", "Overlap fade, full target."),

    // Tue Jun 2 — clean (+$700)
    T("2026-06-02", "12:45", "long", 4530, 4527, 4537, 4537, 1.0, C, 5, "focused", "A+ setup, max confidence. Full TP."),
    T("2026-06-02", "19:00", "long", 4548, 4545, 4554, 4548, 1.0, C, 3, "patient", "Moved to BE, stopped flat. Protected capital."),

    // Wed Jun 3 — clean (+$400)
    T("2026-06-03", "13:20", "short", 4560, 4563, 4553, 4553, 1.0, C, 4, "calm", "Clean London short to target."),
    T("2026-06-03", "18:10", "long", 4555, 4552, 4562, 4552, 1.0, C, 3, "patient", "Clean L, plan respected."),

    // Thu Jun 5 (today) — one clean win logged so far (+$600)
    T("2026-06-05", "13:05", "long", 4570, 4567, 4576, 4576, 1.0, C, 4, "focused", "Sharp London entry. Done for the window."),
  ];
})();
