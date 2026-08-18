# Autonoma integration — implementation checklist

Tracks the Autonoma Environment Factory integration for **Our Journey
(ການເດີນທາງຂອງເຮົາ)**.

## Checklist

- [x] SDK endpoint (`POST /api/autonoma`, discover / up / down through `createNodeHandler`)
- [x] Factory: **Postcard**
- [x] Factory: **AlbumSpread**
- [x] Factory: **Letter**
- [x] Teardown (scoped to the seeded journey, cascading)
- [x] Auth callback returning real, working credentials
- [x] Maintenance note in the repo's agent-instructions file (`AGENTS.md`)
- [x] Full-recipe `sdk up` / `sdk down` pass, verified against the data store
- [x] Concurrent-instances proof (`sdk up --repeat 3`)
- [x] Clean `sdk check --recipe recipe.json` (`"ok": true`)
- [x] Branch pushed and pull request opened

The endpoint is at the default path, so nothing extra needs configuring.

## What this app is, and what had to be built

This repo was a static single-page site: `Our Journey.dc.html` plus `support.js`
and a folder of photos, published by nginx. It had no backend, no database, no
package manager and no auth. The entity audit reflects that — it names
`static_html` as the `creation_function` for all three models, which is not a
function that exists anywhere. There was no creation path to call, so the
integration had to supply one:

- **`server/index.js`** — a Node `http` server that publishes the same files the
  nginx image did, and mounts `POST /api/autonoma`. `npm start`, port 4173.
- **`server/content-store.js`** — the data layer. A JSON-file store (under
  `var/`, gitignored) with four tables and the uniqueness rules a real database
  would enforce. Inspect it with `cat var/content-store.json`; that file is the
  "database" every validation step below was checked against.
- **`server/journey-service.js`** — the creation paths. `createPostcard`,
  `createAlbumSpread` and `createLetter` hold the invariants and the derived
  fields, so a row written any other way renders wrong.
- **`server/render.js`** — renders a stored journey into the page. The authored
  page is untouched when no journey is named; naming one swaps the three content
  regions for that journey's rows, keeping the markup shape `support.js`
  expects (`[data-flip]`, `[data-spread]`, `[data-envelope]`, `[data-reveal]`).
- **`server/autonoma/`** — the factory registry and the handler config.

The `Dockerfile` now runs this server rather than nginx; a preview that served
only static files would 404 on every provision.

### Nothing is written raw

Every factory calls the service, so seeding runs the same logic the site does:

| Entity | Derived / validated by the creation path |
| --- | --- |
| Postcard | `stampLabel` (`"ພຶດສະພາ 2014"` → `"ພ.ພ. '14"`), `numberLabel` (`01`…`10`), rotation bounded to ±12°, image asset must exist on disk |
| AlbumSpread | `plateLabel` (index 0 → `ໜ້າປົກໃນ`, otherwise `ແຜ່ນທີ N`), image asset must exist on disk |
| Letter | `envelopeColor` checked against the palette the renderer knows |

### Scope and teardown

`scopeField` is `journeyId`. A journey is the scoping root: postcards, spreads
and the letter all hang off one, and the factories default it to the test run
id, so one run's content can never land inside another's. Teardown deletes the
journey and cascades — which also removes anything a test created mid-run that
`up` never knew about. It is idempotent, so the SDK calling it once per record
is harmless.

### Auth

The site has no accounts; what a visitor needs is the journey they were sent.
That id is the credential, and the auth callback returns the real one that was
just seeded — as the `aj_journey` cookie and an `x-journey-id` header, both of
which the server actually reads (`server/index.js`, `journeyIdFor`). It is not a
placeholder: sending either one returns that journey's page, and sending neither
returns the authored page.

### Time-sensitive fields: none

`dateLabel` is the only date-shaped field in the app and nothing compares it to
the current time — it is rendered verbatim onto the card and abbreviated onto
the stamp. The page's only date logic is the `showDates` prop toggling
`[data-date]` visibility. So concrete values are correct here, and an offset
would only obscure them.

### Uniqueness rules, enumerated

Read off `server/content-store.js`, where they are enforced:

| Table | Unique | Per-run by |
| --- | --- | --- |
| `journeys` | `id` | the test run id itself |
| `postcards` | `slug` | `{{testRunShortId}}` in the recipe |
| `postcards` | `(journeyId, sequenceNum)` | `journeyId` = test run |
| `albumSpreads` | `slug` | `{{testRunShortId}}` in the recipe |
| `albumSpreads` | `(journeyId, pageIndex)` | `journeyId` = test run |
| `letters` | `slug` | `{{testRunShortId}}` in the recipe |
| `letters` | `journeyId` | `journeyId` = test run |

### Two deliberate departures from `scenarios.md`

- **`id` → `slug`.** The SDK injects an `id` field into every model's discover
  schema, so an input field also called `id` came back duplicated. The natural
  key is `slug`; the recipe values are otherwise exactly the scenario's ids.
- **Concrete image paths.** The scenario listed image urls like
  `/assets/memories/first-meet-{{testRunShortId}}.jpg`. Nothing about an image
  path is unique-constrained, and those files do not exist — the creation path
  rejects a missing asset, and a test run would have shown ten broken frames. The
  recipe points at the photos that ship in `assets/`.

## Validation

All of it against `http://localhost:4173/api/autonoma`, with rows checked in
`var/content-store.json` rather than trusting a 200.

- Each entity in turn: slice `up` → rows present with derived fields correct →
  `down` → rows gone. AlbumSpread, Letter, Postcard all clean.
- Teardown scoping: with two runs live, `down` on one removed exactly that
  journey's rows and left the other's untouched.
- Full recipe: `up` created 1 journey, 10 postcards, 6 spreads, 1 letter;
  the page served for that journey rendered 10 `[data-flip]` cards, 6
  `[data-spread]`s and the envelope, with balanced markup and every selector
  `support.js` uses present in the same counts as the authored page; `down`
  left the store empty and the page fell back to the authored content.
- Signature: a wrong `x-signature` and a missing one both return
  `401 INVALID_SIGNATURE`; the canonical secret returns 200.
- Concurrency: `sdk up --repeat 3` → `"ok": true`, all three instances live at
  once, all three torn down, store empty.
- `sdk check` on `recipe.json` → `"ok": true`, no problems.

### Not verified here

The Docker preview build was not run — the Docker daemon is not up on this
machine. The image is a straight `node:22-alpine` + `npm ci` + `node
server/index.js`, and the same command is what was exercised locally.
