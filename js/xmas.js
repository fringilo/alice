/* ===========================================================
   LaGioiatto – Seasonal holiday layer (snow + greeting toggle)
   Works with css/xmas.css. Active automatically 1 Dec – 6 Jan.

   Override for previews:
     ?xmas=force  (or on / 1)  -> force the holiday theme on
     ?xmas=off                 -> force it off
   =========================================================== */
(function () {
  "use strict";

  var params = new URLSearchParams(window.location.search);
  var override = (params.get("xmas") || "").toLowerCase();

  function inSeason() {
    var now = new Date();
    var m = now.getMonth();      // 0 = Jan … 11 = Dec
    var day = now.getDate();
    return m === 11 || (m === 0 && day <= 6);  // December, or 1–6 January
  }

  var active;
  if (override === "off") active = false;
  else if (override === "force" || override === "on" || override === "1") active = true;
  else active = inSeason();

  if (!active) return;

  document.documentElement.classList.add("xmas-on");

  function build() {
    // Holiday greeting on the homepage hero
    var hero = document.querySelector(".hero-full .hero-content");
    if (hero && !hero.querySelector(".xmas-greeting")) {
      var g = document.createElement("p");
      g.className = "xmas-greeting";
      g.innerHTML =
        '<span class="flake">❄</span> Veselé Vianoce &amp; Buon Natale <span class="flake">❄</span>';
      hero.insertBefore(g, hero.firstChild);
    }

    // Snowfall – skipped when the user prefers reduced motion
    var reduce = window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || document.getElementById("xmas-snow")) return;

    var wrap = document.createElement("div");
    wrap.id = "xmas-snow";
    wrap.setAttribute("aria-hidden", "true");

    var glyphs = ["❄", "❅", "❆"]; // ❄ ❅ ❆
    var count = window.innerWidth < 600 ? 26 : 46;

    for (var i = 0; i < count; i++) {
      var f = document.createElement("span");
      f.className = "xmas-flake";
      f.textContent = glyphs[i % glyphs.length];
      var dur = 8 + Math.random() * 12;
      f.style.left = (Math.random() * 100).toFixed(2) + "vw";
      f.style.fontSize = (6 + Math.random() * 14).toFixed(1) + "px";
      f.style.opacity = (0.35 + Math.random() * 0.5).toFixed(2);
      f.style.animationDuration = dur.toFixed(2) + "s";
      f.style.animationDelay = (-Math.random() * dur).toFixed(2) + "s";
      f.style.setProperty("--drift", (Math.random() * 80 - 40).toFixed(0) + "px");
      wrap.appendChild(f);
    }
    document.body.appendChild(wrap);
  }

  if (document.readyState !== "loading") build();
  else document.addEventListener("DOMContentLoaded", build);
})();
