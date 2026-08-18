# Our Journey — notes for agents

A single-page memory site. `Our Journey.dc.html` is the page, `support.js` is the
runtime that mounts it, and `assets/` + `uploads/` hold the photos.

`server/` serves all of that (`npm start`, port 4173) and adds journeys: a
journey is a set of postcards, album spreads and a letter kept in
`server/content-store.js` and rendered into the page by `server/render.js` when
a request names one (`?journey=<id>`, an `x-journey-id` header, or the
`aj_journey` cookie). With no journey named, the page is served exactly as
authored.

## Autonoma test data

[Autonoma](https://docs.autonoma.app) generates end-to-end tests and runs them
against a preview of this site. Before each run it seeds the data those tests
need by calling `POST /api/autonoma`, which hands each record to a factory in
`server/autonoma/factories.js`; the factories go through
`server/journey-service.js` — the same creation path the site itself uses — so a
seeded postcard gets the real derived stamp, plate label and asset check. Every
record is filed under a journey named after the test run, and teardown deletes
that journey and cascades.

When you add or change a model, or change the code that creates one, add or
update the matching factory so the seeded data stays truthful. A new required
field with no factory entry fails the next test run, not the next deploy.
