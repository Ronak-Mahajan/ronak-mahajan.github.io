/* inst-callouts.js (token inst-3): callouts on plates (aether): Calculated / Artistic /
   Hypothetical, verbatim from the caption. Loaded by instrument.js only where
   .plate[data-callouts] exists. */
export default function callouts(ctx) {
  const { $, $$ } = ctx;
  for (const plate of $$(".plate[data-callouts]")) {
    const btn = $(".callout-toggle", plate);
    for (const li of $$(".callout", plate)) {
      if (!$(".callout-text", li)) {
        const box = document.createElement("span");
        box.className = "callout-text";
        box.append(...li.childNodes);
        li.append(box);
      }
      const x = parseFloat(li.style.getPropertyValue("--x")), y = parseFloat(li.style.getPropertyValue("--y"));
      li.classList.toggle("cx-l", x > 50);
      li.classList.toggle("cy-t", y > 50 || li.hasAttribute("data-up"));
    }
    btn?.addEventListener("click", () => {
      const on = plate.classList.toggle("callouts-on");
      btn.setAttribute("aria-pressed", String(on));
    });
  }
}
