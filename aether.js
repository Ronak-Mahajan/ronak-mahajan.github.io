/* aether.js (v2): the Aether Engine page only. The shared instrument does the reading.
   1. "Can the GPU see one meter?": the live site's logic, ported unchanged from site.js;
      the page only adds what the instrument needs after each change (re-measure, flash, capture).
   2. The two films: nothing downloads before a press (preload="none"); a film that leaves
      the screen, or a hidden tab, pauses, and nothing ever starts by itself.
   Everything here is an enhancement: the page is complete without it. */
import { capture, flash, refresh } from "./instrument.js?v=inst-3";

/* ── 1. The precision lab (byte-for-byte the site.js block) ────────────────────────── */
const distanceControl = document.querySelector("[data-distance]");
if (distanceControl) {
  const figure = document.querySelector("[data-precision-figure]");
  const scrub = document.querySelector("[data-distance-scrub]");
  const meter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 14 });
  const updatePrecision = () => {
    const origin = Number(distanceControl.value);
    const point = origin + 1;
    const worldGap = Math.fround(point) - Math.fround(origin);
    const localGap = Math.fround(point - origin);
    const spacing = 2 ** (Math.floor(Math.log2(origin)) - 23);
    document.querySelector("[data-world]").textContent = meter.format(worldGap) + " m";
    document.querySelector("[data-relative]").textContent = meter.format(localGap) + " m";
    document.querySelector("[data-spacing]").textContent = "At " + distanceControl.selectedOptions[0].text +
      ", adjacent 32-bit positions are " + meter.format(spacing) + " meters apart.";
    if (figure) {
      scrub.value = distanceControl.selectedIndex;
      scrub.setAttribute("aria-valuetext", distanceControl.selectedOptions[0].text);
      figure.classList.toggle("points-merged", worldGap === 0);
    }
  };
  distanceControl.hidden = false;
  document.querySelector("[data-distance-label]").hidden = false;
  distanceControl.addEventListener("change", updatePrecision);
  if (figure) {
    figure.hidden = false;
    distanceControl.hidden = true;
    document.querySelector("[data-distance-label]").hidden = true;
    scrub.addEventListener("input", () => {
      distanceControl.selectedIndex = Number(scrub.value);
      updatePrecision();
    });
  }
  updatePrecision();

  /* The instrument's part. These listeners are registered after the lab's own, so they run
     after it and read what it just printed: re-measure, flash what changed, read it. */
  const world = document.querySelector("[data-world]");
  const relative = document.querySelector("[data-relative]");
  const point = figure && figure.querySelector("[data-world-point]");
  const sync = () => {
    world.value = world.textContent.replace(/[^\d.]/g, "");
    relative.value = relative.textContent.replace(/[^\d.]/g, "");
  };
  sync();
  let last = world.textContent;
  const after = () => {
    sync();
    refresh();
    if (world.textContent !== last) { flash(world); if (point) flash(point); }
    last = world.textContent;
    capture(world);
  };
  distanceControl.addEventListener("change", after);
  if (scrub) scrub.addEventListener("input", after);
}

/* A callout whose label would sit on a neighbour's opens upward instead (data-up). */
for (const li of document.querySelectorAll(".callout[data-up]")) li.classList.add("cy-t");

/* ── 2. Films: wanted, not pushed ─────────────────────────────────────────────────── */
for (const video of document.querySelectorAll(".plate-film video, .plate-g2m video")) {
  const plate = video.closest(".plate");
  const mark = () => plate.classList.toggle("is-playing", !video.paused);
  for (const t of ["play", "pause", "ended"]) video.addEventListener(t, mark);
  new IntersectionObserver(([e]) => { if (e.intersectionRatio < 0.1 && !video.paused) video.pause(); }, { threshold: [0, 0.1] }).observe(video);
  document.addEventListener("visibilitychange", () => { if (document.hidden && !video.paused) video.pause(); });
}

/* ── 3. The shadow plate (Fig. 3, 285 kB) is fetched only when it comes near the screen, as on
   the case pages; the markup carries a <noscript> copy for a page without JavaScript. ─── */
const lazy = Array.from(document.querySelectorAll("img[data-src]"));
if (lazy.length) {
  const io = new IntersectionObserver((es) => {
    for (const e of es) if (e.isIntersecting) { io.unobserve(e.target); e.target.src = e.target.dataset.src; }
  }, { rootMargin: "300px 0px" });
  lazy.forEach((img) => io.observe(img));
}
