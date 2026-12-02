(() => {
  const mount = document.getElementById("project-lab");
  if (!mount) return;
  const id = location.pathname.split("/").filter(Boolean).pop().replace(/\.html$/, "");
  if (id !== "raft-exchange" && id !== "hft-market-maker") return;

  mount.classList.add("systems-lab");
  const style = document.createElement("style");
  style.textContent = `
    .systems-lab { margin: 2rem 0; }
    .systems-lab > section { padding: clamp(1rem, 3vw, 2.2rem); border: 1px solid var(--rule, #c7cfc6); }
    .systems-lab h2 { font-size: clamp(1.75rem, 3vw, 2.6rem); }
    .systems-lab .lab-intro, .systems-lab .lab-result, .systems-lab .lab-source { margin-top: .8rem; }
    .systems-lab .lab-intro, .systems-lab .lab-result { max-width: 70ch; }
    .systems-lab label { display: block; margin: 1.15rem 0 .3rem; font-weight: 600; }
    .systems-lab select { max-width: 100%; min-height: 2.75rem; padding: .35rem .6rem; }
    .systems-lab .replicas { display: flex; flex-wrap: wrap; gap: .55rem; margin-top: 1rem; }
    .systems-lab .replicas button { min-height: 3.7rem; min-width: 5.7rem; padding: .5rem .8rem; border: 1px solid #65746b; color: #354038; background: #fff; cursor: pointer; }
    .systems-lab .replicas button[aria-pressed="true"], .systems-lab .replicas button:disabled { color: #fff; background: #36564a; opacity: 1; }
    .systems-lab .replicas button:disabled { cursor: default; }
    .systems-lab .replicas button[aria-pressed="false"]:disabled { color: #354038; background: #e3e5e2; }
    .systems-lab .raft-actions { display: flex; flex-wrap: wrap; gap: .5rem; margin-top: .8rem; }
    .systems-lab .raft-actions button { min-height: 2.6rem; padding: .4rem .75rem; }
    .systems-lab .replicas small { display: block; }
    .systems-lab .lab-source { font-size: .88rem; }
    .systems-lab .arm-chart { display: grid; gap: .8rem; max-width: 43rem; margin: 1.2rem 0; padding: 0; list-style: none; }
    .systems-lab .arm-chart li { display: grid; grid-template-columns: minmax(6rem, 1.1fr) minmax(1rem, 2fr) minmax(3.9rem, auto); gap: .6rem; align-items: center; }
    .systems-lab .arm-track { background: #e4e9e3; }
    .systems-lab .arm-track i { display: block; height: .62rem; background: #456650; }
    .systems-lab .arm-chart strong { text-align: right; font-variant-numeric: tabular-nums; }
  `;
  document.head.append(style);

  function raft() {
    mount.innerHTML = `<section aria-labelledby="quorum-title">
      <h2 id="quorum-title">Can the leader commit?</h2>
      <p class="lab-intro">In this simplified Raft simulation, connected replicas exchange messages immediately. Toggle a follower’s connection, kill the leader, or propose an order. Elections run when you press Elect leader.</p>
      <label for="raft-size">Voting members</label>
      <select id="raft-size"><option>3</option><option selected>4</option><option>5</option><option>7</option></select>
      <div class="replicas" role="group" aria-label="Replica connections"></div>
      <div class="raft-actions"><button type="button" data-failure>Kill leader</button>
        <button type="button" data-election>Elect leader</button>
        <button type="button" data-propose>Propose order</button></div>
      <p class="lab-result" role="status"></p>
      <p class="lab-source"><a href="https://github.com/Ronak-Mahajan/raft-exchange/blob/main/tests/test_raft.cpp">See the quorum tests in C++</a></p>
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
    function render() {
      const count = connected().length;
      for (const button of replicas.querySelectorAll("button")) {
        const i = Number(button.value);
        const role = i === leader ? "Leader" : i === crashed ? "Down" : nodes[i].online ? "Connected" : "Isolated";
        button.disabled = i === leader || i === crashed;
        button.setAttribute("aria-pressed", String(nodes[i].online));
        button.setAttribute("aria-label", `Node ${name(i)}, ${role}`);
        button.querySelector("small").textContent = role;
      }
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
      nodes.forEach((node, i) => {
        const button = document.createElement("button");
        button.type = "button";
        button.value = String(i);
        button.textContent = `Node ${name(i)}`;
        button.append(document.createElement("small"));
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
    });
    propose.addEventListener("click", () => {
      nodes[leader].log.push({ term, order: ++order });
      lastEvent = "";
      sync();
      render();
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
    mount.innerHTML = `<section aria-labelledby="arms-title">
      <h2 id="arms-title">Compare the four quoting rules</h2>
      <p class="lab-intro">Each rule faced the same 500 synthetic market paths. The wider-spread rule changes the quote width. The skew-only rule shifts quotes with inventory. The full model does both.</p>
      <label for="arm-metric">Mean outcome across paths</label>
      <select id="arm-metric">${metrics.map((m, i) => `<option value="${i}">${m.label}</option>`).join("")}</select>
      <ul class="arm-chart" aria-label="Mean outcome by quoting rule"></ul>
      <p class="lab-result" role="status"></p>
      <p class="lab-source"><a href="https://github.com/Ronak-Mahajan/hft-market-maker/blob/main/results.json">View the paired results</a></p>
    </section>`;
    const select = mount.querySelector("select");
    const chart = mount.querySelector(".arm-chart");
    function update() {
      const metric = metrics[Number(select.value)];
      const max = Math.max(...metric.values);
      const formatter = new Intl.NumberFormat("en-US", { minimumFractionDigits: metric.digits, maximumFractionDigits: metric.digits });
      chart.innerHTML = arms.map((arm, i) => `<li><span>${arm}</span>
        <span class="arm-track" aria-hidden="true"><i style="width:${100 * metric.values[i] / max}%"></i></span>
        <strong>${formatter.format(metric.values[i])}</strong></li>`).join("");
      mount.querySelector(".lab-result").textContent = metric.note;
    }
    select.addEventListener("change", update);
    update();
  }
  if (id === "raft-exchange") raft();
  else marketMaker();
})();
