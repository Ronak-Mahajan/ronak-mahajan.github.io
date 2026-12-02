(() => {
  const mount = document.getElementById("project-lab");
  if (!mount) return;
  const page = location.pathname.split("/").pop();

  function setupArchive() {
    const records = [
      { row: "12", date: "3 May", text: "Clara Vidal, hija de Inés Mora y Tomás Vidal.", name: "Clara Vidal", event: "Baptism", family: "Inés Mora and Tomás Vidal", link: "Marriage entry 27 repeats both parents and the name Clara Vidal." },
      { row: "19", date: "8 May", text: "Clara Vidal, hija de Isabel Sol y Mateo Vidal.", name: "Clara Vidal", event: "Baptism", family: "Isabel Sol and Mateo Vidal", link: "The name matches entry 27, but the parents differ. Keep the two people separate." },
      { row: "27", date: "9 June", text: "Clara Vidal, hija de Inés Mora y Tomás Vidal, con Luis Rey.", name: "Clara Vidal", event: "Marriage", family: "Inés Mora and Tomás Vidal", link: "Entry 12 is a candidate match. Review the source image and dates before merging records." }
    ];
    mount.innerHTML = '<section class="replay-demo"><h2>Read a register entry</h2><p>Select a line to inspect the transcription and see how a family relationship changes a possible match. These fictional excerpts represent entries from different registers.</p><div class="register-lines" role="group" aria-label="Register excerpts"></div><div class="field-result" aria-live="polite"></div></section>';
    const lines = mount.querySelector(".register-lines");
    const result = mount.querySelector(".field-result");
    records.forEach((record, i) => {
      const button = document.createElement("button");
      button.type = "button";
      button.innerHTML = '<span class="folio-num">' + record.row + '</span> <span lang="es">' + record.text + '</span>';
      button.addEventListener("click", () => choose(i));
      lines.append(button);
    });
    function choose(i) {
      const record = records[i];
      Array.from(lines.children).forEach((button, index) => button.setAttribute("aria-pressed", String(i === index)));
      result.innerHTML = '<p><strong>' + record.event + ' · ' + record.date + '</strong></p><p>Person: ' + record.name + '<br>Parents: ' + record.family + '</p><p>' + record.link + '</p>';
    }
    choose(0);
  }

  function setupClimate() {
    mount.innerHTML = '<section class="replay-demo"><h2>One day of air over Amritsar</h2><p>Inspect hourly fine-particle concentrations. Move the hour control to compare the morning and evening.</p><p data-source>Illustrative day · sample PM₂.₅ concentrations</p><div class="air-bars" aria-hidden="true"></div><div class="air-axis" aria-hidden="true"><span>00:00</span><span>12:00</span><span>23:00</span></div><label for="air-hour">Hour in Amritsar</label><input id="air-hour" type="range" min="0" max="23" step="1" value="8"><output for="air-hour" class="air-reading"></output><div class="replay-actions"><button type="button" class="button secondary" data-load>Load today’s forecast</button><a class="text-link" href="https://climateharbor.org/aqi.html">Search Climate Harbor’s air-quality tool</a></div><p data-feedback role="status"></p></section>';
    const chart = mount.querySelector(".air-bars");
    const slider = mount.querySelector("#air-hour");
    const reading = mount.querySelector("output");
    const source = mount.querySelector("[data-source]");
    const load = mount.querySelector("[data-load]");
    const feedback = mount.querySelector("[data-feedback]");
    let values = [33,32,30,29,28,34,41,49,52,46,40,34,29,24,23,25,28,33,41,48,53,49,43,37];
    let hours = Array.from({length: 24}, (_, i) => String(i).padStart(2, "0") + ":00");
    function draw() {
      const index = Number(slider.value);
      const max = Math.max(1, ...values);
      chart.replaceChildren();
      values.forEach((value, i) => {
        const bar = document.createElement("i");
        bar.style.height = Math.max(1, value / max * 100) + "%";
        if (i === index) bar.className = "selected";
        chart.append(bar);
      });
      reading.textContent = hours[index] + " · " + values[index] + " μg/m³ PM₂.₅";
      slider.setAttribute("aria-valuetext", reading.textContent);
    }
    slider.addEventListener("input", draw);
    load.addEventListener("click", async () => {
      load.disabled = true;
      feedback.textContent = "Loading the Amritsar forecast…";
      try {
        const response = await fetch("https://air-quality-api.open-meteo.com/v1/air-quality?latitude=31.63&longitude=74.87&hourly=pm2_5&timezone=Asia%2FKolkata&forecast_days=1", { signal: AbortSignal.timeout(10000) });
        if (!response.ok) throw Error("Forecast unavailable");
        const { hourly } = await response.json();
        if (!Array.isArray(hourly?.pm2_5) || hourly.pm2_5.length !== 24 || hourly.time?.length !== 24 ||
            !hourly.pm2_5.every(v => Number.isFinite(v) && v >= 0) || !hourly.time.every(t => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(t))) throw Error("Incomplete day");
        values = hourly.pm2_5;
        hours = hourly.time.map(t => t.slice(11));
        source.innerHTML = 'Modeled forecast · ' + hourly.time[0].slice(0,10) + ' · <a href="https://atmosphere.copernicus.eu/">CAMS</a> via <a href="https://open-meteo.com/en/docs/air-quality-api">Open-Meteo</a>';
        feedback.textContent = "Forecast loaded.";
        draw();
      } catch {
        feedback.textContent = "The forecast is unavailable. The displayed dataset is unchanged.";
      } finally {
        load.disabled = false;
      }
    });
    draw();
  }

  if (page !== "climate-harbor.html" && page !== "archival-ml.html") return;
  const style = document.createElement("style");
  style.textContent = `
    #project-lab .register-lines{margin:1rem 0;border-block:1px solid #9b917b;background:#f0ead9}
    #project-lab .register-lines button{width:100%;text-align:left;display:flex;gap:1rem;align-items:baseline;border:0;border-bottom:1px solid #cfc8b7;padding:1rem;color:#302e24;background:transparent;cursor:pointer;font:italic 1.2rem/1.45 Georgia,serif}
    #project-lab .register-lines button[aria-pressed=true]{box-shadow:inset 4px 0 #71562a;background:#e4d7b7}
    #project-lab .folio-num{font:normal .83rem monospace}
    #project-lab .field-result p{margin:.5rem 0}
    #project-lab .air-bars{height:10rem;display:flex;gap:2px;align-items:flex-end;border-bottom:1px solid #355147}
    #project-lab .air-bars i{flex:1;background:#89a19b}
    #project-lab .air-bars .selected{background:#304f48}
    #project-lab .air-axis{display:flex;justify-content:space-between;font-size:.8rem;margin:.4rem 0 1rem}
    #project-lab #air-hour{display:block;width:100%;accent-color:#355147}
    #project-lab .air-reading{display:block;font:1.5rem Georgia,serif;margin:.65rem 0}
  `;
  document.head.append(style);
  if (page === "archival-ml.html") setupArchive();
  else setupClimate();
})();
