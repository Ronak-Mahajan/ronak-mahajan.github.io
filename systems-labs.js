// Systems labs: Raft quorum (raft-exchange) and the four quoting rules (hft-market-maker).
// The simulation, the published values and every status string are the original
// systems-labs.js, unchanged; the injected <style> block is gone (case.css stages both labs).
// Raft: each replica is a cell with its own log strip; a vermilion rule runs under the cells
// that form a connected majority. A replica button's name comes from its visible text.
// Quoting rules: bars at their true share of the largest value, values at the bar ends; a metric
// change makes the bars jump (never tween) and the values flash.
(() => {
  const mount = document.getElementById("project-lab");
  if (!mount) return;
  const id = mount.dataset.lab || location.pathname.split("/").filter(Boolean).pop().replace(/\.html$/, "");
  if (id !== "raft-exchange" && id !== "hft-market-maker") return;
  const inst = window.instrument;
  mount.classList.add("systems-lab");

  function raft() {
    mount.innerHTML = `<section class="lab-sec" aria-labelledby="quorum-title">
      <div class="lab-head"><h2 id="quorum-title">Can the leader commit?</h2>
      <p class="lab-intro">In this simplified Raft simulation, connected replicas exchange messages immediately. Toggle a follower’s connection, kill the leader, or propose an order. Elections run when you press Elect leader.</p></div>
      <div class="lab-grid">
        <div class="lab-controls">
          <div class="lab-field"><label for="raft-size">Voting members</label>
          <select id="raft-size"><option>3</option><option selected>4</option><option>5</option><option>7</option></select></div>
          <div class="raft-actions"><button type="button" class="button" data-failure>Kill leader</button>
            <button type="button" class="button" data-election>Elect leader</button>
            <button type="button" class="button primary" data-propose>Propose order</button></div>
          <p class="lab-result" role="status"></p>
          <p class="lab-source"><a class="text-link out" href="https://github.com/Ronak-Mahajan/raft-exchange/blob/main/tests/test_raft.cpp">See the quorum tests in C++<span class="arr" aria-hidden="true">↗</span></a></p>
        </div>
        <div class="lab-display">
          <div class="raft-stage"><svg class="raft-links" aria-hidden="true" focusable="false" viewBox="0 0 100 100" preserveAspectRatio="none"></svg>
          <div class="replicas" role="group" aria-label="Replica connections"></div></div>
          <p class="label log-key" aria-hidden="true"><span><i class="c"></i>committed</span><span><i class="u"></i>pending</span><span><i class="noop"></i>no-op</span></p>
        </div>
      </div>
    </section>`;
    const size = mount.querySelector("select");
    const replicas = mount.querySelector(".replicas");
    const result = mount.querySelector(".lab-result");
    const failure = mount.querySelector("[data-failure]");
    const election = mount.querySelector("[data-election]");
    const propose = mount.querySelector("[data-propose]");
    let nodes, leader, crashed, term, order, committed, discarded, lastEvent;
    const name = index => String.fromCharCode(65 + index);
    const connected = () => nodes.filter(node => node.online);
    const majority = () => Math.floor(nodes.length / 2) + 1;
    function sync() {
      if (leader === null) return;
      const log = nodes[leader].log;
      for (const node of connected()) node.log = log.slice();
      if (connected().length >= majority() && log.at(-1)?.term === term) {
        for (const entry of log) if (entry.order) committed.add(entry.order);
      }
    }
    function drawLog(strip, log) {
      strip.replaceChildren(...log.map((entry) => {
        const cell = document.createElement("i");
        cell.className = entry.order ? (committed.has(entry.order) ? "c" : "u") : "noop";
        return cell;
      }));
    }
    let shown = false;
    // The ring (wide screens): replicas stand on a circle, the leader joined to each replica by a
    // link line (solid when connected, dashed when cut). Positions are computed here once per
    // size; CSS places the cards on the same circle.
    const stage = mount.querySelector(".raft-stage");
    const links = mount.querySelector(".raft-links");
    const SVGNS = "http://www.w3.org/2000/svg";
    const at = (i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / nodes.length; return [50 + 38 * Math.cos(a), 50 + 38 * Math.sin(a)]; };
    function drawLinks() {
      links.replaceChildren();
      if (leader === null) return;
      const [lx, ly] = at(leader);
      nodes.forEach((node, i) => {
        if (i === leader || i === crashed) return;
        const [x, y] = at(i);
        const line = document.createElementNS(SVGNS, "line");
        line.setAttribute("x1", lx); line.setAttribute("y1", ly); line.setAttribute("x2", x); line.setAttribute("y2", y);
        line.setAttribute("class", node.online ? "on" : "cut");
        links.append(line);
      });
    }
    // A message travels: a dot runs along each live link, leader to replica (280 ms). Isolated
    // replicas get nothing. A lab state is an instrument part, so it moves; never under calm.
    function pulse() {
      if (leader === null || document.documentElement.classList.contains("calm") || !stage.offsetWidth || getComputedStyle(stage).getPropertyValue("--ring").trim() !== "1") return;
      const w = stage.clientWidth, h = stage.clientHeight;
      const [lx, ly] = at(leader);
      nodes.forEach((node, i) => {
        if (i === leader || !node.online) return;
        const [x, y] = at(i);
        const dot = document.createElement("i");
        dot.className = "raft-pulse";
        dot.setAttribute("aria-hidden", "true");
        stage.append(dot);
        const a = dot.animate([{ transform: `translate(${lx / 100 * w}px, ${ly / 100 * h}px)` }, { transform: `translate(${x / 100 * w}px, ${y / 100 * h}px)` }], { duration: 280, easing: "cubic-bezier(.2,.9,.1,1)" });
        a.onfinish = a.oncancel = () => dot.remove();
      });
    }
    function render() {
      const count = connected().length;
      const quorate = count >= majority();
      for (const button of replicas.querySelectorAll("button")) {
        const i = Number(button.value);
        const role = i === leader ? "Leader" : i === crashed ? "Down" : nodes[i].online ? "Connected" : "Isolated";
        // What changed shows the accent for one beat: a replica whose role changed, and every
        // log cell that is new or newly committed.
        const before = shown ? Array.from(button.querySelectorAll(".log i"), (c) => c.className) : null;
        const roleBefore = button.dataset.role;
        button.disabled = i === leader || i === crashed;
        button.setAttribute("aria-pressed", String(nodes[i].online));
        button.dataset.role = role;
        button.classList.toggle("in-q", quorate && nodes[i].online);
        button.querySelector("small").textContent = role;
        drawLog(button.querySelector(".log"), nodes[i].log);
        if (before && inst) {
          if (roleBefore !== role) inst.flash(button);
          button.querySelectorAll(".log i").forEach((c, k) => { if (before[k] !== c.className) inst.flash(c); });
        }
      }
      shown = true;
      drawLinks();
      failure.textContent = crashed === null ? "Kill leader" : `Restore node ${name(crashed)}`;
      failure.disabled = crashed === null && leader === null;
      election.disabled = leader !== null || count < majority();
      propose.disabled = leader === null;
      const quorum = `${count} of ${nodes.length} connected. ${majority()} votes needed.`;
      const leadership = leader === null
        ? (count >= majority() ? "A successor can be elected." : "Election blocked.")
        : `Node ${name(leader)} leads term ${term}.`;
      let status = `Order ${order} is pending.`;
      if (committed.has(order)) status = `Order ${order} is committed.`;
      else if (discarded.has(order)) {
        status = `Order ${order} was uncommitted and is absent from the new leader’s log.`;
      }
      result.textContent = [lastEvent, quorum, leadership, status, `${committed.size} committed in total.`].filter(Boolean).join(" ");
    }
    function reset() {
      const before = nodes ? nodes.length : 0;
      shown = false;
      nodes = Array.from({ length: Number(size.value) }, (_, i) => ({ online: i < 2, log: [] }));
      leader = 0;
      crashed = null;
      term = 1;
      order = 1;
      committed = new Set();
      discarded = new Set();
      lastEvent = "";
      nodes[leader].log.push({ term, order });
      replicas.replaceChildren();
      replicas.style.setProperty("--n", String(nodes.length));
      nodes.forEach((node, i) => {
        const button = document.createElement("button");
        button.type = "button";
        button.value = String(i);
        button.className = "replica";
        // Visible text is the accessible name: "Node A, Leader".
        const sep = document.createElement("span");
        sep.className = "sr-sep";
        sep.textContent = ", ";
        const log = document.createElement("span");
        log.className = "log";
        log.setAttribute("aria-hidden", "true");
        button.append(`Node ${name(i)}`, sep, document.createElement("small"), log);
        button.style.setProperty("--a", `${-90 + (i * 360) / nodes.length}deg`);
        replicas.append(button);
        button.addEventListener("click", () => {
          node.online = !node.online;
          lastEvent = "";
          sync();
          render();
        });
      });
      sync();
      render();
      // A changed member count marks only the replicas that were added.
      if (before && inst) replicas.querySelectorAll("button").forEach((b, i) => { if (i >= before) inst.flash(b); });
    }
    failure.addEventListener("click", () => {
      if (crashed !== null) {
        lastEvent = `Node ${name(crashed)} restarted with its saved log.`;
        nodes[crashed].online = true;
        crashed = null;
      } else {
        lastEvent = `Leader ${name(leader)} stopped.`;
        crashed = leader;
        nodes[crashed].online = false;
        leader = null;
      }
      sync();
      render();
    });
    election.addEventListener("click", () => {
      // Elect the connected candidate with the freshest log. Committing its
      // current-term no-op also commits surviving entries from earlier terms.
      const candidates = nodes.map((node, i) => ({ ...node, i })).filter(n => n.online);
      candidates.sort((a, b) => (b.log.at(-1)?.term ?? 0) - (a.log.at(-1)?.term ?? 0) || b.log.length - a.log.length);
      leader = candidates[0].i;
      term++;
      if (!nodes[leader].log.some(entry => entry.order === order)) discarded.add(order);
      nodes[leader].log.push({ term, order: null });
      lastEvent = `Node ${name(leader)} won the election and appended a current-term no-op.`;
      sync();
      render();
      pulse();
    });
    propose.addEventListener("click", () => {
      nodes[leader].log.push({ term, order: ++order });
      lastEvent = "";
      sync();
      render();
      pulse();
    });
    size.addEventListener("change", reset);
    reset();
  }

  function marketMaker() {
    // Rounded per-arm means and paired 95% intervals from the published results.
    const arms = ["Fixed spread", "Wider spread", "Skew only", "Full model"];
    const metrics = [
      { label: "Inventory standard deviation", values: [50.5, 44.4, 46.1, 42.0], digits: 1,
        note: "The full model reduced inventory standard deviation by 8.59 units versus fixed quotes. The paired 95% interval was 7.83 to 9.35 units." },
      { label: "Maximum drawdown magnitude", values: [29177, 27184, 26337, 25206], digits: 0,
        note: "Values show the size of the peak-to-trough loss. The full model reduced drawdown by 3,971 versus fixed quotes, with a paired 95% interval of 521 to 7,421." },
      { label: "Number of fills", values: [553.0, 344.6, 566.6, 352.3], digits: 1,
        note: "The full model averaged 200.7 fewer fills than fixed quotes. The paired 95% interval was 199.1 to 202.2 fewer fills." },
    ];
    mount.innerHTML = `<section class="lab-sec" aria-labelledby="arms-title">
      <div class="lab-head"><h2 id="arms-title">Compare the four quoting rules</h2>
      <p class="lab-intro">Each rule faced the same 500 synthetic market paths. The wider-spread rule changes the quote width. The skew-only rule shifts quotes with inventory. The full model does both.</p></div>
      <div class="lab-grid">
        <div class="lab-controls">
          <div class="lab-field"><label for="arm-metric">Mean outcome across paths</label>
          <select id="arm-metric">${metrics.map((m, i) => `<option value="${i}">${m.label}</option>`).join("")}</select></div>
          <p class="lab-result" role="status"></p>
          <p class="lab-source"><a class="text-link out" href="https://github.com/Ronak-Mahajan/hft-market-maker/blob/main/results.json">View the paired results<span class="arr" aria-hidden="true">↗</span></a></p>
        </div>
        <div class="lab-display">
          <p class="label arm-metric-label" aria-hidden="true"></p>
          <ul class="arm-chart" aria-label="Mean outcome by quoting rule" data-ink-scan></ul>
        </div>
      </div>
    </section>`;
    const select = mount.querySelector("select");
    const chart = mount.querySelector(".arm-chart");
    const heading = mount.querySelector(".arm-metric-label");
    const items = arms.map((arm) => {
      const li = document.createElement("li");
      const label = document.createElement("span");
      label.className = "arm-name";
      label.textContent = arm;
      const track = document.createElement("span");
      track.className = "arm-track";
      const bar = document.createElement("i");
      bar.className = "bar";
      bar.setAttribute("aria-hidden", "true");
      const value = document.createElement("strong");
      track.append(bar, value);
      li.append(label, track);
      chart.append(li);
      return { track, value };
    });
    let drawn = false;
    function update() {
      const metric = metrics[Number(select.value)];
      const max = Math.max(...metric.values);
      const formatter = new Intl.NumberFormat("en-US", { minimumFractionDigits: metric.digits, maximumFractionDigits: metric.digits });
      items.forEach(({ track, value }, i) => {
        track.style.setProperty("--f", String(metric.values[i] / max));
        value.textContent = formatter.format(metric.values[i]);
        if (drawn && inst) inst.flash(value);
      });
      heading.textContent = metric.label;
      mount.querySelector(".lab-result").textContent = metric.note;
      drawn = true;
    }
    select.addEventListener("change", update);
    update();
  }
  if (id === "raft-exchange") raft();
  else marketMaker();
})();
