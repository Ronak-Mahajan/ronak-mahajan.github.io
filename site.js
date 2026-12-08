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
}
const tabs = document.querySelector("[data-tabs]");
if (tabs) {
  const buttons = Array.from(tabs.querySelectorAll("button"));
  const panels = buttons.map((button) => document.getElementById(button.getAttribute("aria-controls")));
  function activate(active) {
    buttons.forEach((button, index) => {
      button.setAttribute("aria-selected", String(index === active));
      button.tabIndex = index === active ? 0 : -1;
      panels[index].hidden = index !== active;
    });
  }
  tabs.setAttribute("role", "tablist");
  buttons.forEach((button, index) => {
    button.setAttribute("role", "tab");
    panels[index].setAttribute("role", "tabpanel");
    panels[index].setAttribute("aria-labelledby", button.id);
    panels[index].tabIndex = 0;
    button.addEventListener("click", () => activate(index));
    button.addEventListener("keydown", (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const keys = {
        ArrowLeft: (index + buttons.length - 1) % buttons.length,
        ArrowRight: (index + 1) % buttons.length,
        Home: 0,
        End: buttons.length - 1,
      };
      if (!Object.hasOwn(keys, event.key)) return;
      event.preventDefault();
      activate(keys[event.key]);
      buttons[keys[event.key]].focus();
    });
  });
  tabs.hidden = false;
  activate(0);
}

const filters = document.querySelector("[data-filters]");
if (filters) {
  const buttons = Array.from(filters.querySelectorAll("button"));
  const cards = Array.from(document.querySelectorAll("[data-category]"));
  const status = document.querySelector("[data-filter-status]");
  const applyFilter = (active) => {
    buttons.forEach((button) => button.setAttribute("aria-pressed", String(button === active)));
    cards.forEach((card) => {
      card.hidden = active.dataset.filter !== "All work" && card.dataset.category !== active.dataset.filter;
    });
    const shown = cards.filter((card) => !card.hidden).length;
    status.textContent = shown + (shown === 1 ? " project shown" : " projects shown");
  };
  buttons.forEach((button) => button.addEventListener("click", () => applyFilter(button)));
  filters.hidden = false;
  window.addEventListener("hashchange", () => {
    const target = document.getElementById(location.hash.slice(1));
    if (target?.matches("[data-category]") && target.hidden) {
      applyFilter(buttons[0]);
      target.scrollIntoView();
    }
  });
}


const replay = document.querySelector("[data-replay]");
if (replay) {
  const events = [
    { side: "bid", cents: 10000, delta: 300, label: "Add a bid for 300 shares at $100.00." },
    { side: "ask", cents: 10004, delta: 200, label: "Add an ask for 200 shares at $100.04." },
    { side: "bid", cents: 10002, delta: 150, label: "Add a better bid for 150 shares at $100.02." },
    { side: "ask", cents: 10004, delta: -80, label: "A buy executes against 80 shares at $100.04." },
    { side: "bid", cents: 10002, delta: -150, label: "Cancel the bid at $100.02. The best bid falls back to $100.00." },
    { side: "ask", cents: 10003, delta: 100, label: "Add an ask at $100.03." },
  ];
  const prev = replay.querySelector("[data-replay-prev]");
  const next = replay.querySelector("[data-replay-next]");
  const reset = replay.querySelector("[data-replay-reset]");
  const status = replay.querySelector("[data-replay-status]");
  const ladder = replay.querySelector("[data-replay-ladder]");
  const timeline = replay.querySelector("[data-replay-step]");
  const price = (cents) => "$" + (cents / 100).toFixed(2);
  let step = 0;

  function draw() {
    const book = { bid: new Map(), ask: new Map() };
    for (const { side, cents, delta } of events.slice(0, step)) {
      const levels = book[side];
      const balance = (levels.get(cents) ?? 0) + delta;
      if (balance) levels.set(cents, balance);
      else levels.delete(cents);
    }
    const bids = [...book.bid].sort(([a], [b]) => b - a);
    const asks = [...book.ask].sort(([a], [b]) => a - b);
    if (ladder) {
      const prices = [...new Set(events.map(({ cents }) => cents))].sort((a, b) => b - a);
      ladder.innerHTML = prices.map((cents) => {
        const bid = book.bid.get(cents) ?? 0;
        const ask = book.ask.get(cents) ?? 0;
        return `<div class="depth-row"><div><i style="--depth:${bid / 3}%">${bid || ""}</i></div><span>${price(cents)}</span><div><i style="--depth:${ask / 3}%">${ask || ""}</i></div></div>`;
      }).join("");
    }
    for (const [side, levels] of [["bids", bids], ["asks", asks]]) {
      replay.querySelector("[data-replay-" + side + "]").innerHTML = levels.length
        ? levels.map(([cents, shares]) => "<tr><td>" + price(cents) + "</td><td>" + shares + "</td></tr>").join("")
        : '<tr><td colspan="2">No orders</td></tr>';
    }
    const spread = bids.length && asks.length ? " Spread " + price(asks[0][0] - bids[0][0]) + "." : "";
    if (timeline) {
      timeline.value = step;
      timeline.setAttribute("aria-valuetext", step ? "Event " + step + " of " + events.length : "Empty book");
      replay.querySelector("[data-best-bid]").textContent = bids.length ? price(bids[0][0]) : "None";
      replay.querySelector("[data-best-ask]").textContent = asks.length ? price(asks[0][0]) : "None";
      replay.querySelector("[data-book-spread]").textContent = spread ? price(asks[0][0] - bids[0][0]) : "None";
    }
    status.textContent = step
      ? "Event " + step + " of " + events.length + ". " + events[step - 1].label + spread
      : "Empty book. Advance to the first event.";
    prev.setAttribute("aria-disabled", String(step === 0));
    next.setAttribute("aria-disabled", String(step === events.length));
  }

  prev.addEventListener("click", () => { if (step > 0) { step--; draw(); } });
  next.addEventListener("click", () => { if (step < events.length) { step++; draw(); } });
  reset.addEventListener("click", () => { step = 0; draw(); });
  timeline?.addEventListener("input", () => { step = Number(timeline.value); draw(); });
  replay.querySelector("[data-replay-controls]").hidden = false;
  draw();
}

// The home page video starts by itself unless the visitor prefers less motion or less data.
const heroLoop = document.querySelector("[data-hero-loop]");
if (heroLoop && !matchMedia("(prefers-reduced-motion: reduce)").matches && !navigator.connection?.saveData) {
  heroLoop.play().catch(() => {});
}
