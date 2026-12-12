// Order book replay (projects/hft-lob.html). The same six events, strings, controls and
// arithmetic as the replay in the original site.js. What is new is staging: the depth chart is
// a ladder (bid shares | price | ask shares) whose rows persist, bars jump to their new sizes
// (never tweened), the best bid and best ask rows are outlined, the row an event touched flashes,
// and Best bid / Best ask / Spread are readings the instrument can hold.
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
  const inst = window.instrument;
  const prev = replay.querySelector("[data-replay-prev]");
  const next = replay.querySelector("[data-replay-next]");
  const reset = replay.querySelector("[data-replay-reset]");
  const status = replay.querySelector("[data-replay-status]");
  const ladder = replay.querySelector("[data-replay-ladder]");
  const timeline = replay.querySelector("[data-replay-step]");
  const ticks = replay.querySelector("[data-replay-ticks]");
  const price = (cents) => "$" + (cents / 100).toFixed(2);
  let step = 0, drawn = false;

  // One persistent row per price the sample ever touches, highest first.
  const prices = [...new Set(events.map(({ cents }) => cents))].sort((a, b) => b - a);
  const rows = new Map();
  if (ladder) {
    ladder.replaceChildren();
    for (const cents of prices) {
      const row = document.createElement("div");
      row.className = "depth-row";
      const side = (name) => {
        const cell = document.createElement("div");
        cell.className = "depth-" + name;
        const bar = document.createElement("i");
        const qty = document.createElement("b");
        cell.append(bar, qty);
        return { cell, bar, qty };
      };
      const bid = side("bid"), ask = side("ask");
      const label = document.createElement("span");
      label.className = "depth-price";
      label.textContent = price(cents);
      row.append(bid.cell, label, ask.cell);
      ladder.append(row);
      rows.set(cents, { row, bid, ask });
    }
  }
  if (ticks) {
    ticks.replaceChildren(...events.concat([null]).map((_, i) => {
      const t = document.createElement("span");
      t.style.setProperty("--at", (i / events.length) * 100 + "%");
      t.textContent = String(i);
      return t;
    }));
  }
  const reading = (sel) => replay.querySelector(sel);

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
    const touched = step ? events[step - 1].cents : null;
    const touchedSide = step ? events[step - 1].side : null;
    for (const [cents, { row, bid, ask }] of rows) {
      const b = book.bid.get(cents) ?? 0;
      const a = book.ask.get(cents) ?? 0;
      bid.bar.style.setProperty("--depth", b / 3 + "%");
      ask.bar.style.setProperty("--depth", a / 3 + "%");
      bid.qty.textContent = b || "";
      ask.qty.textContent = a || "";
      row.classList.toggle("best-bid", bids.length > 0 && cents === bids[0][0]);
      row.classList.toggle("best-ask", asks.length > 0 && cents === asks[0][0]);
      row.classList.toggle("hit", cents === touched);
      if (drawn && inst && cents === touched) {
        const s = touchedSide === "bid" ? bid : ask;
        inst.flash(s.bar);
        inst.flash(s.qty);
      }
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
      const bb = reading("[data-best-bid]"), ba = reading("[data-best-ask]"), sp = reading("[data-book-spread]");
      const before = [bb.textContent, ba.textContent, sp.textContent];
      bb.textContent = bids.length ? price(bids[0][0]) : "None";
      ba.textContent = asks.length ? price(asks[0][0]) : "None";
      sp.textContent = spread ? price(asks[0][0] - bids[0][0]) : "None";
      bb.value = bids.length ? String(bids[0][0] / 100) : "";
      ba.value = asks.length ? String(asks[0][0] / 100) : "";
      sp.value = spread ? String((asks[0][0] - bids[0][0]) / 100) : "";
      if (drawn && inst) [bb, ba, sp].forEach((el, i) => { if (el.textContent !== before[i]) inst.flash(el); });
    }
    if (ticks) Array.from(ticks.children).forEach((t, i) => t.classList.toggle("on", i === step));
    status.textContent = step
      ? "Event " + step + " of " + events.length + ". " + events[step - 1].label + spread
      : "Empty book. Advance to the first event.";
    prev.setAttribute("aria-disabled", String(step === 0));
    next.setAttribute("aria-disabled", String(step === events.length));
    drawn = true;
  }

  prev.addEventListener("click", () => { if (step > 0) { step--; draw(); } });
  next.addEventListener("click", () => { if (step < events.length) { step++; draw(); } });
  reset.addEventListener("click", () => { step = 0; draw(); });
  timeline?.addEventListener("input", () => { step = Number(timeline.value); draw(); });
  replay.querySelector("[data-replay-controls]").hidden = false;
  draw();
}
