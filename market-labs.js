(() => {
  const lab = document.getElementById("project-lab");
  if (!lab) return;

  const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
  const signed = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2, signDisplay: "exceptZero" });

  function renderCrypto() {
    const observedEdge = 0.26;
    const modeledCost = 7;
    lab.innerHTML = `
      <section class="replay-demo market-lab" aria-labelledby="cost-lab-title">
        <h2 id="cost-lab-title">When does the signal cover costs?</h2>
        <p>The replay’s largest observed top-decile mid-price edge was 0.26 basis points. Try different costs around the study’s roughly 7 bp hurdle for taking liquidity.</p>
        <div class="market-control">
          <label for="taking-cost">Taking cost in basis points</label>
          <input id="taking-cost" type="range" min="0" max="14" step="0.01" value="${modeledCost}">
        </div>
        <div class="market-compare">
          <div class="market-bar">
            <label for="observed-edge">Observed edge</label>
            <meter id="observed-edge" class="market-rail" min="0" max="14" value="${observedEdge}"></meter>
            <strong>${observedEdge} bp</strong>
          </div>
          <div class="market-bar">
            <label for="taking-cost-meter">Taking cost</label>
            <meter id="taking-cost-meter" class="market-rail" min="0" max="14" value="${modeledCost}"></meter>
            <strong data-cost></strong>
          </div>
        </div>
        <p role="status" data-cost-result></p>
      </section>`;

    const slider = lab.querySelector("#taking-cost");
    const costMeter = lab.querySelector("#taking-cost-meter");
    const costLabel = lab.querySelector("[data-cost]");
    const result = lab.querySelector("[data-cost-result]");
    const update = () => {
      const cost = Number(slider.value);
      costMeter.value = cost;
      costLabel.textContent = number.format(cost) + " bp";
      result.textContent = "Subtracting the taking cost from the observed edge leaves " + signed.format(observedEdge - cost) + " bp.";
    };
    slider.addEventListener("input", update);
    update();
  }

  function renderPrediction() {
    const lowAsk = 43;
    const highBid = 62;
    const highNo = 100 - highBid;
    const publishedFee = 4;
    const grossDifference = highBid - lowAsk;

    lab.innerHTML = `
      <section class="replay-demo market-lab" aria-labelledby="ladder-lab-title">
        <h2 id="ladder-lab-title">Replay a Kalshi quote inversion</h2>
        <p>In the September 17, 2026 snapshot at 00:37:14 UTC, the YES bid at 5.119 exceeded the YES ask at 5.117 in a USD/BRL threshold ladder. YES at the higher strike implies YES at the lower strike.</p>
        <table class="market-quotes">
          <caption>USD/BRL ladder · KXUSDBRLAW-26SEP18</caption>
          <thead><tr><th scope="col">Quote</th><th scope="col">Price</th></tr></thead>
          <tbody>
            <tr><th scope="row">5.117 YES ask</th><td>${lowAsk}¢</td></tr>
            <tr><th scope="row">5.119 YES bid</th><td>${highBid}¢</td></tr>
            <tr><th scope="row">5.119 NO ask (implied)</th><td>${highNo}¢</td></tr>
          </tbody>
        </table>
        <p>A lower-strike YES and a higher-strike NO together cost ${lowAsk + highNo}¢ before fees and pay at least $1 if both contracts fill.</p>
        <div class="market-control">
          <label for="pair-fee">Combined fee in cents</label>
          <input id="pair-fee" type="range" min="0" max="24" step="1" value="${publishedFee}">
        </div>
        <p data-ladder-result role="status"></p>
        <p>The replay models a ${publishedFee}¢ fee across the two legs. Move the slider to explore other fee assumptions. <a href="https://github.com/Ronak-Mahajan/prediction-markets-lab/blob/f1fd8b241df5d570330c23c615da60f7539d4402/results/README.md#L32">Archived replay result</a></p>
      </section>`;

    const feeControl = lab.querySelector("#pair-fee");
    const result = lab.querySelector("[data-ladder-result]");
    const update = () => {
      const fee = Number(feeControl.value);
      result.textContent = "At a combined fee of " + fee + "¢, the minimum modeled margin is " + signed.format(grossDifference - fee) + "¢.";
    };
    feeControl.addEventListener("input", update);
    update();
  }

  const project = location.pathname.split("/").filter(Boolean).at(-1)?.replace(/\.html$/, "");
  if (project === "crypto-microstructure") renderCrypto();
  if (project === "prediction-markets-lab") renderPrediction();
})();
