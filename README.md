# Our Journey (ການເດີນທາງຂອງເຮົາ)

An interactive digital scrapbook: a timeline of postcards you flip over, a photo
album you page through, and a letter in a sealed envelope.

## Run it

```bash
npm install
npm start          # http://localhost:4173
```

`Our Journey.dc.html` is the page; the server publishes it along with `assets/`,
`uploads/` and `support.js`. `PORT` overrides the port.

The site is also publishable as plain static files — that is what the
`Dockerfile` does, serving the same directory with nginx.

## Journeys

Add `?journey=<id>` (or send the `aj_journey` cookie / `x-journey-id` header)
and the page renders that journey's postcards, spreads and letter instead of
the authored ones. Journeys live in a small JSON store under `var/`.

See [AGENTS.md](AGENTS.md) for how Autonoma seeds journeys for end-to-end tests.
