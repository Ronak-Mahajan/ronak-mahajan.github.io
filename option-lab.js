(() => {
  const root = document.getElementById("project-lab");
  root.innerHTML = `<section class="replay-demo"><h2>Two paths, one closing price</h2>
  <p>Both illustrative paths finish at $110. This arithmetic Asian call pays on the average of five observations. Move the middle observation to see why the path matters.</p>
  <label for="fixing">Third observation <output for="fixing"></output></label>
  <input id="fixing" type="range" min="60" max="140" value="85" step="1">
  <figure class="fixing-chart"><figcaption>Five observed prices per path, in dollars</figcaption><div class="fixing-bars"></div></figure>
  <p role="status"></p><p>Strike $100. These are payoffs at expiry. The linked pricing dashboard estimates contract value before expiry.</p></section>`;
  const input = root.querySelector("input");
  const observations = [100, 100, 100, 100, 110];
  function draw() {
    const price = Number(input.value);
    const path = [100, 100, price, 100, 110];
    root.querySelector("output").textContent = "$" + price;
    root.querySelector(".fixing-bars").innerHTML = path.map((v, i) =>
      `<div><div class="bar-pair"><i style="height:${observations[i]/1.4}%"></i><i style="height:${v/1.4}%"></i></div><small>${observations[i]} / ${v}</small></div>`).join("");
    const mean = path.reduce((sum, v) => sum + v, 0) / path.length;
    root.querySelector("[role=status]").textContent = "Reference path (green): average $102, payoff $2. Your path (copper): average $" + mean.toFixed(2) + ", payoff $" + Math.max(mean - 100, 0).toFixed(2) + ".";
  }
  input.addEventListener("input", draw);
  draw();
})();
