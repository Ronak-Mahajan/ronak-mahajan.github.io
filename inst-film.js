/* inst-film.js (token inst-3): every film shares one control grammar in its plate head
   ("○ Play · Captions · Full screen"), toggles keep a fixed name and report aria-pressed, and
   nothing plays unseen. Loaded by instrument.js only where video[data-loop] or
   video[data-film] exists.
   Loop plates (home Fig. 1): nothing downloads before the visitor shows intent; the loop that
   starts by itself is always the compact file; the full-resolution file is fetched only on an
   explicit press of Play or Full screen. Films (aether): a seek slider with the time. */
export default function film(ctx) {
  const { $, $$, ready } = ctx;
  const fmt = (s) => { s = Math.max(0, Math.floor(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

  function controls(v, { loopName } = {}) {
    const plate = v.closest(".plate"), frame = v.closest(".plate-frame"), headEl = plate && $(".plate-head", plate);
    if (!frame || !headEl) return null;
    const bar = document.createElement("div");
    bar.className = "film-ctl";
    const mk = (text, pressed) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "film-btn"; b.textContent = text;
      if (pressed != null) b.setAttribute("aria-pressed", String(pressed));
      bar.append(b);
      return b;
    };
    const play = mk(loopName || "Play", false);
    const track = v.textTracks && v.textTracks[0];
    const cc = track ? mk("Captions", false) : null;
    const full = v.requestFullscreen ? mk("Full screen") : null;
    headEl.append(bar);
    const sync = () => play.setAttribute("aria-pressed", String(!v.paused));
    for (const ev of ["play", "pause", "ended"]) v.addEventListener(ev, sync);
    if (cc) cc.addEventListener("click", () => { const on = track.mode !== "showing"; track.mode = on ? "showing" : "hidden"; cc.setAttribute("aria-pressed", String(on)); });
    if (full) document.addEventListener("fullscreenchange", () => { v.controls = document.fullscreenElement === v; });
    sync();
    return { plate, frame, play, full, sync };
  }

  /* ── Loop plates ─────────────────────────────────────────────────────────────────── */
  const loaded = new Promise((r) => (document.readyState === "complete" ? r() : addEventListener("load", r, { once: true })));
  // Intent: a scroll, a wheel, a touch, a scrolling key, or the pointer really moving. Tabbing
  // to the skip link is not intent; a pointermove replayed at load is not either.
  const SCROLL_KEYS = new Set(["PageDown", "PageUp", "ArrowDown", "ArrowUp", "End", "Home", " ", "Spacebar"]);
  const intent = new Promise((r) => {
    let x0 = null;
    const go = (e) => {
      if (e.type === "pointermove") { if (!x0) { x0 = [e.clientX, e.clientY]; return; } if (Math.hypot(e.clientX - x0[0], e.clientY - x0[1]) < 8) return; }
      if (e.type === "keydown" && !SCROLL_KEYS.has(e.key)) return;
      for (const ev of evs) removeEventListener(ev, go, true); r();
    };
    const evs = ["scroll", "wheel", "keydown", "touchstart", "pointermove"];
    for (const ev of evs) addEventListener(ev, go, { capture: true, passive: true });
  });
  for (const v of $$("video[data-loop]")) {
    const old = $(".plate-toggle", v.closest(".plate-frame") || v.parentElement);
    const sources = $$("source", v);
    // The compact file (no media condition) is the only source until a press asks for more.
    const compact = sources.find((s) => /compact/.test(s.getAttribute("src") || "")) || sources[0];
    const hd = sources.find((s) => s !== compact);
    const hdSrc = hd && hd.getAttribute("src");
    const hdMedia = compact && compact.getAttribute("media");
    if (compact) compact.removeAttribute("media");
    if (hd) hd.remove();
    const wantsHd = () => hdSrc && !(hdMedia && matchMedia(hdMedia).matches);
    let upgraded = false;
    const upgrade = () => {
      if (upgraded || !wantsHd()) return;
      upgraded = true;
      const t = v.currentTime, playing = !v.paused;
      compact.setAttribute("src", hdSrc);
      v.load();
      if (t) v.addEventListener("loadedmetadata", () => { v.currentTime = t; }, { once: true });
      if (playing) v.play().catch(() => {});
    };
    v.removeAttribute("controls");
    const c = controls(v, { loopName: old ? old.textContent.replace(/^(Pause|Play)/, "Play").trim() || "Play the loop" : "Play the loop" });
    old?.remove();
    if (!c) continue;
    let userPaused = false, armed = false, ratio = 0;
    const conn = navigator.connection;
    const allowed = () => !ctx.calm && !conn?.saveData && !/(^|-)2g$/.test(conn?.effectiveType || "");
    const check = () => {
      if ((ratio < 0.1 || document.hidden) && !v.paused && !document.fullscreenElement) { v.pause(); return; }
      if (armed && allowed() && !userPaused && ratio >= 0.5 && !document.hidden && v.paused) v.play().catch(() => {});
    };
    c.play.addEventListener("click", () => {
      if (v.paused) { userPaused = false; armed = true; upgrade(); v.play().catch(() => {}); }
      else { userPaused = true; v.pause(); }
    });
    c.full?.addEventListener("click", () => { upgrade(); v.requestFullscreen().then(() => v.play().catch(() => {})).catch(() => {}); });
    new IntersectionObserver(([e]) => { ratio = e.intersectionRatio; check(); }, { threshold: [0, 0.1, 0.5] }).observe(v);
    document.addEventListener("visibilitychange", check);
    Promise.all([ready, loaded, intent]).then(() => setTimeout(() => { armed = true; check(); }, 600));
  }

  /* ── Films (aether): the plate's own controls replace the browser's bar ───────────── */
  for (const v of $$("video[data-film]")) {
    v.removeAttribute("controls");
    const c = controls(v);
    if (!c) continue;
    const toggle = () => (v.paused ? v.play().catch(() => {}) : v.pause());
    c.play.addEventListener("click", toggle);
    v.addEventListener("click", toggle);
    c.full?.addEventListener("click", () => { v.requestFullscreen().catch(() => {}); });
    // Seek: a real slider under the plate (keyboard: arrows 1 s, Page keys 10 s, Home, End).
    const row = document.createElement("div");
    row.className = c.frame.parentElement.classList.contains("film-band") ? "film-seek wrap" : "film-seek";
    const range = document.createElement("input");
    range.type = "range"; range.min = "0"; range.step = "1"; range.value = "0";
    range.setAttribute("aria-label", "Seek");
    const time = document.createElement("span");
    time.className = "film-time"; time.setAttribute("aria-hidden", "true");
    row.append(range, time);
    c.frame.after(row);
    let dragging = false, fr = 0;
    const paint = () => {
      const d = v.duration || 0, t = v.currentTime || 0;
      if (d && range.max !== String(Math.floor(d))) range.max = String(Math.floor(d));
      if (!dragging) range.value = String(Math.floor(t));
      const text = `${fmt(t)} of ${fmt(d)}`;
      range.setAttribute("aria-valuetext", d ? text : "0:00");
      time.textContent = d ? `${fmt(t)} / ${fmt(d)}` : "0:00";
      range.style.setProperty("--p", d ? (t / d).toFixed(4) : "0");
    };
    const tick = () => { fr = 0; paint(); if (!v.paused && !document.hidden) fr = requestAnimationFrame(tick); };
    for (const ev of ["play", "pause", "ended", "seeked", "loadedmetadata", "durationchange"]) v.addEventListener(ev, () => { if (!fr) fr = requestAnimationFrame(tick); });
    range.addEventListener("input", () => {
      dragging = true;
      if (v.preload === "none" && v.readyState === 0) v.preload = "metadata";
      v.currentTime = Number(range.value);
      paint();
    });
    range.addEventListener("change", () => { dragging = false; });
    // The duration is known without downloading the film only once the visitor reaches for it.
    range.addEventListener("focus", () => { if (v.readyState === 0) { v.preload = "metadata"; v.load(); } }, { once: true });
    range.addEventListener("pointerdown", () => { if (v.readyState === 0) { v.preload = "metadata"; v.load(); } }, { once: true });
    paint();
  }
}
