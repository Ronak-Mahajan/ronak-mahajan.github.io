/* inst-latency.js (token inst-3): the latency figure, a crosshair with detents on the four
   measured values. Loaded by instrument.js only on pages with [data-latency]. */
export default function latency(ctx) {
  const { $, $$, textOf, fine, ro } = ctx;
  const root = document.documentElement;
  for (const fig of $$("[data-latency]")) {
    const plot = $(".lat-plot", fig), rows = plot ? $$(".timing", plot) : [], xh = plot && $(".xhair", plot);
    if (!xh || !rows.length || rows.some((r) => !$(".bar", r))) continue;   // not the §7.4 markup: leave it alone
    let k = -1;
    const label = (i) => textOf($(".label", rows[i]));
    const value = (i) => textOf($(".r", rows[i]) || rows[i].lastElementChild);
    plot.tabIndex = 0;
    plot.setAttribute("role", "slider");
    plot.setAttribute("aria-label", "Replay latency percentile");
    plot.setAttribute("aria-valuemin", "0");
    plot.setAttribute("aria-valuemax", String(rows.length - 1));
    plot.setAttribute("aria-valuenow", "0");
    plot.setAttribute("aria-valuetext", `${label(0)}, ${value(0)}`);
    // Bar ends relative to the plot, read once per size (never per pointer event).
    let edges = null;
    const edgesNow = () => { const l = plot.getBoundingClientRect().left; return rows.map((r) => $(".bar", r).getBoundingClientRect().right - l); };
    const edge = (i) => (edges ||= edgesNow())[i];
    new ResizeObserver(() => { edges = null; }).observe(plot);
    const set = (i, doCapture) => {
      i = Math.max(0, Math.min(rows.length - 1, i));
      k = i;
      rows.forEach((r, j) => r.classList.toggle("on", j === i));
      fig.classList.add("reading");
      xh.style.transform = `translateX(${Math.round(edge(i))}px)`;
      plot.setAttribute("aria-valuenow", String(i));
      plot.setAttribute("aria-valuetext", `${label(i)}, ${value(i)}`);
      if (doCapture) { const r = $(".r", rows[i]); if (r) ctx.capture(r); ctx.aim(ctx.center(rows[i]), true); }
    };
    let left = 0, lx = 0, lraf = 0;
    plot.addEventListener("pointerenter", () => { left = plot.getBoundingClientRect().left; edges = null; });
    plot.addEventListener("pointermove", (e) => {
      if (e.pointerType === "touch" || !fine.matches || !ro.sheet.hidden) return;
      lx = e.clientX;
      if (lraf) return;
      lraf = requestAnimationFrame(() => {
        lraf = 0;
        let best = 0, bd = Infinity;
        rows.forEach((r, i) => { const d = Math.abs(lx - left - edge(i)); if (d < bd) { bd = d; best = i; } });
        if (best !== k || !fig.classList.contains("reading") || ctx.cap !== $(".r", rows[best])) set(best, true);
      });
    }, { passive: true });
    plot.addEventListener("keydown", (e) => {
      const keys = { ArrowLeft: k - 1, ArrowDown: k - 1, ArrowRight: k + 1, ArrowUp: k + 1, Home: 0, End: rows.length - 1 };
      if (!(e.key in keys) || e.altKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      ctx.focusMode();
      set(k < 0 ? 0 : keys[e.key], true);
    });
    plot.addEventListener("focus", () => { if (!ctx.settled) return; ctx.focusMode(); set(k < 0 ? 0 : k, true); });
    const sync = (el) => {
      const i = el ? rows.findIndex((r) => r.contains(el)) : -1;
      if (i >= 0) { if (i !== k || !fig.classList.contains("reading")) set(i, false); }
      else { fig.classList.remove("reading"); rows.forEach((r) => r.classList.remove("on")); }
    };
    root.addEventListener("instrument:capture", (e) => sync(e.detail.el));
    sync(ctx.cap);
  }
}
