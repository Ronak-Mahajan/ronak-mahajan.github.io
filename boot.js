/* boot.js: runs before first paint on every page (classic, sync, in <head>).
   Sets js / calm / fonts-wait / calibrating, applies a saved scheme, and names the
   elements that travel in a cross-document view transition. */
(function () {
  var d = document.documentElement, cl = d.classList;
  cl.add("js");
  try {
    var s = localStorage.getItem("scheme");
    if (s === "light" || s === "dark") d.dataset.scheme = s;
  } catch (e) {}
  var calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (calm) cl.add("calm");

  // Hold text (never the chrome) until the faces are in (the italic is requested here, not
  // preloaded): 450 ms at most.
  // instrument.css un-hides it at 900 ms regardless, in case this never finishes.
  var faces = ["400 1em Paper", "italic 400 1em Paper", "300 1em Gauge", "400 1em Gauge"];
  if (document.fonts && document.fonts.load) {
    var have = true;
    try { have = faces.every(function (f) { return document.fonts.check(f); }); } catch (e) {}
    if (!have) {
      cl.add("fonts-wait");
      var shown = function () { cl.remove("fonts-wait"); };
      Promise.all(faces.map(function (f) { return document.fonts.load(f); })).then(shown, shown);
      setTimeout(shown, 450);
    }
  }

  // The calibration runs once per session, on a fresh arrival from outside the site.
  var nav = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
  var internal = false, done = false;
  try { internal = !!document.referrer && new URL(document.referrer).origin === location.origin; } catch (e) {}
  try { done = sessionStorage.getItem("calibrated") === "1"; } catch (e) {}
  if (d.hasAttribute("data-intro") && !calm && !internal && !done && !location.hash && (!nav || nav.type !== "back_forward")) {
    cl.add("calibrating");
  }

  // Shared elements: a home row's title and figure travel into the project head.
  var plate = /projects\/([\w-]+)\.html/;
  function row(url) {
    var m = plate.exec(url || "");
    var el = m && document.getElementById(m[1]);
    return el && el.classList.contains("row") ? el : null;
  }
  function inView(el) {
    var b = el.getBoundingClientRect();
    return b.bottom > 0 && b.top < innerHeight && b.width > 0;
  }
  addEventListener("pageswap", function (e) {
    if (!e.viewTransition) return;
    cl.add("vt-out");
    var to = e.activation && e.activation.entry && e.activation.entry.url;
    // A link into the middle of a page (a #fragment) lands away from its head: no morph.
    var r = to && !/#./.test(to) && row(to);
    if (r) r.classList.add("vt-source");
    // A shared figure or title that is not on screen has nothing to carry: it rides the reveal.
    var named = document.querySelectorAll(".plate-reading, #aether-title, h1.ae-title, .vt-source .row-fig");
    for (var i = 0; i < named.length; i++) if (!inView(named[i])) named[i].classList.add("vt-off");
    // The Aether title has a partner only between home and the Aether page.
    var path = "";
    try { path = new URL(to).pathname; } catch (err) {}
    var toAether = /\/aether\.html$/.test(path), toHome = /\/(index\.html)?$/.test(path);
    var at = document.querySelector("#aether-title, h1.ae-title");
    if (at && !(at.id === "aether-title" ? toAether : toHome)) at.classList.add("vt-off");
  });
  // The first reading a page arrives at: the row a project page morphs back into, the first
  // visible reading inside a #fragment target, or the page's rest reading.
  function firstIn(t) {
    if (!t) return null;
    if (t.classList.contains("r")) return t;
    var rs = t.querySelectorAll(".r");
    for (var i = 0; i < rs.length; i++) if (rs[i].getClientRects().length) return rs[i];
    return null;
  }
  addEventListener("pagereveal", function (e) {
    if (!e.viewTransition) return;
    // The page arrives through a transition: show the chrome at once so the dock stays put;
    // instrument.js takes over within a frame or two.
    cl.add("inst", "vt-in");
    var from = "", trav = false;
    try { from = navigation.activation.from.url || ""; trav = navigation.activation.navigationType === "traverse"; } catch (err) {}
    var r = row(from);
    if (r && location.hash && location.hash !== "#" + r.id) r = null;
    if (r) { d.dataset.vt = "back"; d.dataset.arrive = r.id; r.classList.add("vt-source"); }
    // The persistent dock shows the reading this page arrives at from the first frame.
    var hashT = null;
    try { hashT = location.hash && document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch (err) {}
    var el = (r && r.querySelector(".r")) || firstIn(hashT) || (!location.hash && !trav && document.querySelector(".r[data-rest]"));
    var v = document.querySelector(".readout .ro-val-t");
    if (el && v) {
      while (v.firstChild) v.removeChild(v.firstChild);
      for (var k = 0; k < el.childNodes.length; k++) v.appendChild(el.childNodes[k].cloneNode(true));
      v.style.setProperty("--len", el.textContent.trim().length || 1);
      var w = document.querySelector(".readout .ro-win"), wh = document.querySelector(".readout .ro-what");
      if (w) w.textContent = el.getAttribute("data-w") || "";
      if (wh) wh.textContent = el.getAttribute("data-what") || "";
      var dk = document.querySelector(".readout");
      if (dk) dk.classList.add("reading");
    } else {
      var lb = document.querySelector(".readout .ro-label"), dk2 = document.querySelector(".readout");
      if (lb) lb.textContent = "Held";
      if (dk2) dk2.classList.add("held");
    }
    e.viewTransition.finished.finally(function () {
      cl.remove("vt-in");
      delete d.dataset.vt;
      if (r) r.classList.remove("vt-source");
    });
    setTimeout(function () { if (!window.instrument) cl.remove("inst"); }, 2500);
  });
  addEventListener("pageshow", function (e) {
    if (!e.persisted) return;
    cl.remove("vt-out", "vt-in");
    var off = document.querySelectorAll(".vt-off");
    for (var j = 0; j < off.length; j++) off[j].classList.remove("vt-off");
    delete d.dataset.vt;
    var stale = document.querySelectorAll(".vt-source");
    for (var i = 0; i < stale.length; i++) stale[i].classList.remove("vt-source");
  });
})();
