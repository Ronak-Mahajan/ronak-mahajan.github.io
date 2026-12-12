/* home.js (v2): the home page's only glue. Filters, views and the Aether panels are CSS radios
   (they work without this file); here the filter status is announced and an anchor that names a
   filtered-out project shows all work first. The instrument starts by importing it. */
import { refresh } from "./instrument.js?v=inst-3";

const status = document.querySelector("[data-filter-status]");
const filters = Array.from(document.querySelectorAll('input[name="filter"]'));
const rows = Array.from(document.querySelectorAll(".rows > .row"));
const shown = () => rows.filter((row) => row.getClientRects().length > 0).length;

for (const input of filters) {
  input.addEventListener("change", () => {
    const n = shown();
    if (status) status.textContent = n + (n === 1 ? " project shown" : " projects shown");
    refresh();
  });
}
for (const input of document.querySelectorAll('input[name="view"], input[name="ae-view"]')) input.addEventListener("change", refresh);

// An anchor to a project that the current filter hides: show all work, then go there.
function reveal() {
  const id = decodeURIComponent(location.hash.slice(1));
  const target = id && document.getElementById(id);
  if (!target || !target.matches(".row") || target.getClientRects().length) return;
  const all = document.getElementById("f-all");
  if (all) all.checked = true;
  refresh();
  target.scrollIntoView();
}
addEventListener("hashchange", reveal);
reveal();
