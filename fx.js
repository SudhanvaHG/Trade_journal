/* ============================================================
   GOLDEN — micro-interaction FX (confetti, shake, flash)
   ============================================================ */
(function () {
  "use strict";
  const COLORS = ["oklch(0.86 0.19 150)", "oklch(0.72 0.24 350)", "oklch(0.74 0.16 252)", "oklch(0.83 0.16 78)", "oklch(0.82 0.13 200)"];

  function confetti(count = 90) {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (let i = 0; i < count; i++) {
      const p = document.createElement("div");
      p.className = "confetti-piece";
      const left = Math.random() * 100;
      const color = COLORS[(Math.random() * COLORS.length) | 0];
      const size = 7 + Math.random() * 8;
      p.style.left = left + "vw";
      p.style.background = color;
      p.style.width = size + "px";
      p.style.height = size * 1.3 + "px";
      p.style.opacity = 0.9;
      p.style.borderRadius = Math.random() > 0.5 ? "2px" : "50%";
      document.body.appendChild(p);
      const dx = (Math.random() - 0.5) * 240;
      const dy = window.innerHeight + 60;
      const rot = (Math.random() - 0.5) * 1080;
      const dur = 1700 + Math.random() * 1400;
      p.animate(
        [
          { transform: `translate(0,0) rotate(0deg)`, opacity: 1 },
          { transform: `translate(${dx}px, ${dy}px) rotate(${rot}deg)`, opacity: 0.9 },
        ],
        { duration: dur, easing: "cubic-bezier(.2,.6,.4,1)", fill: "forwards" }
      );
      setTimeout(() => p.remove(), dur + 60);
    }
  }

  function shake() {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const w = document.querySelector(".wrap");
    if (!w) return;
    w.classList.remove("shake");
    void w.offsetWidth;
    w.classList.add("shake");
    document.body.classList.add("flash-red");
    setTimeout(() => { w.classList.remove("shake"); document.body.classList.remove("flash-red"); }, 650);
  }

  window.GFX = { confetti, shake };
})();
