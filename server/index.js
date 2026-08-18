// Serves "Our Journey".
//
// Everything under the repo root is served as it sits on disk — the same files
// the nginx image in the Dockerfile publishes. The one thing this server adds
// is journeys: name one (query string, header or cookie) and the page comes
// back with that journey's postcards, album spreads and letter in place of the
// authored ones.

import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { getJourney } from './journey-service.js'
import { renderJourney } from './render.js'
import { JOURNEY_COOKIE, JOURNEY_HEADER, autonomaHandler } from './autonoma/handler.js'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const INDEX_FILE = path.join(repoRoot, 'Our Journey.dc.html')
const PORT = Number(process.env.PORT || 4173)
const AUTONOMA_PATH = '/api/autonoma'

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
}

function parseCookies(header) {
  const jar = {}
  for (const part of (header || '').split(';')) {
    const eq = part.indexOf('=')
    if (eq === -1) continue
    jar[part.slice(0, eq).trim()] = decodeURIComponent(part.slice(eq + 1).trim())
  }
  return jar
}

/** Which journey is this request asking for? */
function journeyIdFor(req, url) {
  return (
    url.searchParams.get('journey') ||
    req.headers[JOURNEY_HEADER] ||
    parseCookies(req.headers.cookie)[JOURNEY_COOKIE] ||
    null
  )
}

function servePage(req, res, url) {
  const html = fs.readFileSync(INDEX_FILE, 'utf8')
  const journey = getJourney(journeyIdFor(req, url))
  const body = renderJourney(html, journey)
  res.writeHead(200, {
    'Content-Type': CONTENT_TYPES['.html'],
    'Cache-Control': 'no-store',
  })
  res.end(body)
}

function serveStatic(res, pathname) {
  const relative = decodeURIComponent(pathname).replace(/^\/+/, '')
  const filePath = path.join(repoRoot, relative)
  // Never serve outside the site, and never serve the server's own guts.
  if (!filePath.startsWith(repoRoot + path.sep) || relative.startsWith('server/')) {
    res.writeHead(403).end('Forbidden')
    return
  }
  let stat
  try {
    stat = fs.statSync(filePath)
  } catch {
    res.writeHead(404).end('Not Found')
    return
  }
  if (!stat.isFile()) {
    res.writeHead(404).end('Not Found')
    return
  }
  res.writeHead(200, {
    'Content-Type': CONTENT_TYPES[path.extname(filePath).toLowerCase()] || 'application/octet-stream',
    'Content-Length': stat.size,
  })
  fs.createReadStream(filePath).pipe(res)
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`)

  if (url.pathname === AUTONOMA_PATH) {
    if (!autonomaHandler) {
      res.writeHead(503, { 'Content-Type': CONTENT_TYPES['.json'] })
      res.end(JSON.stringify({ error: 'AUTONOMA_SHARED_SECRET is not set', code: 'NOT_CONFIGURED' }))
      return
    }
    if (req.method !== 'POST') {
      res.writeHead(405, { Allow: 'POST' }).end('Method Not Allowed')
      return
    }
    autonomaHandler(req, res)
    return
  }

  if (url.pathname === '/healthz') {
    res.writeHead(200, { 'Content-Type': CONTENT_TYPES['.json'] })
    res.end(JSON.stringify({ ok: true }))
    return
  }

  if (url.pathname === '/' || url.pathname === '/index.html') {
    servePage(req, res, url)
    return
  }

  serveStatic(res, url.pathname)
})

server.listen(PORT, () => {
  console.log(`Our Journey is on http://localhost:${PORT}`)
  console.log(
    autonomaHandler
      ? `Autonoma endpoint: POST http://localhost:${PORT}${AUTONOMA_PATH}`
      : 'Autonoma endpoint disabled (AUTONOMA_SHARED_SECRET is not set)',
  )
})
