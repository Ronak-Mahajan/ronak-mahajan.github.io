// Market labs: signal versus taking cost (crypto-microstructure) and a Kalshi quote inversion
// (prediction-markets-lab). The figures, ranges, strings and arithmetic are the original
// market-labs.js, unchanged. What is new is staging:
//  - crypto: both meters are drawn on one shared 0–14 bp scale (the observed edge in ink, the
//    taking cost in vermilion under your hand, the shortfall between them washed); the meters
//    stay in the page with their labels and values;
//  - prediction: the quotes table is a ladder with a bracket joining the inverted rows, and the
//    pair's cost is drawn against the $1 it pays, with the combined fee you choose.
(() => {
  const lab = document.getElementById("project-lab");
  if (!lab) return;
  const inst = window.instrument;

  const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
  const signed = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2, signDisplay: "exceptZero" });

  function renderCrypto() {
    const observedEdge = 0.26;
    const modeledCost = 7;
    lab.innerHTML = `
      <section class="lab-sec market-lab cost-lab" aria-labelledby="cost-lab-title">
        <div class="lab-head"><h2 id="cost-lab-title">When does the signal cover costs?</h2>
        <p class="lab-intro">The replay’s largest observed top-decile mid-price edge was 0.26 basis points. Try different costs around the study’s roughly 7 bp hurdle for taking liquidity.</p></div>
        <div class="lab-grid">
          <div class="lab-display">
            <div class="cost-scale" aria-hidden="true">
              <div class="cs-track" style="--e:${observedEdge / 14}">
                <i class="cs-gap"></i>
                <i class="cs-mark cs-edge"><span>Observed edge</span></i>
                <i class="cs-mark cs-cost"><span>Taking cost</span></i>
              </div>
              <div class="cs-axis"><span style="--at:0%">0</span><span style="--at:50%">7</span><span style="--at:100%">14 bp</span></div>
            </div>
            <div class="market-control">
              <label for="taking-cost">Taking cost in basis points</label>
              <input id="taking-cost" type="range" min="0" max="14" step="0.01" value="${modeledCost}">
            </div>
          </div>
          <div class="lab-controls">
            <div class="market-compare">
              <div class="market-bar edge" data-capture>
                <label for="observed-edge"><i class="swatch" aria-hidden="true"></i>Observed edge</label>
                <meter id="observed-edge" class="market-rail" min="0" max="14" value="${observedEdge}"></meter>
                <strong><data class="r" value="0.26" data-what="Observed edge" data-lim="The evidence covers one pair on one venue-day." data-w="The replay’s largest observed top-decile mid-price edge was 0.26 basis points.">${observedEdge} bp</data></strong>
              </div>
              <div class="market-bar cost" data-capture>
                <label for="taking-cost-meter"><i class="swatch" aria-hidden="true"></i>Taking cost</label>
                <meter id="taking-cost-meter" class="market-rail" min="0" max="14" value="${modeledCost}"></meter>
                <strong><data class="r" data-cost value="7" data-what="Taking cost" data-lim="The evidence covers one pair on one venue-day." data-w="Try different costs around the study’s roughly 7 bp hurdle for taking liquidity."></data></strong>
              </div>
            </div>
            <p role="status" class="lab-result" data-cost-result></p>
          </div>
        </div>
      </section>`;

    const slider = lab.querySelector("#taking-cost");
    const costMeter = lab.querySelector("#taking-cost-meter");
    const costLabel = lab.querySelector("[data-cost]");
    const result = lab.querySelector("[data-cost-result]");
    const scale = lab.querySelector(".cs-track");
    const costMark = lab.querySelector(".cs-cost");
    let drawn = false;
    const update = () => {
      const cost = Number(slider.value);
      costMeter.value = cost;
      costLabel.textContent = number.format(cost) + " bp";
      costLabel.value = String(cost);
      result.textContent = "Subtracting the taking cost from the observed edge leaves " + signed.format(observedEdge - cost) + " bp.";
      scale.style.setProperty("--c", String(cost / 14));
      scale.classList.toggle("short", cost > observedEdge);
      scale.classList.toggle("near", cost > observedEdge && cost - observedEdge < 1.6);
      scale.classList.toggle("far", cost / 14 > 0.8);
      if (drawn && inst) inst.flash(costMark);
      drawn = true;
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
      <section class="lab-sec market-lab ladder-lab" aria-labelledby="ladder-lab-title">
        <div class="lab-head"><h2 id="ladder-lab-title">Replay a Kalshi quote inversion</h2>
        <p class="lab-intro">In the September 17, 2026 snapshot at 00:37:14 UTC, the YES bid at 5.119 exceeded the YES ask at 5.117 in a USD/BRL threshold ladder. YES at the higher strike implies YES at the lower strike.</p></div>
        <div class="lab-grid">
          <div class="lab-controls">
            <table class="market-quotes">
              <caption class="label">USD/BRL ladder · KXUSDBRLAW-26SEP18</caption>
              <thead><tr><th scope="col">Quote</th><th scope="col">Price</th></tr></thead>
              <tbody>
                <tr class="inv-a"><th scope="row">5.117 YES ask</th><td>${lowAsk}¢</td></tr>
                <tr class="inv-b"><th scope="row">5.119 YES bid</th><td>${highBid}¢</td></tr>
                <tr><th scope="row">5.119 NO ask (implied)</th><td>${highNo}¢</td></tr>
              </tbody>
            </table>
            <p class="lab-note-plain">A lower-strike YES and a higher-strike NO together cost ${lowAsk + highNo}¢ before fees and pay at least $1 if both contracts fill.</p>
          </div>
          <div class="lab-display">
            <div class="pair-bar" aria-hidden="true" style="--yes:${lowAsk};--no:${highNo}">
              <span class="pb-one">$1</span>
              <div class="pb-track"><i class="pb-yes"><b>${lowAsk}¢</b></i><i class="pb-no"><b>${highNo}¢</b></i><i class="pb-fee"></i><i class="pb-margin"></i></div>
              <ul class="pb-key"><li class="k-yes">5.117 YES ask</li><li class="k-no">5.119 NO ask (implied)</li><li class="k-fee">Combined fee</li><li class="k-margin">minimum modeled margin</li></ul>
            </div>
            <div class="market-control">
              <label for="pair-fee">Combined fee in cents</label>
              <input id="pair-fee" type="range" min="0" max="24" step="1" value="${publishedFee}">
            </div>
            <p data-ladder-result role="status" class="lab-result"></p>
            <p class="lab-note">The replay models a ${publishedFee}¢ fee across the two legs. Move the slider to explore other fee assumptions. <a href="https://github.com/Ronak-Mahajan/prediction-markets-lab/blob/f1fd8b241df5d570330c23c615da60f7539d4402/results/README.md#L32">Archived replay result</a></p>
          </div>
        </div>
      </section>`;

    const feeControl = lab.querySelector("#pair-fee");
    const result = lab.querySelector("[data-ladder-result]");
    const bar = lab.querySelector(".pair-bar");
    const feeSeg = lab.querySelector(".pb-fee");
    let drawn = false;
    const update = () => {
      const fee = Number(feeControl.value);
      result.textContent = "At a combined fee of " + fee + "¢, the minimum modeled margin is " + signed.format(grossDifference - fee) + "¢.";
      bar.style.setProperty("--fee", String(fee));
      bar.classList.toggle("under", grossDifference - fee < 0);
      if (drawn && inst) inst.flash(feeSeg);
      drawn = true;
    };
    feeControl.addEventListener("input", update);
    update();
  }

  const project = location.pathname.split("/").filter(Boolean).at(-1)?.replace(/\.html$/, "");
  if (project === "crypto-microstructure") renderCrypto();
  if (project === "prediction-markets-lab") renderPrediction();
})();
