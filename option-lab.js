// Two paths, one closing price (projects/neural-options-lab.html).
// The paths, range, strike, arithmetic and the status string are the original option-lab.js,
// unchanged. What is new is staging: the bar pairs are drawn as two price paths over a dollar
// axis (reference green and dashed with square marks, yours copper and solid with round marks),
// and your payoff is a reading the instrument can hold.
(() => {
  const root = document.getElementById("project-lab");
  if (!root) return;
  const inst = window.instrument;
  root.innerHTML = `<section class="lab-sec" aria-labelledby="paths-title">
  <div class="lab-head"><h2 id="paths-title">Two paths, one closing price</h2>
  <p class="lab-intro">Both illustrative paths finish at $110. This arithmetic Asian call pays on the average of five observations. Move the middle observation to see why the path matters.</p></div>
  <div class="lab-grid">
    <div class="lab-controls" data-capture>
      <div class="lab-field"><label for="fixing">Third observation <output for="fixing"></output></label>
      <input id="fixing" type="range" min="60" max="140" value="85" step="1"></div>
      <div class="pay-read">
        <div class="lab-big pay-ref"><span class="label"><i class="key-ref" aria-hidden="true"></i>Reference path · payoff</span><span>$2</span></div>
        <div class="lab-big pay-you"><span class="label"><i class="key-you" aria-hidden="true"></i>Your path · payoff</span><span><data class="r" data-pay value="0" data-what="Your path" data-w="Both illustrative paths finish at $110." data-lim="Strike $100. These are payoffs at expiry." data-limk="Scope"></data></span></div>
      </div>
      <p class="lab-result" role="status"></p>
      <p class="lab-note">Strike $100. These are payoffs at expiry. The linked pricing dashboard estimates contract value before expiry.</p>
    </div>
    <figure class="lab-display paths">
      <figcaption class="label">Five observed prices per path, in dollars</figcaption>
      <div class="paths-plot" aria-hidden="true">
        <span class="py" style="--y:0%">$140</span><span class="py" style="--y:25%">$120</span><span class="py" style="--y:50%">$100</span><span class="py" style="--y:75%">$80</span><span class="py" style="--y:100%">$60</span>
        <div class="paths-field">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" focusable="false">
            <line class="grid" x1="0" y1="25" x2="100" y2="25"/><line class="grid" x1="0" y1="75" x2="100" y2="75"/>
            <line class="strike" x1="0" y1="50" x2="100" y2="50"/>
            <polyline class="ref" points=""/><polyline class="you" points=""/>
          </svg>
          <span class="strike-tag">Strike $100</span>
        </div>
      </div>
      <ol class="obs"></ol>
    </figure>
  </div></section>`;
  const input = root.querySelector("input");
  const observations = [100, 100, 100, 100, 110];
  const field = root.querySelector(".paths-field");
  const obs = root.querySelector(".obs");
  const pay = root.querySelector("[data-pay]");
  const x = (i) => 10 + i * 20;
  const y = (v) => (140 - v) / 80 * 100;
  const pts = (path) => path.map((v, i) => x(i) + "," + y(v)).join(" ");
  const mark = (kind, i, v) => {
    const m = document.createElement("i");
    m.className = "pt " + kind + (kind === "you" && i === 2 ? " moved" : "");
    m.style.setProperty("--x", x(i) + "%");
    m.style.setProperty("--y", y(v) + "%");
    field.append(m);
    return m;
  };
  root.querySelector(".ref").setAttribute("points", pts(observations));
  observations.forEach((v, i) => mark("ref", i, v));
  const youMarks = observations.map((v, i) => mark("you", i, v));
  const cells = observations.map((_, i) => {
    const li = document.createElement("li");
    li.style.setProperty("--x", x(i) + "%");
    if (i === 2) li.className = "moved";
    obs.append(li);
    return li;
  });
  let drawn = false;
  function draw() {
    const price = Number(input.value);
    const path = [100, 100, price, 100, 110];
    root.querySelector("output").textContent = "$" + price;
    root.querySelector(".you").setAttribute("points", pts(path));
    youMarks[2].style.setProperty("--y", y(price) + "%");
    path.forEach((v, i) => { cells[i].textContent = observations[i] + " / " + v; });
    const mean = path.reduce((sum, v) => sum + v, 0) / path.length;
    const payoff = Math.max(mean - 100, 0);
    pay.value = payoff.toFixed(2);
    pay.textContent = "$" + payoff.toFixed(2);
    root.querySelector("[role=status]").textContent = "Reference path (green): average $102, payoff $2. Your path (copper): average $" + mean.toFixed(2) + ", payoff $" + Math.max(mean - 100, 0).toFixed(2) + ".";
    if (drawn && inst) { inst.flash(youMarks[2]); inst.flash(pay); }
    drawn = true;
  }
  input.addEventListener("input", draw);
  draw();
})();
