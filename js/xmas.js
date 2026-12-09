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
    // Holiday greeting. Two copies, toggled by CSS: one overlaid on the
    // hero (desktop), one dropped below the photo (mobile, where overlaying
    // the dog looked cramped).
    function makeGreeting() {
      var g = document.createElement("p");
      g.className = "xmas-greeting";
      g.innerHTML =
        '<span class="flake">❄</span> Veselé Vianoce &amp; Buon Natale <span class="flake">❄</span>';
      return g;
    }
    var heroContent = document.querySelector(".hero-full .hero-content");
    if (heroContent && !heroContent.querySelector(".xmas-greeting")) {
      var gh = makeGreeting();
      gh.classList.add("xmas-greeting--hero");
      heroContent.insertBefore(gh, heroContent.firstChild);
    }
    var heroFull = document.querySelector(".hero-full");
    if (heroFull && heroFull.parentNode && !document.querySelector(".xmas-greeting-wrap")) {
      var wrap = document.createElement("div");
      wrap.className = "xmas-greeting-wrap";
      var gb = makeGreeting();
      gb.classList.add("xmas-greeting--below");
      wrap.appendChild(gb);
      heroFull.parentNode.insertBefore(wrap, heroFull.nextSibling);
    }

    // Seasonal hero: crossfade the snow photo with the Christmas photo.
    // main.js keeps rotating the same <img> elements, so we just swap their
    // sources (and reframe). The relative path is derived from the existing
    // src, so this works from both the root and the /en/ pages.
    var heroImgs = document.querySelectorAll(".hero-full .hero-img");
    if (heroImgs.length >= 2) {
      var base = (heroImgs[0].getAttribute("src") || "").replace(/[^\/]+$/, "");
      heroImgs[0].src = base + "hero-snow.jpg";
      heroImgs[0].style.objectPosition = "50% 48%";
      heroImgs[1].src = base + "hero-xmas.jpg";
      heroImgs[1].style.objectPosition = "50% 60%";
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
