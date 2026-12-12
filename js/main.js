/* ===== Lagotto Romagnolo – shared site logic (SK/EN) ===== */

const LANG = () => window.SITE_LANG || "sk";
const BASE = () => window.ASSET_BASE || "";

/* prefix relative asset paths so pages in /en/ resolve them
   (absolute URLs and inline data:/blob: images pass through untouched) */
function asset(p) {
  if (!p) return p;
  return /^(https?:)?\/\/|^(data|blob):/.test(p) ? p : BASE() + p;
}

/* tr("slovensky", "english") */
function tr(sk, en) { return LANG() === "en" ? en : sk; }

/* pick(obj, "title") -> obj.title_en (if EN and present) else obj.title */
function pick(obj, field) {
  return LANG() === "en" ? (obj[field + "_en"] || obj[field]) : obj[field];
}

function formatDate(iso) {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return `${d}. ${m}. ${y}`;
}

/* ---------- Blog ----------

   Inline photos: write [foto1] (or [photo1]) on its own line in the post text
   and photo no. 1 – counted in upload order, cover photo = 1 – is rendered
   right there instead of in the grid at the top. An optional caption can
   follow a colon: [foto2: Gioia pri jazere].
   Photos that are never referenced keep the old behaviour (grid on top).   */

/* matches a marker, optionally wrapped in its own <p>…</p> */
const PHOTO_MARKER =
  /(?:<p>\s*)?\[\s*(?:foto|photo)\s*(\d+)\s*(?::\s*([^\]]*?))?\s*\](?:\s*<\/p>)?/gi;

function escapeHtml(s) {
  return String(s).replace(/[&<>"]/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

/* replaces markers in `body` with real <figure>s; returns the html plus the
   set of photo indexes that were consumed */
function placeInlinePhotos(body, photos, postIdx) {
  const used = new Set();
  const html = String(body).replace(PHOTO_MARKER, (m, num, caption) => {
    const i = Number(num) - 1;
    const ph = photos[i];
    if (!ph || used.has(i)) return "";           // missing / duplicate → drop marker
    used.add(i);
    const cap = (caption || "").trim();
    const alt = escapeHtml(cap || ph.caption || "");
    return `<figure class="post-figure">
      <img class="post-photo" src="${ph.src}" alt="${alt}"
        loading="lazy" data-post="${postIdx}" data-i="${i}">
      ${cap ? `<figcaption>${escapeHtml(cap)}</figcaption>` : ""}
    </figure>`;
  });
  return { html, used };
}

/* ties every inline photo to the text that follows it, so a photo can never
   drift away from its paragraph (plain floats did, leaving photos stacked
   with empty space beside them when the paragraphs are short):
   - one photo + its text  → .post-media: photo beside the text, alternating
                             sides; a long text wraps under the photo instead
   - photos back to back,
     or nothing after them → .post-figure-row: photos side by side          */
const WRAP_UNDER_CHARS = 600;
function layoutInlinePhotos(html) {
  const box = document.createElement("div");
  box.innerHTML = html;
  const isFig = n => n.nodeType === 1 && n.matches("figure.post-figure");
  const nodes = [...box.childNodes].filter(n => n.nodeType === 1 || n.textContent.trim());
  if (!nodes.some(isFig)) return html;

  const out = document.createElement("div");
  let side = 0;
  for (let i = 0; i < nodes.length;) {
    if (!isFig(nodes[i])) { out.appendChild(nodes[i++]); continue; }
    const figs = [];
    while (i < nodes.length && isFig(nodes[i])) figs.push(nodes[i++]);
    const text = [];
    while (i < nodes.length && !isFig(nodes[i])) text.push(nodes[i++]);

    if (figs.length === 1 && text.length) {
      const len = text.reduce((s, t) => s + t.textContent.trim().length, 0);
      const sec = document.createElement("div");
      sec.className = `post-media ${side++ % 2 ? "photo-left" : "photo-right"}` +
        (len > WRAP_UNDER_CHARS ? " wrap" : "");
      const tb = document.createElement("div");
      tb.className = "post-media-text";
      text.forEach(t => tb.appendChild(t));
      sec.append(figs[0], tb);
      out.appendChild(sec);
    } else {
      const row = document.createElement("div");
      row.className = "post-figure-row" + (figs.length === 1 ? " single" : "");
      row.style.setProperty("--n", Math.min(figs.length, 3));
      figs.forEach(f => row.appendChild(f));
      out.appendChild(row);
      text.forEach(t => out.appendChild(t));
    }
  }
  return out.innerHTML;
}

/* strip markers for read-aloud / any plain-text use */
function stripPhotoMarkers(body) {
  return String(body || "").replace(PHOTO_MARKER, "");
}

/* static posts (js/data/posts.js) have no Firestore id – fall back to the date */
function postKey(p) { return p._id || "s-" + (p.date || ""); }

/* cover (p.image) + extra images from postImages, in upload order */
function postPhotos(p) {
  const arr = [];
  if (p.image) arr.push({ src: asset(p.image), caption: pick(p, "title") || "" });
  (window.LAGOTTO_POST_IMAGES || [])
    .filter(x => p._id && x.postId === p._id)
    .sort((a, b) => (a.order || 0) - (b.order || 0))
    .forEach(x => arr.push({ src: asset(x.src), caption: pick(p, "title") || "" }));
  return arr;
}

/* plain-text teaser cut at a word boundary */
function postExcerpt(p, max = 170) {
  const tmp = document.createElement("div");
  tmp.innerHTML = stripPhotoMarkers(pick(p, "body"))
    .replace(/<\/(p|div|li|h\d)>|<br\s*\/?>/gi, "$& ");   // keep a space between paragraphs
  const text = (tmp.textContent || "").replace(/\s+/g, " ").trim();
  if (text.length <= max) return text;
  return text.slice(0, max).replace(/\s+\S*$/, "") + "…";
}

/* card list: photo, date, title, teaser → links to the single-post view */
function renderPostCards(target, posts) {
  target.innerHTML = `<div class="post-cards">${posts.map(p => {
    const cover = postPhotos(p)[0];
    return `
    <a class="post-card" href="blog.html#post=${encodeURIComponent(postKey(p))}">
      ${cover ? `<div class="post-card-img"><img src="${cover.src}" alt="" loading="lazy"></div>` : ""}
      <div class="post-card-body">
        <div class="meta">${formatDate(p.date)}</div>
        <h3>${pick(p, "title") || ""}</h3>
        <p>${escapeHtml(postExcerpt(p))}</p>
        <span class="text-link">${tr("Čítať ďalej", "Read more")} →</span>
      </div>
    </a>`;
  }).join("")}</div>`;
}

const BASE_TITLE = document.title;
document.addEventListener("cms-ready", () => { window.LAGOTTO_CMS_READY = true; });

/* renderPosts(id)        – diary page: card list, or one full post for
                            blog.html#post=<id>
   renderPosts(id, limit) – newest <limit> posts as cards (homepage)        */
function renderPosts(targetId, limit) {
  const target = document.getElementById(targetId);
  if (!target) return;
  const posts = (window.LAGOTTO_POSTS || []).slice()
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));

  let single = null;
  if (!limit) {
    const m = location.hash.match(/post=([^&]+)/);
    if (m) single = posts.find(p => postKey(p) === decodeURIComponent(m[1])) || null;
  }

  if (!single) {
    document.title = BASE_TITLE;
    if (!posts.length) {
      /* posts are still on their way from the database – show nothing yet */
      if (window.FIREBASE_CONFIG && !window.LAGOTTO_CMS_READY) { target.innerHTML = ""; return; }
      target.innerHTML = `<div class="empty-state">
        <h3>${tr("Zatiaľ žiadne príspevky", "No posts yet")}</h3>
        <p>${tr("Prvý príspevok už čoskoro.", "The first post is coming soon.")}</p>
      </div>`;
      return;
    }
    renderPostCards(target, limit ? posts.slice(0, limit) : posts);
    return;
  }

  const shown = [single];
  document.title = (pick(single, "title") || "") + " – LaGioiatto";

  const photoSets = shown.map(postPhotos);

  const canSpeak = "speechSynthesis" in window;

  target.innerHTML = shown.map((p, idx) => {
    const tags = (LANG() === "en" ? (p.tags_en || p.tags) : p.tags) || [];
    const photos = photoSets[idx];

    /* [foto1] / [photo1] markers in the body place a photo inside the text */
    const { html: placedHtml, used } = placeInlinePhotos(pick(p, "body") || "", photos, idx);
    const bodyHtml = layoutInlinePhotos(placedHtml);

    const rest = photos.map((ph, i) => ({ ph, i })).filter(x => !used.has(x.i));
    /* the title photo (cover = index 0) leads the post as a large hero image,
       unless it was already placed inside the text via a [foto1] marker */
    let lead = null, gridItems = rest;
    if (rest.length && rest[0].i === 0) { lead = rest[0]; gridItems = rest.slice(1); }
    const leadHtml = lead
      ? `<img class="post-photo post-lead" src="${lead.ph.src}" alt="${lead.ph.caption}"
           loading="lazy" data-post="${idx}" data-i="${lead.i}">`
      : "";
    const photosHtml = gridItems.length === 1
      ? `<img class="post-photo" src="${gridItems[0].ph.src}" alt="${gridItems[0].ph.caption}"
           loading="lazy" data-post="${idx}" data-i="${gridItems[0].i}">`
      : gridItems.length > 1
        ? `<div class="post-photos${gridItems.length === 2 ? " cols-2" : ""}">${gridItems.map(x =>
            `<img class="post-photo" src="${x.ph.src}" alt="${x.ph.caption}"
              loading="lazy" data-post="${idx}" data-i="${x.i}">`).join("")}</div>`
        : "";
    const audioHtml = p.audio
      ? `<div class="post-audio"><audio controls preload="none" src="${asset(p.audio)}"></audio></div>`
      : "";
    const listenHtml = (!p.audio && canSpeak)
      ? `<button class="listen-btn" type="button" data-post="${idx}">
           <span aria-hidden="true">▶</span> ${tr("Vypočuť článok", "Listen to this post")}</button>`
      : "";
    /* views + comments only for CMS posts */
    const viewsHtml = p._id
      ? `<span class="post-views" data-post-id="${p._id}"
           title="${tr("Počet prečítaní", "Views")}"><span
           class="material-symbols-outlined">visibility</span> <b>–</b></span>`
      : "";
    const commentsHtml = p._id
      ? `<div class="post-comments" data-post-id="${p._id}"></div>`
      : "";
    const shareHtml = `<button class="share-btn" type="button" data-post="${idx}">
           <span class="material-symbols-outlined">share</span>
           <span class="share-label">${tr("Zdieľať", "Share")}</span></button>`;
    const titleHtml = pick(p, "title");
    return `
    <article class="post">
      <h2>${titleHtml}</h2>
      <div class="meta">${formatDate(p.date)}${tags
        .map(t => `<span class="tag">${t}</span>`).join("")}${viewsHtml}</div>
      ${leadHtml}
      ${photosHtml}
      ${audioHtml}
      <div class="post-body">${bodyHtml}</div>
      <div class="post-actions">${listenHtml}${shareHtml}</div>
      ${commentsHtml}
    </article>`;
  }).join("");

  target.insertAdjacentHTML("afterbegin",
    `<a class="gallery-back" href="blog.html" style="margin-bottom:20px;display:inline-flex">
      ← ${tr("Všetky príspevky", "All posts")}</a>`);

  /* share buttons: native share sheet, or copy link */
  target.querySelectorAll(".share-btn").forEach(btn => {
    btn.addEventListener("click", async () => {
      const p = shown[Number(btn.dataset.post)];
      const url = location.origin + location.pathname.replace(/[^/]*$/, "")
        + "blog.html#post=" + encodeURIComponent(postKey(p));
      const title = pick(p, "title") || "LaGioiatto";
      if (navigator.share) {
        try { await navigator.share({ title, url }); } catch (e) { /* cancelled */ }
        return;
      }
      try {
        await navigator.clipboard.writeText(url);
        const label = btn.querySelector(".share-label");
        const old = label.textContent;
        label.textContent = tr("Odkaz skopírovaný ✓", "Link copied ✓");
        setTimeout(() => { label.textContent = old; }, 2500);
      } catch (e) {
        prompt(tr("Skopíruj odkaz:", "Copy the link:"), url);
      }
    });
  });

  document.dispatchEvent(new CustomEvent("posts-rendered", { detail: { targetId } }));

  /* lightbox for post photos */
  target.querySelectorAll(".post-photo").forEach(img => {
    img.addEventListener("click", () => {
      lbItems = photoSets[Number(img.dataset.post)];
      openLightbox(Number(img.dataset.i));
    });
  });

  /* read-aloud buttons */
  target.querySelectorAll(".listen-btn").forEach(btn => {
    btn.addEventListener("click", () => toggleSpeech(btn, shown[Number(btn.dataset.post)]));
  });
}

/* ---------- Read post aloud (Web Speech API) ---------- */
let activeSpeechBtn = null;

function stopSpeech() {
  window.speechSynthesis.cancel();
  if (activeSpeechBtn) {
    activeSpeechBtn.classList.remove("playing");
    activeSpeechBtn.querySelector("span").textContent = "▶";
    activeSpeechBtn = null;
  }
}

function toggleSpeech(btn, post) {
  const synth = window.speechSynthesis;
  if (activeSpeechBtn === btn && (synth.speaking || synth.pending)) { stopSpeech(); return; }
  stopSpeech();

  const tmp = document.createElement("div");
  tmp.innerHTML = stripPhotoMarkers(pick(post, "body"));
  const text = `${pick(post, "title") || ""}. ${tmp.textContent || ""}`.trim();
  if (!text) return;

  const u = new SpeechSynthesisUtterance(text);
  const lang = LANG() === "en" ? "en" : "sk";
  u.lang = lang === "en" ? "en-US" : "sk-SK";
  const voice = synth.getVoices().find(v => (v.lang || "").toLowerCase().startsWith(lang));
  if (voice) u.voice = voice;
  u.onend = u.onerror = stopSpeech;

  btn.classList.add("playing");
  btn.querySelector("span").textContent = "■";
  activeSpeechBtn = btn;
  synth.speak(u);
}

/* ---------- Gallery + lightbox ---------- */
let lbItems = [];
let lbIndex = 0;

function renderGallery(targetId) {
  const target = document.getElementById(targetId);
  if (!target) return;

  const all = (window.LAGOTTO_GALLERY || []).slice();
  const byDate = (a, b) => (b.date || "").localeCompare(a.date || "");
  const albums = all.filter(x => x.kind === "album").sort(byDate);
  const photos = all.filter(x => x.kind !== "album").sort(byDate);

  if (!albums.length && !photos.length) {
    target.innerHTML = `<div class="empty-state">
      <h3>${tr("Galéria je zatiaľ prázdna", "The gallery is empty for now")}</h3>
      <p>${tr("Fotky a albumy pridáš po prihlásení v",
              "Add photos and albums after logging in at")}
      <a href="${BASE()}admin.html">admin</a>.</p>
    </div>`;
    return;
  }

  const figHtml = (g, i) => `
    <figure data-index="${i}">
      <img src="${asset(g.src)}" alt="${pick(g, "caption") || ""}" loading="lazy">
      <figcaption>${pick(g, "caption") || ""}</figcaption>
    </figure>`;

  const wirePhotos = (list) => {
    lbItems = list.map(g => ({ src: asset(g.src), caption: pick(g, "caption") || "" }));
    target.querySelectorAll("figure[data-index]").forEach(fig => {
      fig.addEventListener("click", () => openLightbox(Number(fig.dataset.index)));
    });
  };

  /* --- inside one album --- */
  const m = location.hash.match(/album=([^&]+)/);
  const album = m ? albums.find(a => a._id === decodeURIComponent(m[1])) : null;
  if (album) {
    const inside = photos.filter(p => p.albumId === album._id);
    target.innerHTML = `
      <div class="gallery-bar">
        <a class="gallery-back" href="#">${tr("← Späť na galériu", "← Back to gallery")}</a>
        <h2 class="album-heading">${pick(album, "title") || ""}</h2>
      </div>
      <div class="gallery-grid">${inside.map(figHtml).join("") ||
        `<p>${tr("Tento album je zatiaľ prázdny.", "This album is empty for now.")}</p>`}</div>`;
    target.querySelector(".gallery-back").addEventListener("click", (e) => {
      e.preventDefault(); location.hash = "";
    });
    wirePhotos(inside);
    return;
  }

  /* --- top level: folders + loose photos --- */
  let html = "";
  if (albums.length) {
    html += `<div class="gallery-grid">` + albums.map(a => {
      const cover = photos.find(p => p.albumId === a._id);
      const count = photos.filter(p => p.albumId === a._id).length;
      return `<figure class="album-card" data-album="${a._id}">
        <div class="album-thumb">
          ${cover ? `<img src="${asset(cover.src)}" alt="" loading="lazy">`
                  : `<span class="album-empty material-symbols-outlined">folder</span>`}
          <span class="album-badge"><span class="material-symbols-outlined">folder</span></span>
        </div>
        <figcaption>
          <span class="album-name">${pick(a, "title") || ""}</span>
          <span class="album-count">${count} ${tr("fotiek", "photos")}</span>
        </figcaption>
      </figure>`;
    }).join("") + `</div>`;
  }

  const loose = photos.filter(p => !p.albumId || !albums.some(a => a._id === p.albumId));
  if (loose.length) {
    if (albums.length) {
      html += `<h2 class="section-title" style="margin-top:36px">${tr("Ostatné fotky", "Other photos")}</h2>`;
    }
    html += `<div class="gallery-grid">${loose.map(figHtml).join("")}</div>`;
  }

  target.innerHTML = html;
  target.querySelectorAll(".album-card").forEach(card => {
    card.addEventListener("click", () => {
      location.hash = "album=" + encodeURIComponent(card.dataset.album);
    });
  });
  wirePhotos(loose);
}

function ensureLightbox() {
  if (document.getElementById("lightbox")) return;
  const lb = document.createElement("div");
  lb.id = "lightbox";
  lb.className = "lightbox";
  lb.innerHTML = `
    <button class="lb-close" aria-label="${tr("Zavrieť", "Close")}">✕</button>
    <button class="lb-prev" aria-label="${tr("Predchádzajúca", "Previous")}">‹</button>
    <img alt="">
    <div class="caption"></div>
    <button class="lb-next" aria-label="${tr("Ďalšia", "Next")}">›</button>`;
  document.body.appendChild(lb);
  lb.querySelector(".lb-close").addEventListener("click", closeLightbox);
  lb.querySelector(".lb-prev").addEventListener("click", () => stepLightbox(-1));
  lb.querySelector(".lb-next").addEventListener("click", () => stepLightbox(1));
  lb.addEventListener("click", e => { if (e.target === lb) closeLightbox(); });
  document.addEventListener("keydown", e => {
    if (!lb.classList.contains("open")) return;
    if (e.key === "Escape") closeLightbox();
    if (e.key === "ArrowLeft") stepLightbox(-1);
    if (e.key === "ArrowRight") stepLightbox(1);
  });
}

function openLightbox(i) {
  ensureLightbox();
  lbIndex = i;
  const lb = document.getElementById("lightbox");
  const item = lbItems[lbIndex];
  lb.querySelector("img").src = item.src;
  lb.querySelector(".caption").textContent = item.caption || "";
  lb.classList.add("open");
}

function closeLightbox() {
  document.getElementById("lightbox").classList.remove("open");
}

function stepLightbox(dir) {
  lbIndex = (lbIndex + dir + lbItems.length) % lbItems.length;
  openLightbox(lbIndex);
}

/* ---------- Homepage photo strip: newest photos from the gallery ---------- */
function renderPhotoStrip(targetId, count = 3) {
  const target = document.getElementById(targetId);
  if (!target) return;
  const photos = (window.LAGOTTO_GALLERY || [])
    .filter(x => x.kind !== "album" && x.src)
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""))
    .slice(0, count);
  if (!photos.length) { target.innerHTML = ""; return; }
  target.innerHTML = photos.map((g, i) =>
    `<img src="${asset(g.src)}" alt="${escapeHtml(pick(g, "caption") || "")}"
      loading="lazy" data-i="${i}" style="cursor:zoom-in">`).join("");
  target.querySelectorAll("img").forEach(img => {
    img.addEventListener("click", () => {
      lbItems = photos.map(g => ({ src: asset(g.src), caption: pick(g, "caption") || "" }));
      openLightbox(Number(img.dataset.i));
    });
  });
}

/* ---------- Truffle & Curl chrome: header blur + scroll reveal ---------- */
document.addEventListener("DOMContentLoaded", () => {
  const header = document.querySelector(".site-header");
  if (header) {
    window.addEventListener("scroll", () => {
      header.classList.toggle("scrolled", window.scrollY > 20);
    }, { passive: true });
  }

  const observer = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.classList.add("visible");
        observer.unobserve(e.target);
      }
    });
  }, { threshold: 0.1 });

  document.querySelectorAll("section.block").forEach(s => {
    s.classList.add("reveal");
    observer.observe(s);
  });
});

/* (slide viewer for the original field guide was removed) */


/* ===== Hero slideshow: crossfade cover photos every 3 s ===== */
(function () {
  function initHeroSlideshow() {
    var imgs = document.querySelectorAll(".hero-full .hero-img");
    if (imgs.length < 2) return;
    imgs.forEach(function (img) { img.loading = "eager"; });
    var i = 0;
    setInterval(function () {
      imgs[i].classList.remove("is-active");
      i = (i + 1) % imgs.length;
      imgs[i].classList.add("is-active");
    }, 3000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initHeroSlideshow);
  else initHeroSlideshow();
})();
