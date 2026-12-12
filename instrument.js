/* instrument.js (v2, token inst-3): the reading head, the caliper jaws and the dock.
   Every page is complete without this module; it only adds the instrument. Parts that only
   some pages carry are separate modules, fetched only where their markup exists:
     inst-latency.js   [data-latency]        the detented latency figure (home, hft-lob)
     inst-film.js      video[data-loop], video[data-film]   loop plates and film controls
     inst-callouts.js  .plate[data-callouts] plate callouts (aether)
     inst-calibrate.js html.calibrating     the home calibration, once per session

   API (also window.instrument for classic lab scripts):
     capture(el, {pin, announce})  read a .r (or the first .r inside a [data-capture])
     release()                     drop a pin; scroll mode resumes
     refresh()                     re-measure readings and re-print the dock (one per frame)
     step(dir)                     previous (-1) / next (+1) reading, brought to the datum
     scheme(next?)                 "light" | "dark"; with an argument, switch (exposed from the datum)
     ready                         Promise: calibration finished (or skipped)
     register(root)                add readings under root (a MutationObserver already does this)
     flash(el)                     the lab "this value just changed" mark (nothing under calm)
   Events on <html>: instrument:ready, instrument:capture {detail: {el}} (only when it changes). */

const V = "inst-3";
const root = document.documentElement;
const cls = root.classList;
const calmMQ = matchMedia("(prefers-reduced-motion: reduce)");
let calm = calmMQ.matches;
calmMQ.addEventListener?.("change", (e) => { calm = e.matches; cls.toggle("calm", calm); });
const fine = matchMedia("(hover: hover) and (pointer: fine)");
const wide = matchMedia("(min-width: 48rem)");
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
const pad = (n) => String(n).padStart(2, "0");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SNAP = "cubic-bezier(.2,.9,.1,1)", MECH = "cubic-bezier(.65,0,.1,1)";
const fire = (name, detail) => root.dispatchEvent(new CustomEvent(name, { detail }));
const norm = (s) => (s || "").replace(/[\s ]+/g, " ").trim();
let readyResolve;
const ready = new Promise((r) => (readyResolve = r));

/* ── Chrome: pages ship it as markup (§5.2); a page whose copy is missing or out of date
      gets the current one ─────────────────────────────────────────────────────────────── */
if (!$(".readout .ro-sheet") || !$(".head") || !$(".jaws")) {
  for (const old of $$(".head, .jaws, .readout")) old.remove();
  const t = document.createElement("template");
  t.innerHTML = `<div class="head" aria-hidden="true"><i class="head-line"></i><i class="head-ptr l"></i><i class="head-ptr r"></i></div><div class="jaws" aria-hidden="true"><i class="jaw l"></i><i class="jaw r"></i><i class="jaw-fill"></i></div><aside class="readout" aria-label="Instrument readout"><div class="ro-state" aria-hidden="true"><span class="ro-lamp"></span><span class="ro-label">Reading</span><span class="ro-n"></span></div><div class="ro-val" aria-hidden="true"><span class="ro-val-t"></span></div><div class="ro-txt" aria-hidden="true"><span class="ro-what"></span><span class="ro-win"></span></div><button class="ro-more" type="button" aria-expanded="false" aria-controls="ro-sheet">Full reading</button><div class="ro-step" role="group" aria-label="Readings on this page"><button type="button" data-step="-1" aria-label="Previous reading">←</button><button type="button" data-step="1" aria-label="Next reading">→</button></div><button class="ro-scheme" type="button" aria-pressed="false"><span data-s="light" aria-hidden="true">Paper</span><i aria-hidden="true"></i><span data-s="dark">Night</span><span class="visually-hidden"> display</span></button><div class="ro-sheet" id="ro-sheet" role="region" aria-label="Full reading" hidden><p class="ro-s-val"></p><p class="ro-s-what label"></p><p class="ro-s-win window"></p><p class="ro-s-lim limit"><span class="label ro-s-kind"></span> <span class="ro-s-limt"></span></p></div><span class="visually-hidden" aria-live="polite" data-ro-live></span></aside>`;
  document.body.append(t.content);
}
if (!$(".ro-s-n", $(".readout"))) {
  const n = document.createElement("p");
  n.className = "ro-s-n label";
  $(".readout .ro-sheet").prepend(n);
}
const main = $("main") || document.body;
const head = $(".head"), jaws = $(".jaws"), dock = $(".readout");
const ro = {
  label: $(".ro-label", dock), n: $(".ro-n", dock), val: $(".ro-val-t", dock), what: $(".ro-what", dock), win: $(".ro-win", dock),
  txt: $(".ro-txt", dock), more: $(".ro-more", dock), sheet: $(".ro-sheet", dock), live: $("[data-ro-live]", dock), schemeBtn: $(".ro-scheme", dock),
  sVal: $(".ro-s-val", dock), sWhat: $(".ro-s-what", dock), sWin: $(".ro-s-win", dock), sLim: $(".ro-s-lim", dock),
  sKind: $(".ro-s-kind", dock), sLimT: $(".ro-s-limt", dock), sN: $(".ro-s-n", dock),
};
cls.add("inst");
const calibrating = cls.contains("calibrating");
// Write a text node only when it changes (the scroll path re-prints often).
const setText = (n, t) => { if (n.textContent !== t) n.textContent = t; };
const setCls = (n, c, on) => { if (n.classList.contains(c) !== !!on) n.classList.toggle(c, !!on); };

/* ── Viewport and datum ─────────────────────────────────────────────────────────────── */
let vw = 0, vh = 0, datumY = 0, dockTop = 0;
function viewport() {
  vw = innerWidth; vh = innerHeight;
  datumY = Math.round(vh * (wide.matches ? 0.38 : 0.4));
  dockTop = vh - dock.offsetHeight;
  root.style.setProperty("--datum-y", datumY + "px");
}
viewport();

/* ── Registry: every reading's document-space box, measured in one batch ────────────── */
const known = new Set();
const stepBtns = $$("[data-step]", dock);
let list = [], byMid = [], dirty = true;
const eligible = (el) => el.isConnected && !el.closest("[inert], .readout") &&
  (el.checkVisibility ? el.checkVisibility({ visibilityProperty: true, opacityProperty: false }) : el.getClientRects().length > 0);
function register(scope = main) {
  const found = scope.matches?.(".r") ? [scope] : $$(".r", scope);
  for (const el of found) if (!el.closest(".readout")) known.add(el);
  dirty = true;
}
function measure() {
  dirty = false;
  const sy = scrollY, sx = scrollX;
  const items = [];
  for (const el of known) {
    if (!el.isConnected) { known.delete(el); continue; }
    if (!eligible(el)) continue;
    const r = el.getBoundingClientRect();
    if (!r.width && !r.height) continue;
    if (r.right < 1 || r.left > vw - 1) continue;
    const sc = el.closest(".table-scroll");
    if (sc) { const b = sc.getBoundingClientRect(); if (r.left < b.left - 1 || r.right > b.right + 1) continue; }
    items.push({ el, top: r.top + sy, bottom: r.bottom + sy, mid: (r.top + r.bottom) / 2 + sy, left: r.left + sx });
  }
  list = items.sort((a, b) => (a.el.compareDocumentPosition(b.el) & 4 ? -1 : 1));
  byMid = items.slice().sort((a, b) => a.mid - b.mid || a.left - b.left);
  // One reading (or none): the stepper has nowhere to go.
  const lone = items.length <= 1;
  for (const b of stepBtns) lone ? b.setAttribute("aria-disabled", "true") : b.removeAttribute("aria-disabled");
}
const fresh = () => { if (dirty) measure(); return list; };
register();

/* A reading that wraps (it should not: inline readings are nowrap) is read on its widest
   line box, never on the union of two lines of prose. A display figure is read on its glyphs:
   its line box is inset so the jaws do not stand on the rules around it. */
function boxOf(el) {
  const rs = el.getClientRects();
  let r = rs[0] || el.getBoundingClientRect();
  for (let i = 1; i < rs.length; i++) if (rs[i].width > r.width) r = rs[i];
  // Lining figures sit high in the line box: more room is taken below the baseline than above.
  const big = !!el.closest(".fig-lg"), it = big ? Math.round(r.height * 0.1) : 0, ib = big ? Math.round(r.height * 0.16) : 0;
  return { left: r.left, top: r.top + it, width: r.width, height: r.height - it - ib, bottom: r.bottom - ib };
}

/* ── One loop moves the head and the jaws: critically damped followers ─────────────────
   y += (target − y) · (1 − e^(−dt/τ)). The head: τ 68 ms free, 40 ms holding a reading.
   The jaws: τ 40 ms while scrolling (they never fall behind the dock), 56 ms for a discrete
   move (stepper, key, pointer), so the caliper visibly travels; seating from ±14 px is the
   same follower on the opening. Under calm everything jumps. The loop stops when every part
   is within 0.5 px. */
let y = datumY, ty = datumY, holding = false, raf = 0, last = 0;
let J = null, JT = null, jOn = false, jTau = 56, jPainted = "";
function paintHead() { head.style.transform = `translate3d(0,${Math.round(y * 2) / 2}px,0)`; }
function paintJaws() {
  const s = `${Math.round(J.x * 2) / 2}|${Math.round(J.y * 2) / 2}|${Math.round(J.w * 2) / 2}|${Math.round(J.h * 2) / 2}|${Math.round(J.o * 2) / 2}|${Math.round(J.g)}`;
  if (s === jPainted) return;
  jPainted = s;
  const [x, yy, w, h, o, g] = s.split("|");
  const st = jaws.style;
  st.setProperty("--x", x); st.setProperty("--y", yy); st.setProperty("--w", w); st.setProperty("--h", h); st.setProperty("--o", o); st.setProperty("--g", g);
}
function loop(now) {
  raf = 0;
  const dt = last ? Math.min(64, now - last) : 16;
  last = now;
  const tau = calm ? 0 : holding ? 40 : 68;
  const d = ty - y;
  y = !tau || Math.abs(d) < 0.5 ? ty : y + d * (1 - Math.exp(-dt / tau));
  paintHead();
  let moving = y !== ty;
  if (J && JT) {
    const k = calm ? 1 : 1 - Math.exp(-dt / jTau);
    for (const key of ["x", "y", "w", "h", "o", "g"]) {
      const dd = JT[key] - J[key];
      if (Math.abs(dd) < 0.5) J[key] = JT[key];
      else { J[key] += dd * k; moving = true; }
    }
    paintJaws();
  }
  if (moving && !document.hidden) raf = requestAnimationFrame(loop); else last = 0;
}
const kick = () => { if (!raf && !document.hidden) raf = requestAnimationFrame(loop); };
function aim(target, hold = false) {
  ty = Math.round(Math.max(0, Math.min(dockTop - 1, target)));
  holding = hold;
  if (y !== ty) kick();
}
function headTo(v) { y = ty = v; paintHead(); }
paintHead();

/* ── The jaws: transform-only, placed in document space so scrolling costs nothing ───── */
let jawEl = null;
function setJaws(el, seat) {
  const r = boxOf(el);
  // A display figure has air around it: the jaws stand 6 px off. A figure in a line of prose
  // has a word space: they stand in it (2 px), never on the neighbouring letters.
  const v = { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height, o: 0, g: el.closest(".fig, .fig-lg, .lab-big, .book-top, .market-bar, strong") ? 6 : 2 };
  const far = J && Math.abs(v.y - J.y) > Math.max(120, vh * 0.18);
  jTau = mode === "scroll" && !stepping ? 40 : 56;
  // Seat from ±14 px: place open (no travel), then close. Far away: open, jump, re-seat.
  if (!J || seat || far || !jOn || calm) J = { ...v, o: calm ? 0 : 14 };
  JT = v;
  jOn = true;
  jaws.classList.add("on");
  jawEl = el;
  edges();
  if (calm) { paintJaws(); } else kick();
}
function openJaws() {
  jOn = false; jawEl = null;
  jaws.classList.remove("on");
  if (J) { JT = { ...J, o: 14 }; kick(); }
}
// The jaws never stand cut by the window's edge or under the dock: off screen, they fade.
function edges() {
  if (!jawEl) return setCls(jaws, "off", false);
  const r = jawEl.getBoundingClientRect();
  setCls(jaws, "off", r.top < 0 || r.bottom > dockTop);
}

/* ── The dock ───────────────────────────────────────────────────────────────────────── */
let shown = null, shutterAnim = null, nextPut = null, settled = false, lastEl = null, lastPut = 0;
const textOf = (el) => norm(el.textContent);
// Case-sensitive tokens (units, percentiles, Rust types) keep their case inside caps labels.
const CASED = /(μg\/m³|µg\/m³|\bp\d+(?:\.\d+)?\b|\b[fi](?:32|64|128)\b|\bns\b|\bms\b|[μµ]s\b|\bmas\b|\bbp\b|\bkm\b|\bR²)/g;
function casedNodes(text) {
  const out = [];
  let at = 0;
  for (const m of text.matchAll(CASED)) {
    if (m.index > at) out.push(document.createTextNode(text.slice(at, m.index)));
    const s = document.createElement("span"); s.className = "nc"; s.textContent = m[0]; out.push(s);
    at = m.index + m[0].length;
  }
  if (at < text.length) out.push(document.createTextNode(text.slice(at)));
  return out;
}
const setCased = (n, t) => { if (n.textContent !== t) n.replaceChildren(...casedNodes(t)); };
// The value fits its column: CSS sizes it from the character count (--len) and the column width.
// A superior unit counts for less than a figure; a long worded unit drops below the figure
// as a legend and does not count at all.
function put(nodes) {
  const len = nodes.reduce((n, x) => {
    const t = x.textContent.trim().length;
    if (x.nodeType !== 1 || !x.classList.contains("unit")) return n + t;
    return x.classList.contains("legend") ? n : n + t * 0.42;
  }, 0);
  ro.val.style.setProperty("--len", Math.max(len, 1).toFixed(2));
  ro.val.replaceChildren(...nodes);
}
// "10.36 million messages per second" prints as the figure with its words as a legend; the
// word before a figure ("about", "roughly", an hour) stays with it, followed by a real space.
function dockNodes(el) {
  const nodes = Array.from(el.cloneNode(true).childNodes);
  const t = textOf(el);
  if (nodes.length !== 1 || nodes[0].nodeType !== 3 || t.length <= 12) return nodes;
  const m = /^(.*?)([−-]?\d[\d.,]*)\s+([^\d]+)$/.exec(t);
  if (!m) return nodes;
  const legend = document.createElement("span");
  legend.className = "unit legend";
  legend.textContent = m[3].trim();
  const out = [document.createTextNode(m[2]), legend];
  if (m[1].trim()) {
    const pre = document.createElement("span");
    pre.className = "unit pre";
    pre.textContent = m[1].trim();
    out.unshift(pre, document.createTextNode(" "));
  }
  return out;
}
// The shutter runs only when the instrument moves to another reading. The value and its
// window change in the same frame (never the old figure beside the new window). The same
// reading changing (a lab being scrubbed) or a burst of changes swaps at once.
function shutter(apply, instant) {
  nextPut = apply;
  const now = performance.now(), burst = now - lastPut < 250;
  lastPut = now;
  if (calm || !settled || instant || burst) { shutterAnim?.cancel(); shutterAnim = null; nextPut = null; apply(false); return; }
  if (shutterAnim?.out) return;                       // already leaving: it will print the latest
  shutterAnim?.cancel();
  const out = ro.val.animate([{ transform: "none", opacity: 1 }, { transform: "translateY(-30%)", opacity: 0 }], { duration: 90, easing: "linear", fill: "forwards" });
  out.out = true; shutterAnim = out;
  out.onfinish = () => {
    const f = nextPut; nextPut = null;
    f?.(true);
    shutterAnim = ro.val.animate([{ transform: "translateY(30%)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 90, easing: SNAP });
    out.cancel();
  };
}
// What kind of figure the dock is holding: a measured result, a lab setting or output, or an
// illustrative sample. The kind is the dock's first word, so a control value never reads as a result.
const kindOf = (el) => el.dataset.kind === "illustrative" ? "Illustrative" : el.closest(".bench, #project-lab, .lab, [data-lab]") ? "Lab" : "Reading";
let echoOn = false;
function hasMore(el) {
  // On a phone the window is never in the dock: the full reading always has more.
  return !!(el && (!wide.matches || el.dataset.lim || echoOn || ro.win.scrollHeight > ro.win.clientHeight + 1));
}
function syncMore() {
  const more = hasMore(shown);
  setCls(dock, "has-more", more);
  if (more) ro.more.removeAttribute("aria-disabled"); else ro.more.setAttribute("aria-disabled", "true");
}
let shownWhat = "";
function print(el, held = false) {
  const items = fresh();
  const i = items.findIndex((it) => it.el === el);
  const kind = kindOf(el);
  const label = held ? "Held" : kind === "Reading" ? "Reading" : "Lab";
  setText(ro.label, label);
  setText(ro.n, items.length ? `${i < 0 ? "––" : pad(i + 1)} / ${pad(items.length)}` : "");
  setText(ro.sN, `${label} ${ro.n.textContent}`.trim());
  setCls(dock, "reading", !held);
  setCls(dock, "held", held);
  setCls(dock, "lab", kind !== "Reading");
  const what = (kind === "Illustrative" ? "Illustrative · " : "") + (el.dataset.what || "");
  if (el === shown && what === shownWhat) return;
  const first = shown === null && lastEl === null, same = el === lastEl;
  shown = el; lastEl = el; shownWhat = what;
  const nodes = dockNodes(el);
  const lim = el.dataset.lim || "";
  const w = el.dataset.w || "";
  shutter((dip) => {
    put(nodes);
    setCased(ro.what, what);
    setText(ro.win, w);
    if (dip && !calm) ro.txt.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 90, easing: "linear" });
    setCls(dock, "has-lim", !!lim);
    echo();
    syncMore();
    // The sheet: the whole reading, unclamped.
    ro.sVal.replaceChildren(...el.cloneNode(true).childNodes);
    setCased(ro.sWhat, what);
    setText(ro.sWin, w);
    ro.sLim.hidden = !lim;
    setText(ro.sKind, el.dataset.limk ?? "Limit");
    ro.sKind.hidden = !ro.sKind.textContent;
    setText(ro.sLimT, lim);
  }, first || same);
}
/* Echo: when the captured figure and its window are both in view on the page, the dock does
   not print the window a second time (it keeps the value and what it is; the window is one
   press away in "Full reading"). Once the source scrolls away, the dock carries the window. */
const echoes = new WeakMap();
function echoable(el) {
  if (echoes.has(el)) return echoes.get(el);
  const w = norm(el.dataset.w);
  let ok = false;
  if (w) for (const host of [el.closest("p, li, dd, td, figcaption"), el.closest(".measure, .row, .case-measure, figure, .timing")]) {
    if (host && norm(host.textContent).includes(w)) { ok = true; break; }
  }
  echoes.set(el, ok);
  return ok;
}
function echo() {
  let on = false;
  if (shown && cap === shown && echoable(shown)) {
    const r = shown.getBoundingClientRect();
    on = r.top >= 0 && r.bottom <= dockTop;
  }
  if (on !== echoOn) { echoOn = on; setCls(dock, "echo", on); syncMore(); }
}
function announce(el) {
  const items = fresh();
  const i = items.findIndex((it) => it.el === el);
  // A figure is never announced bare: what it is (or its window), then its limit.
  const about = el.dataset.what || el.dataset.w || "";
  const kind = el.dataset.limk ?? "Limit";
  const lim = el.dataset.lim ? ` ${kind ? kind + ": " : ""}${el.dataset.lim}` : "";
  ro.live.textContent = `Reading ${i + 1} of ${items.length}. ${textOf(el)}.${about ? " " + about.replace(/\.$/, "") + "." : ""}${lim}`;
}
let sheetAt = 0;
// The sheet holds what it opened on: pointer captures wait until it closes (the button, Esc,
// a press outside the dock, or 40 px of scroll). While it is open the dock does not repeat it.
function openSheet() {
  ro.sheet.hidden = false; ro.more.setAttribute("aria-expanded", "true"); sheetAt = scrollY;
  dock.setAttribute("data-open", "");
  clearTimeout(leaveT); leaveT = 0; clearTimeout(dwellT);
  if (cap) pin = { el: cap, at: scrollY };
}
function closeSheet() { ro.sheet.hidden = true; ro.more.setAttribute("aria-expanded", "false"); dock.removeAttribute("data-open"); }
ro.more.addEventListener("click", () => {
  if (ro.sheet.hidden && ro.more.getAttribute("aria-disabled") === "true") return;
  ro.sheet.hidden ? openSheet() : closeSheet();
});
addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || ro.sheet.hidden) return;
  const inside = dock.contains(document.activeElement);
  closeSheet();
  if (inside) ro.more.focus();
});
addEventListener("pointerdown", (e) => { if (!ro.sheet.hidden && !dock.contains(e.target)) closeSheet(); }, { passive: true });

/* ── Capture ────────────────────────────────────────────────────────────────────────── */
let cap = null, mode = "scroll", pin = null, focusAt = 0, leaveT = 0, dwellT = 0, stepping = 0;
const readingIn = (t) => {
  const host = t?.closest?.(".r, [data-capture]");
  if (!host) return null;
  const el = host.matches(".r") ? host : $$(".r", host).find(eligible);
  return el && known.has(el) && eligible(el) ? el : null;
};
function capture(target, { pin: doPin = false, announce: say = false } = {}) {
  const el = target?.matches?.(".r") ? target : readingIn(target) || (target && $$(".r", target).find(eligible));
  if (!el) return;
  if (!known.has(el)) register(el);
  if (doPin) pin = { el, at: scrollY };
  // Already held, jaws closed, nothing to say: nothing to write.
  if (el === cap && jOn && shown === el && !dock.classList.contains("held")) { if (say) announce(el); return; }
  if (el !== cap || !jOn) setJaws(el, !jOn);
  const changed = el !== cap;
  cap = el;
  print(el);
  if (say) announce(el);
  if (changed) fire("instrument:capture", { el });
}
function hold() {
  if (!cap) return;
  openJaws();
  if (shown) print(shown, true);
  cap = null;
  echo();
  fire("instrument:capture", { el: null });
}
function release() { pin = null; soft = null; mode = "scroll"; aim(datumY); pick(); }
// A capture asked for by a page (a lab) holds until the visitor scrolls or points elsewhere;
// a re-measure on its own (content changed, a panel opened) does not take it away.
let soft = null;
function apiCapture(target, opts) { capture(target, opts); soft = cap; }
const center = (el) => { const r = el.getBoundingClientRect(); return (r.top + r.bottom) / 2; };

// Scroll mode: the reading nearest the datum within ±22% of the viewport, with 24 px of hysteresis.
function pick() {
  fresh();
  const sy = scrollY;
  if (sy < 40) {
    const rest = list.find((it) => it.el.hasAttribute("data-rest"));
    if (rest) return capture(rest.el);
  }
  const d = sy + datumY;
  let best = null, bd = Infinity, curD = Infinity;
  // ±22% of the window first; if nothing is there, ±40% before the instrument goes Held.
  for (const band of [vh * 0.22, vh * 0.4]) {
    let lo = 0, hi = byMid.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (byMid[m].mid < d - band) lo = m + 1; else hi = m; }
    for (let i = lo; i < byMid.length && byMid[i].mid <= d + band; i++) {
      const it = byMid[i];
      if (it.top < sy || it.bottom > sy + dockTop) continue;
      const dist = Math.abs(it.mid - d);
      if (dist < bd) { bd = dist; best = it; }
      if (it.el === cap) curD = dist;
    }
    if (best) break;
  }
  if (best && cap && best.el !== cap && curD - bd < 24) return;   // hysteresis: keep the current one
  if (best && best.el === cap && jOn) return;                      // unchanged: write nothing
  best ? capture(best.el) : hold();
}

/* ── Inputs: scroll, pointer, touch, keyboard, stepper ──────────────────────────────── */
let sraf = 0;
function onScroll() {
  sraf = 0;
  soft = null;
  if (!ro.sheet.hidden && Math.abs(scrollY - sheetAt) >= 40) closeSheet();
  if (!stepping && pin) {
    const r = pin.el.getBoundingClientRect();
    if (!(Math.abs(scrollY - pin.at) < 40 && r.bottom > 0 && r.top < dockTop)) pin = null;
  }
  if (!stepping && !pin && !(mode === "focus" && performance.now() - focusAt < 400)) {
    if (mode !== "scroll") { mode = "scroll"; clearTimeout(leaveT); }
    aim(datumY);
    pick();
  }
  edges();
  echo();
}
addEventListener("scroll", () => { if (!sraf && settled) sraf = requestAnimationFrame(onScroll); }, { passive: true });

// Pointer: one pass per frame. A reading is taken only after the pointer rests on it for a
// moment (or crosses it slowly), so figures crossed on the way somewhere are not captured.
// The dock is a hold zone: entering it freezes the current reading for "Full reading", the
// stepper and the scheme switch; only scrolling, keys or the pointer's return change it.
let px = -1, py = -1, ptrCap = null, pev = null, praf = 0, lastMove = 0, speed = 0, cand = null;
const DWELL = 120;
function backToScroll() { leaveT = 0; if (!ro.sheet.hidden) return; mode = "scroll"; ptrCap = null; pin = null; aim(datumY); pick(); }
function onPointer() {
  praf = 0;
  const e = pev;
  if (!e || !ro.sheet.hidden) return;
  const t = e.target;
  if (dock.contains(t)) return;
  if (!main.contains(t)) {
    if (mode === "pointer" && !leaveT) leaveT = setTimeout(backToScroll, 400);
    return;
  }
  if (mode === "hold") { clearTimeout(leaveT); leaveT = 0; }
  mode = "pointer"; pin = null;
  if (t.closest("[data-latency] .lat-plot")) { clearTimeout(dwellT); clearTimeout(leaveT); leaveT = 0; aim(py); return; }   // that figure's crosshair decides
  const el = readingIn(t);
  if (el) {
    clearTimeout(leaveT); leaveT = 0;
    if (el === cap) { clearTimeout(dwellT); cand = null; ptrCap = el; aim(center(el), true); return; }
    aim(py);
    if (cand === el) return;
    cand = el; clearTimeout(dwellT);
    const take = () => { if (cand !== el || !ro.sheet.hidden || mode !== "pointer") return; cand = null; ptrCap = el; capture(el); aim(center(el), true); };
    if (speed < 0.25) take(); else dwellT = setTimeout(take, DWELL);
  } else {
    cand = null; clearTimeout(dwellT);
    aim(py);
    if (ptrCap && !leaveT) leaveT = setTimeout(() => { leaveT = 0; ptrCap = null; if (mode === "pointer") pick(); }, 400);
  }
}
addEventListener("pointermove", (e) => {
  if (e.pointerType === "touch" || !fine.matches || !settled) return;
  if (e.clientX === px && e.clientY === py) return;       // a replayed position after layout, not a movement
  const now = e.timeStamp || performance.now();
  if (px >= 0) { const dt = Math.max(1, now - lastMove); speed = speed * 0.5 + 0.5 * (Math.hypot(e.clientX - px, e.clientY - py) / dt); }
  lastMove = now;
  px = e.clientX; py = e.clientY; pev = e;
  if (!praf) praf = requestAnimationFrame(onPointer);
}, { passive: true });
document.addEventListener("mouseleave", () => { clearTimeout(dwellT); if (mode === "pointer" && ro.sheet.hidden) backToScroll(); });
dock.addEventListener("pointerenter", (e) => {
  if (e.pointerType === "touch" || !settled) return;
  clearTimeout(leaveT); leaveT = 0; clearTimeout(dwellT); cand = null;
  if (cap) pin = { el: cap, at: scrollY };
  if (mode === "pointer" || mode === "focus") mode = "hold";
});
dock.addEventListener("pointerleave", (e) => {
  if (e.pointerType === "touch" || mode !== "hold" || !ro.sheet.hidden) return;
  clearTimeout(leaveT); leaveT = setTimeout(() => { if (mode === "hold") backToScroll(); }, 400);
});
ro.more.addEventListener("pointerdown", () => { if (cap) pin = { el: cap, at: scrollY }; });

let down = null;
addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") down = { x: e.clientX, y: e.clientY }; }, { passive: true });
addEventListener("pointerup", (e) => {
  if (!down || e.pointerType === "mouse") return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  down = null;
  if (moved > 10 || !settled || e.target.closest?.("a, button, input, select, label, summary, textarea, .readout")) return;
  const el = readingIn(e.target);
  if (!el) return;
  mode = "scroll";
  capture(el, { pin: true });
}, { passive: true });

function describedReading(t) {
  const ids = (t.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean);
  for (const id of ids) {
    const n = id && document.getElementById(id);
    const el = n && (n.matches(".r") ? n : $(".r", n));
    if (el && eligible(el)) return el;
  }
  if (t.id) for (const o of $$("output[for]")) {
    if (!o.htmlFor.contains(t.id)) continue;
    const el = o.matches(".r") ? o : $(".r", o) || o.closest(".r");
    if (el && eligible(el)) return el;
  }
  return null;
}
addEventListener("focusin", (e) => {
  const t = e.target;
  if (!(t instanceof Element) || t.closest(".readout") || !settled) return;
  const el = (t.closest("[data-capture]") && readingIn(t)) || describedReading(t);
  if (!el) return;
  mode = "focus"; focusAt = performance.now(); pin = null;
  capture(el);
  requestAnimationFrame(() => aim(center(el), true));
});

// Bring a reading to the datum, capture and pin it, and say it (the stepper and the tape).
function bring(it, say = true) {
  const max = document.documentElement.scrollHeight - vh;
  const top = Math.max(0, Math.min(max, Math.round(it.mid - datumY)));
  mode = "scroll";
  clearTimeout(stepping);
  if (Math.abs(it.mid - scrollY - datumY) <= vh * 0.1) {
    // Already at the datum (a neighbour on the same line): no vertical jolt for a sideways step.
    stepping = 0;
    capture(it.el, { pin: true, announce: say });
    aim(center(it.el), true);
    return;
  }
  const done = () => { clearTimeout(stepping); stepping = 0; if (pin) pin.at = scrollY; removeEventListener("scrollend", done); edges(); echo(); };
  stepping = setTimeout(done, calm ? 50 : 900);
  if (!calm && "onscrollend" in window && Math.abs(top - scrollY) > 1) addEventListener("scrollend", done);
  scrollTo({ top, behavior: calm ? "instant" : "smooth" });
  capture(it.el, { pin: true, announce: say });
  pin.at = top;
  aim(datumY);
}
function step(dir) {
  const items = fresh();
  if (items.length < 2 && cap) return;
  if (!items.length) return;
  let i = cap ? items.findIndex((it) => it.el === cap) : -1;
  if (i < 0) {
    // Nothing held: the first reading below the datum, or the last one above it.
    const d = scrollY + datumY;
    const below = items.findIndex((it) => it.mid > d + 2);
    i = dir > 0 ? (below < 0 ? items.length - 1 : below - 1) : (below < 0 ? items.length : below);
  }
  bring(items[(i + dir + items.length) % items.length]);
}
for (const b of stepBtns) b.addEventListener("click", () => { if (b.getAttribute("aria-disabled") !== "true") step(Number(b.dataset.step)); });
// The tape (home): every reading on the page as a link. With the instrument on, a link brings its
// reading to the datum like the stepper; the entry for the captured reading is marked.
const tape = $$(".tape-list a[href^='#']");
document.addEventListener("click", (e) => {
  const a = e.target.closest?.(".tape-list a[href^='#']");
  if (!a || !settled || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const el = document.getElementById(decodeURIComponent(a.hash.slice(1)));
  const it = el && fresh().find((x) => x.el === el);
  if (!it) return;                                   // hidden by a filter: the browser's own jump
  e.preventDefault();
  bring(it);
});
if (tape.length) root.addEventListener("instrument:capture", (e) => {
  const id = e.detail.el?.id;
  for (const a of tape) a.classList.toggle("on", !!id && a.hash === "#" + id);
});
// A #fragment reached on this page (a link, the back button): its reading is held there.
addEventListener("hashchange", () => {
  const el = fragmentReading();
  if (!el || !settled) return;
  const it = fresh().find((x) => x.el === el);
  if (it) { mode = "scroll"; capture(el, { pin: true }); aim(center(el), true); }
});

/* ── Scheme: Paper or Night, exposed outward from the datum line ─────────────────────── */
const sysDark = matchMedia("(prefers-color-scheme: dark)");
const current = () => root.dataset.scheme || (sysDark.matches ? "dark" : "light");
function syncScheme() {
  const s = current();
  ro.schemeBtn.setAttribute("aria-pressed", String(s === "dark"));
  for (const m of $$('meta[name="theme-color"]')) m.content = s === "dark" ? "#0b0c0e" : "#f4f1ea";
}
function scheme(next) {
  const cur = current();
  if (!next || next === cur) return cur;
  const apply = () => {
    const sys = sysDark.matches ? "dark" : "light";
    try { next === sys ? localStorage.removeItem("scheme") : localStorage.setItem("scheme", next); } catch {}
    if (next === sys) delete root.dataset.scheme; else root.dataset.scheme = next;
    syncScheme();
  };
  if (document.startViewTransition && !calm && !document.hidden) {
    cls.add("scheme-vt");
    const vt = document.startViewTransition(apply);
    vt.finished.finally(() => cls.remove("scheme-vt"));
  } else apply();
  return next;
}
ro.schemeBtn.addEventListener("click", () => scheme(current() === "dark" ? "light" : "dark"));
sysDark.addEventListener?.("change", syncScheme);
syncScheme();

/* ── Keeping the registry true: resizes, mutations, panels, details ─────────────────── */
let rraf = 0;
function refresh() {
  dirty = true;
  if (rraf) return;
  rraf = requestAnimationFrame(() => {
    rraf = 0;
    measure();
    if (cap && !eligible(cap)) { cap = null; openJaws(); }
    if (!settled) return;
    if (cap) {
      const s = shown; shown = null;
      print(cap);
      if (s === cap && jOn) setJaws(cap, false);
    }
    if (mode === "scroll" && !pin && !(soft && soft === cap)) pick();
    echo();
  });
}
let lastW = innerWidth, lastH = innerHeight, rt = 0;
addEventListener("resize", () => {
  const w = innerWidth, h = innerHeight;
  if (w === lastW && Math.abs(h - lastH) < 120) return;   // a mobile URL bar, not a resize
  lastW = w; lastH = h;
  clearTimeout(rt);
  rt = setTimeout(() => { viewport(); if (mode === "scroll") aim(datumY); refresh(); }, 150);
}, { passive: true });
let ro2t = 0;
new ResizeObserver(() => { clearTimeout(ro2t); ro2t = setTimeout(refresh, 150); }).observe(main);
new MutationObserver((recs) => {
  for (const m of recs) for (const n of m.addedNodes) if (n.nodeType === 1 && (n.matches(".r") || n.querySelector(".r"))) register(n);
  refresh();
}).observe(main, { childList: true, subtree: true, characterData: true });
for (const ev of ["change", "toggle"]) document.addEventListener(ev, refresh, true);
document.addEventListener("scroll", (e) => { if (e.target !== document && e.target.closest?.(".table-scroll")) refresh(); }, { capture: true, passive: true });
document.addEventListener("visibilitychange", () => { if (!document.hidden) kick(); });
addEventListener("pageshow", (e) => { if (e.persisted) { cls.add("inst"); viewport(); refresh(); } });

/* ── Ink: section rules draw once; figures with [data-ink-scan] ink under a sweep ───────── */
const ruleIO = new IntersectionObserver((es) => {
  for (const e of es) if (e.isIntersecting) { e.target.classList.add("inked"); ruleIO.unobserve(e.target); }
}, { rootMargin: "0px 0px -10% 0px" });
const scanIO = new IntersectionObserver((es) => {
  for (const e of es) {
    if (!e.isIntersecting) continue;
    scanIO.unobserve(e.target);
    inkScan(e.target);
  }
}, { threshold: 0.4 });
function inkScan(fig) {
  if (calm) { fig.classList.add("inked"); return; }
  const box = fig.getBoundingClientRect();
  let line = $(":scope > .ink-line", fig);
  if (!line) { line = document.createElement("i"); line.className = "ink-line"; line.setAttribute("aria-hidden", "true"); fig.append(line); }
  const marks = $$(".bar, .ink", fig);
  for (const m of marks) {
    const r = m.getBoundingClientRect();
    m.style.transitionDelay = Math.round(((r.right - box.left) / box.width) * 360) + "ms";
  }
  fig.style.setProperty("--sweep", Math.round(box.width) + "px");
  fig.classList.add("inking", "inked");
  setTimeout(() => { fig.classList.remove("inking"); for (const m of marks) m.style.transitionDelay = ""; }, 700);
}
ready.then(() => { $$(".sec-rule").forEach((r) => ruleIO.observe(r)); $$("[data-ink-scan]").forEach((f) => scanIO.observe(f)); });

/* ── Flash: a lab value that just changed shows the accent for 180 ms ──────────────── */
function flash(el) {
  if (!el || calm) return;
  el.classList.remove("flash");
  el.offsetWidth;
  el.classList.add("flash");
  el.addEventListener("animationend", () => el.classList.remove("flash"), { once: true });
}

/* ── Start: calibration on a fresh arrival at home, otherwise seat on the rest reading ─ */
const fontsIn = () => Promise.race([
  document.fonts ? Promise.all(["400 1em Paper", "italic 400 1em Paper", "300 1em Gauge", "400 1em Gauge"].map((f) => document.fonts.load(f))) : Promise.resolve(),
  sleep(Math.max(0, 450 - performance.now())),
]).catch(() => {});
function finish() {
  settled = true;
  cls.remove("calibrating");
  cls.add("settled");
  try { sessionStorage.setItem("calibrated", "1"); } catch {}
  readyResolve();
  fire("instrument:ready");
}
function idle() {
  // A page with no readings (404): the dock says so and the stepper rests.
  if (fresh().length) return false;
  ro.label.textContent = "Held"; ro.win.textContent = "no reading"; ro.n.textContent = "";
  dock.classList.add("held");
  for (const b of stepBtns) b.setAttribute("aria-disabled", "true");
  return true;
}
// The first reading inside a #fragment target (or the home row a project page morphed back
// into), if it is on screen.
function fragmentReading() {
  const id = root.dataset.arrive || decodeURIComponent(location.hash.slice(1));
  const t = id && document.getElementById(id);
  if (!t) return null;
  return t.matches(".r") ? t : $$(".r", t).find(eligible) || null;
}
function arrival() {
  const el = fragmentReading();
  delete root.dataset.arrive;
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return r.bottom > 0 && r.top < dockTop ? el : null;
}
// Print the first reading before the instrument settles, so a page revealed by a transition
// (or reached through a #fragment) never shows an empty or wrong dock.
if (!calibrating) {
  const rest = $(".r[data-rest]");
  const early = fragmentReading() || (scrollY < 40 && rest && eligible(rest) ? rest : null);
  if (early) print(early);
  else if (!$(".ro-val-t", dock).firstChild) { setText(ro.label, "Held"); dock.classList.add("held"); }
}
function seat() {
  const a = arrival();
  if (a) { shown = lastEl = null; capture(a, { pin: true }); aim(center(a), true); }
  else pick();
}
async function start() {
  await fontsIn();
  measure();
  if (cls.contains("vt-in")) {
    await new Promise((r) => { const mo = new MutationObserver(() => { if (!cls.contains("vt-in")) { mo.disconnect(); r(); } }); mo.observe(root, { attributes: true, attributeFilter: ["class"] }); setTimeout(r, 1500); });
  }
  finish();
  if (!idle()) seat();
}

/* ── The parts only some pages carry, fetched where their markup is ────────────────── */
const ctx = {
  $, $$, SNAP, MECH, fine, ready, head, dock, ro, textOf, sleep,
  get calm() { return calm; }, get settled() { return settled; }, get cap() { return cap; },
  get list() { return list; }, get dockTop() { return dockTop; }, get datumY() { return datumY; },
  capture, aim, center, measure, finish, idle, pick, headTo, fontsIn,
  focusMode() { mode = "focus"; focusAt = performance.now(); },
};
const part = (sel, file) => { if ($(sel)) import(`./${file}?v=${V}`).then((m) => m.default(ctx)).catch(() => {}); };
part("[data-latency]", "inst-latency.js");
part("video[data-loop], video[data-film]", "inst-film.js");
part(".plate[data-callouts]", "inst-callouts.js");
if (calibrating && !calm) import(`./inst-calibrate.js?v=${V}`).then((m) => m.default(ctx)).catch(() => { cls.remove("calibrating"); start(); });
else start();

const api = { capture: apiCapture, release, refresh, step, scheme, ready, register, flash };
window.instrument = api;
export { apiCapture as capture, release, refresh, step, scheme, ready, register, flash };
