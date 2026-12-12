# Ronak Mahajan’s engineering portfolio

Published at https://ronak-mahajan.github.io/.

This repository serves the static portfolio through GitHub Pages. There is no build step, no framework and no
package manager: every file in the repository is served as it is.

## The idea

The site is drawn as one measuring instrument. Prose is set in a serif (Old Standard TT); every figure, unit and
label is set in a monospace (Gauge Mono, a renamed subset of IBM Plex Mono). A vermilion reading head rests in
the page margins at a fixed datum. The figure nearest the datum is captured: a pair of caliper jaws closes on it,
and the readout dock at the bottom of the screen prints the figure, what it measures and the window it was
measured over, with its limit one tap away under "Full reading". Scrolling, pointing, tapping, Tab and the dock's
arrow buttons all drive the same instrument. A figure on this site is never shown without its window, and the
page never animates a number: figures are printed as written, never counted up or scrambled.

## Pages

| Path | What it is |
| --- | --- |
| `index.html` | Home: the case index and the about section |
| `aether.html` | Aether Engine, the flagship case study, with its film, float-precision lab and galaxy-to-Moon flight |
| `projects/*.html` | One case study per project, each with its interactive lab |
| `404.html` | Served by GitHub Pages for any address with no page. Its asset paths are root-absolute (`/instrument.css`) because it can be served at any depth |
| `sitemap.xml`, `robots.txt` | For crawlers. Add a new page to `sitemap.xml` and to the smoke check’s route list |

## Files

| File | Role |
| --- | --- |
| `instrument.css`, `instrument.js` | The shared system: tokens, type, layout grid, the reading head, the caliper jaws, the readout dock, plates, callouts, loop films, section rules and page transitions. `instrument.js` is an ES module that also exposes `window.instrument` for the classic lab scripts |
| `boot.js` | Runs before first paint: marks the page as scripted, restores the saved light or dark scheme and holds the paint briefly until the fonts are in |
| `home.css`, `home.js` | The home page |
| `aether.css`, `aether.js` | The Aether page: the measures strip, the film plates, the plate callouts, the proof table's tolerance gauges and the float-precision bench (its logic is the same code `site.js` ran) |
| `case.css`, `case.js`, `*-lab.js`, `*-labs.js` | The project case studies and their labs |
| `404.css` | The not-found page (no script of its own: the caliper animation is CSS and runs once, never under reduced motion) |
| `site.js`, `style.css` | The previous generation of the site. No page loads them now; they are kept so that old addresses keep working |
| `media/` | Images, films, captions, fonts, icons and social cards |

## Running it locally

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000/. Python’s server does not serve `404.html` for missing addresses the way
GitHub Pages does; open http://localhost:8000/404.html to see it.

## Rules every page keeps

- **Facts.** Every claim, number, date, name and link is as the owner wrote it. Figures keep their measurement
  window. Generated or artist-made visuals are captioned as such.
- **Security.** Every page carries the same Content-Security-Policy meta tag:
  `default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; media-src 'self';
  font-src 'self'; connect-src https://air-quality-api.open-meteo.com; base-uri 'none'; form-action 'none';
  object-src 'none'`. There are no inline scripts and no inline event handlers.
- **No third parties.** No CDN, no analytics, no remote fonts. The one outside request is the air-quality lab’s
  call to Open-Meteo, which the policy above allows.
- **Progressive enhancement.** Every page reads in full with scripts off, with reduced motion, without WebGL,
  by keyboard, on a 390 px phone, and in light and dark. The site draws with HTML, CSS and SVG only: there is no
  canvas and no WebGL. Films load nothing until a visitor presses play, and pause when scrolled away or when the
  tab is hidden.
- **Versioning.** Every local CSS and JS address, and every `import`, carries the same `?v=` query
  (currently `?v=inst-2`). Change it everywhere at once when a shared file changes, so no visitor mixes old and new files.
- **Budget.** The home page’s first load stays under about 350 KB, excluding video, with no layout shift and
  no long tasks while scrolling. Text meets WCAG AA contrast in both schemes.

## Fonts

All fonts are self-hosted WOFF2 files in `media/` under the SIL Open Font License 1.1:

| CSS family | Files | Source |
| --- | --- | --- |
| `Paper` | `old-standard-regular.woff2`, `old-standard-italic.woff2` | Old Standard TT, subset |
| `Gauge` | `gauge-mono-light.woff2`, `gauge-mono-regular.woff2` | IBM Plex Mono, subset and renamed "Gauge Mono" because "Plex" is a Reserved Font Name |

The subsets cover the characters the pages use. A page that needs a new character needs the subsets rebuilt from
the upstream fonts first. `FONT-LICENSE.txt` keeps its original text and has the full licence of each font
appended; a font added to the site needs its licence added there too.

## Social cards and icons

Each page names a 1200 × 630 card, `media/og-<page>.png`, in `og:image` and `twitter:image`, by absolute
`https://ronak-mahajan.github.io/media/…` address, with a matching `og:image:alt`. The cards were rendered
from a local HTML template in a headless browser using the site’s own fonts and colours: the page title, its
claim, its headline figure held in the caliper jaws with what it measures, its window and its limit, each copied
word for word from the pages. The Aether card shows a real Aether Engine render and carries its caption. To
change a card, render a new 1200 × 630 PNG (under 120 KB), keep every string word for word and update the alt
text to match.

The icon set is `media/favicon.svg` (an R held in the jaws; it follows the light or dark scheme),
`media/favicon-32.png`, `media/apple-touch-icon.png` (180 px), `media/icon-192.png` and `media/icon-512.png`.
There is no web manifest, because the security policy's `default-src 'none'` would block it.

## Smoke check

`.github/workflows/portfolio-smoke.yml` runs daily and on demand against the published site. For every route it
checks that the page is served as HTML over HTTPS on the canonical host, that its security policy keeps the
key directives, that it has no inline scripts or inline event handlers, and that every script it names comes
from the same host and is served as JavaScript. It also checks that each lab is present and that plain HTTP
upgrades to HTTPS. A new page must be added to its `ROUTES` list. Its assertions are never relaxed.

To run the same checks against a local copy before pushing, serve the repository and run the workflow's script
with `ROOT` pointed at the local server. The HTTPS assertions cannot hold over plain local HTTP, so this local
variant drops only those three lines (the redirect check, the page's scheme and the script's scheme); every
other assertion runs unchanged:

```sh
python3 -m http.server 8000 &
sed -n "/python3 - <<'PY'/,/^ *PY$/p" .github/workflows/portfolio-smoke.yml | sed '1d;$d' \
  | sed 's/^          //' \
  | sed 's#"https://ronak-mahajan.github.io/"#"http://127.0.0.1:8000/"#' \
  | sed 's#assert urlsplit(response.url).scheme == "https"#pass#' \
  | sed 's#assert urlsplit(asset).scheme == "https" and #assert #' \
  | sed '/http:\/\/ronak-mahajan.github.io\//,+1d' > /tmp/smoke-local.py
python3 /tmp/smoke-local.py
kill %1
```

The published check is the one that counts; the local run only catches mistakes earlier.
