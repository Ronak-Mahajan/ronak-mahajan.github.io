/* inst-calibrate.js (token inst-3): the home calibration, once per session.
   Two carriages. The hairline leaves the header and travels to the foot of the name (--t4),
   which fills from outline to ink exactly under it (a solid copy is unclipped in step, on the
   compositor); then it carries on to the dock's edge (--t3), inking the first readings as it
   passes. Every mark inks from the same clock as the line (the head animation's own
   currentTime). In the frame it lands, the jaws seat on the rest reading, the dock rises once
   with the reading already printed (it is never shown empty), and the head returns to the
   datum as the line fades. Any input skips to that final state. */
export default async function calibrate(ctx) {
  const { $, head, dock, MECH, SNAP } = ctx;
  const root = document.documentElement;
  const name = $(".name");
  const top = $(".top");
  const lineEl = $(".head-line", head);
  const y0 = top ? Math.round(top.getBoundingClientRect().bottom) : 0;
  ctx.headTo(y0);
  requestAnimationFrame(() => head.classList.add("powered"));
  let skip = false, stop = null;
  const anims = [];
  const hop = () => { if (!skip) { skip = true; stop?.(); } };
  const evs = ["wheel", "touchstart", "keydown", "pointerdown"];
  evs.forEach((ev) => addEventListener(ev, hop, { passive: true, capture: true, once: true }));
  const sy0 = scrollY;
  const onS = () => { if (Math.abs(scrollY - sy0) >= 8) hop(); };
  addEventListener("scroll", onS, { passive: true });
  await ctx.fontsIn();
  ctx.measure();
  let ink = null;
  if (name && !skip) {
    ink = name.cloneNode(true);
    ink.removeAttribute("id");
    ink.classList.add("name-ink");
    ink.setAttribute("aria-hidden", "true");
    name.after(ink);
  }
  const dockTop = ctx.dockTop;
  const nb = name ? name.getBoundingClientRect() : { top: y0, bottom: y0 };
  const y1 = Math.min(dockTop - 1, Math.max(y0 + 1, Math.round(nb.bottom)));
  const marks = ctx.list.filter((it) => it.top - scrollY < dockTop).map((it) => ({ el: it.el, at: it.top - scrollY }));
  const T1 = 720, T2 = 360;
  // cubic-bezier(.65,0,.1,1): progress at time fraction p (the same curve WAAPI runs).
  const ease = (p) => {
    let lo = 0, hi = 1, t = p;
    for (let i = 0; i < 20; i++) { t = (lo + hi) / 2; const x = 3 * (1 - t) ** 2 * t * 0.65 + 3 * (1 - t) * t * t * 0.1 + t ** 3; if (x < p) lo = t; else hi = t; }
    return 3 * (1 - t) * t * t + t ** 3;
  };
  const lineAt = (ms) => ms <= T1 ? y0 + (y1 - y0) * ease(ms / T1) : y1 + (dockTop - y1) * ease(Math.min(1, (ms - T1) / T2));
  const tr = (v) => ({ transform: `translate3d(0,${v}px,0)` });
  if (!skip) {
    lineEl.style.opacity = "1";
    anims.push(head.animate([{ ...tr(y0), easing: MECH, offset: 0 }, { ...tr(y1), easing: MECH, offset: T1 / (T1 + T2) }, { ...tr(dockTop), offset: 1 }], { duration: T1 + T2, fill: "forwards" }));
    if (ink) {
      const h = nb.bottom - nb.top;
      anims.push(ink.animate([{ clipPath: `inset(0 0 ${Math.round(h + nb.top - y0)}px 0)` }, { clipPath: `inset(0 0 ${Math.round(nb.bottom - y1)}px 0)` }], { duration: T1, easing: MECH, fill: "forwards" }));
    }
  }
  await new Promise((done) => {
    let f = 0;
    stop = () => { cancelAnimationFrame(f); done(); };
    if (skip) return done();
    const clock = anims[0];
    const tick = () => {
      // The line's own clock: if the main thread is late, the marks are late with the line.
      const ms = Number(clock.currentTime) || 0, ly = lineAt(ms);
      for (const m of marks) if (!m.done && ly >= m.at) { m.done = true; m.el.classList.add("inked"); }
      if (ms >= T1 + T2 || clock.playState === "finished") return stop();
      f = requestAnimationFrame(tick);
    };
    f = requestAnimationFrame(tick);
  });
  evs.forEach((ev) => removeEventListener(ev, hop, true));
  removeEventListener("scroll", onS);
  // The landing frame (also the skip path): the reading is printed, the jaws seat, the dock
  // rises with it, the head returns.
  for (const a of anims) a.cancel();
  ink?.remove();
  for (const m of marks) m.el.classList.remove("inked");
  ctx.headTo(skip ? ctx.datumY : dockTop);
  ctx.finish();
  if (!ctx.idle()) ctx.pick();
  if (!skip && !ctx.calm) dock.animate([{ transform: "translateY(100%)" }, { transform: "none" }], { duration: 260, easing: SNAP });
  ctx.aim(ctx.datumY);
  lineEl.style.opacity = "";
  if (!skip && !ctx.calm) lineEl.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 180, easing: "linear" });
  root.dispatchEvent(new CustomEvent("instrument:calibrated"));
}
