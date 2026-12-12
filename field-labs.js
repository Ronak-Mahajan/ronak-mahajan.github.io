// Field labs: register entries (archival-ml) and a day of air over Amritsar (climate-harbor).
// The records, the sample values, the forecast request, its checks and every string are the
// original field-labs.js, unchanged; the injected <style> block is gone (case.css stages both).
// Archive: the register lines are ruled ledger rows; the chosen row carries an ink rule, and a
// vermilion bracket joins it to the entry its linkage note names. Climate: 24 hourly bars, the
// chosen hour in ink, and the hour output is a reading the instrument can hold. The forecast is
// fetched only when the visitor presses Load.
(() => {
  const mount = document.getElementById("project-lab");
  if (!mount) return;
  const page = location.pathname.split("/").pop();
  const inst = window.instrument;

  function setupArchive() {
    const records = [
      { row: "12", date: "3 May", text: "Clara Vidal, hija de Inés Mora y Tomás Vidal.", name: "Clara Vidal", event: "Baptism", family: "Inés Mora and Tomás Vidal", link: "Marriage entry 27 repeats both parents and the name Clara Vidal." },
      { row: "19", date: "8 May", text: "Clara Vidal, hija de Isabel Sol y Mateo Vidal.", name: "Clara Vidal", event: "Baptism", family: "Isabel Sol and Mateo Vidal", link: "The name matches entry 27, but the parents differ. Keep the two people separate." },
      { row: "27", date: "9 June", text: "Clara Vidal, hija de Inés Mora y Tomás Vidal, con Luis Rey.", name: "Clara Vidal", event: "Marriage", family: "Inés Mora and Tomás Vidal", link: "Entry 12 is a candidate match. Review the source image and dates before merging records." }
    ];
    // Which other line each linkage note names, and whether it is a candidate match (solid
    // bracket) or a name-only match to keep separate (dashed bracket). Read from the notes above.
    const names = [{ to: 2, kind: "match" }, { to: 2, kind: "apart" }, { to: 0, kind: "match" }];
    mount.innerHTML = '<section class="lab-sec register-lab" aria-labelledby="register-title"><div class="lab-head"><h2 id="register-title">Read a register entry</h2><p class="lab-intro">Select a line to inspect the transcription and see how a family relationship changes a possible match. These fictional excerpts represent entries from different registers.</p></div><div class="lab-grid"><div class="lab-display"><div class="register-lines" role="group" aria-label="Register excerpts"></div></div><div class="lab-controls"><div class="field-result" aria-live="polite"></div></div></div></section>';
    const lines = mount.querySelector(".register-lines");
    const result = mount.querySelector(".field-result");
    const bracket = document.createElement("i");
    bracket.className = "link-bracket";
    bracket.setAttribute("aria-hidden", "true");
    records.forEach((record, i) => {
      const button = document.createElement("button");
      button.type = "button";
      button.innerHTML = '<span class="folio-num">' + record.row + '</span> <span lang="es">' + record.text + '</span>';
      button.addEventListener("click", () => choose(i));
      lines.append(button);
    });
    lines.append(bracket);
    let current = 0, drawn = false;
    function place() {
      const rows = Array.from(lines.querySelectorAll("button"));
      const a = rows[current], b = rows[names[current].to];
      const mid = (el) => el.offsetTop + el.offsetHeight / 2;
      const top = Math.min(mid(a), mid(b)), bottom = Math.max(mid(a), mid(b));
      bracket.style.setProperty("--top", top + "px");
      bracket.style.setProperty("--h", bottom - top + "px");
      bracket.dataset.kind = names[current].kind;
      rows.forEach((row, index) => row.classList.toggle("linked", index === names[current].to));
    }
    function choose(i) {
      const record = records[i];
      current = i;
      Array.from(lines.querySelectorAll("button")).forEach((button, index) => button.setAttribute("aria-pressed", String(i === index)));
      result.innerHTML = '<p class="fr-event"><strong>' + record.event + ' · ' + record.date + '</strong></p><dl class="fr-fields"><div><dt>Person<span class="sr-sep">: </span></dt><dd>' + record.name + '</dd></div><div><dt>Parents<span class="sr-sep">: </span></dt><dd>' + record.family + '</dd></div></dl><p class="fr-link">' + record.link + '</p>';
      place();
      if (drawn && inst) inst.flash(result.querySelector(".fr-event"));
      drawn = true;
    }
    choose(0);
    new ResizeObserver(place).observe(lines);
  }

  function setupClimate() {
    mount.innerHTML = '<section class="lab-sec air-lab" aria-labelledby="air-title"><div class="lab-head"><h2 id="air-title">One day of air over Amritsar</h2><p class="lab-intro">Inspect hourly fine-particle concentrations. Move the hour control to compare the morning and evening.</p></div><div class="lab-grid"><div class="lab-display"><p class="air-source label" data-source>Illustrative day · sample PM₂.₅ concentrations</p><div class="air-bars" aria-hidden="true"></div><div class="air-axis" aria-hidden="true"><span>00:00</span><span>12:00</span><span>23:00</span></div></div><div class="lab-controls"><div class="lab-field"><label for="air-hour">Hour in Amritsar</label><input id="air-hour" type="range" min="0" max="23" step="1" value="8"></div><output for="air-hour" class="air-reading r" data-what="Hour in Amritsar" data-w="Inspect hourly fine-particle concentrations."></output><div class="replay-actions"><button type="button" class="button secondary" data-load>Load today’s forecast</button><a class="text-link out" href="https://climateharbor.org/aqi.html">Search Climate Harbor’s air-quality tool<span class="arr" aria-hidden="true">↗</span></a></div><p class="lab-result" data-feedback role="status"></p></div></div></section>';
    const chart = mount.querySelector(".air-bars");
    const slider = mount.querySelector("#air-hour");
    const reading = mount.querySelector("output");
    const source = mount.querySelector("[data-source]");
    const load = mount.querySelector("[data-load]");
    const feedback = mount.querySelector("[data-feedback]");
    let values = [33,32,30,29,28,34,41,49,52,46,40,34,29,24,23,25,28,33,41,48,53,49,43,37];
    let hours = Array.from({length: 24}, (_, i) => String(i).padStart(2, "0") + ":00");
    let drawn = false;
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
      // The reading names its source: the sample day until a forecast is loaded.
      reading.dataset.lim = source.textContent.replace(/\s+/g, " ").trim();
      reading.dataset.limk = "Source";
      // Until a forecast loads, the day shown is the sample: the dock says Illustrative.
      if (/^Illustrative/.test(reading.dataset.lim)) reading.dataset.kind = "illustrative"; else delete reading.dataset.kind;
      slider.setAttribute("aria-valuetext", reading.textContent);
      if (drawn && inst) inst.flash(reading);
      drawn = true;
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
  if (page === "archival-ml.html") setupArchive();
  else setupClimate();
})();
