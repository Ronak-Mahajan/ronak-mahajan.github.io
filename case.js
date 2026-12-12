/* case.js — the module every project page loads (v2, token inst-3). Importing instrument.js
   starts the reading head, the jaws and the dock; this file adds two small things of its own,
   both enhancements (every page is complete without them):
     1. ink scans for figures a lab injects after the instrument has started (the instrument
        only observes the figures present at its start);
     2. page to page: going anywhere that has no partner for the head's figure, it is left
        unnamed so it never vanishes ahead of the reveal. */
import { ready } from "./instrument.js?v=inst-3";

const root = document.documentElement;
const calm = () => root.classList.contains("calm");

/* 1. Ink scans inside a lab: same verb as the instrument's (a 1px vermilion line sweeps L→R in
   --t3, each mark inks as the line passes its right end), started once the figure is 40% in view. */
function inkScan(fig) {
  if (calm()) { fig.classList.add("inked"); return; }
  const box = fig.getBoundingClientRect();
  let line = fig.querySelector(":scope > .ink-line");
  if (!line) { line = document.createElement("i"); line.className = "ink-line"; line.setAttribute("aria-hidden", "true"); fig.append(line); }
  const marks = Array.from(fig.querySelectorAll(".bar, .ink"));
  for (const m of marks) {
    const r = m.getBoundingClientRect();
    m.style.transitionDelay = Math.round(((r.right - box.left) / box.width) * 360) + "ms";
  }
  fig.style.setProperty("--sweep", Math.round(box.width) + "px");
  fig.classList.add("inking", "inked");
  setTimeout(() => { fig.classList.remove("inking"); for (const m of marks) m.style.transitionDelay = ""; }, 700);
}
const scanIO = new IntersectionObserver((es) => {
  for (const e of es) if (e.isIntersecting) { scanIO.unobserve(e.target); inkScan(e.target); }
}, { threshold: 0.4 });
const watchLab = () => {
  const lab = document.getElementById("project-lab");
  if (!lab) return;
  ready.then(() => lab.querySelectorAll("[data-ink-scan]:not(.inked)").forEach((f) => scanIO.observe(f)));
};
// Deferred lab scripts have run by DOMContentLoaded.
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", watchLab, { once: true });
else watchLab();

/* 2. Page to page. boot.js names the home row that matches this page when the home page is
   the destination without a #fragment (or with this row's own): the head figure travels back
   into the row. Every other destination has no partner for it: leave it unnamed. */
const here = (location.pathname.match(/([\w-]+)\.html$/) || [])[1] || "";
addEventListener("pageswap", (e) => {
  root.classList.remove("vt-case");
  if (!e.viewTransition) return;
  let to;
  try { to = new URL(e.activation?.entry?.url || ""); } catch (err) { to = null; }
  if (!to) return;
  const home = to.origin === location.origin && /\/(index\.html)?$/.test(to.pathname);
  if (home && (!to.hash || to.hash === "#" + here)) return;
  root.classList.add("vt-case");
});
addEventListener("pageshow", (e) => { if (e.persisted) root.classList.remove("vt-case"); });

/* 3. A heavy plate (the neural dashboard, 414 kB) is fetched only when it comes near the
   screen; the markup carries a <noscript> copy for a page without JavaScript. */
const lazy = Array.from(document.querySelectorAll("img[data-src]"));
if (lazy.length) {
  const io = new IntersectionObserver((es) => {
    for (const e of es) if (e.isIntersecting) { io.unobserve(e.target); e.target.src = e.target.dataset.src; }
  }, { rootMargin: "300px 0px" });
  lazy.forEach((img) => io.observe(img));
}
