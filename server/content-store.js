// The site's data layer.
//
// "Our Journey" ships its own memories as authored markup inside
// `Our Journey.dc.html`. Anything created at runtime — an extra journey, a
// seeded one — lives here instead: a small JSON-file store with the tables the
// page renders from, and the uniqueness rules that keep two journeys from
// colliding.
//
// Tables:
//   journeys      id
//   postcards     slug, journeyId -> journeys.id
//   albumSpreads  slug, journeyId -> journeys.id
//   letters       slug, journeyId -> journeys.id
//
// Unique constraints (enforced here, since a JSON file cannot enforce them):
//   journeys.id
//   postcards.slug                    albumSpreads.slug          letters.slug
//   postcards(journeyId, sequenceNum) albumSpreads(journeyId, pageIndex)
//   letters.journeyId                 (a journey ends in exactly one letter)

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

export const STORE_PATH =
  process.env.JOURNEY_STORE_PATH || path.join(repoRoot, 'var', 'content-store.json')

const TABLES = ['journeys', 'postcards', 'albumSpreads', 'letters']

export class UniqueConstraintError extends Error {
  constructor(table, columns, value) {
    super(
      `unique constraint violated on ${table}(${columns.join(', ')}): ${JSON.stringify(value)}`,
    )
    this.name = 'UniqueConstraintError'
    this.table = table
    this.columns = columns
  }
}

function emptyStore() {
  return { journeys: [], postcards: [], albumSpreads: [], letters: [] }
}

function read() {
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8')
    const parsed = JSON.parse(raw)
    const store = emptyStore()
    for (const table of TABLES) {
      if (Array.isArray(parsed[table])) store[table] = parsed[table]
    }
    return store
  } catch (err) {
    if (err.code === 'ENOENT') return emptyStore()
    throw err
  }
}

function write(store) {
  fs.mkdirSync(path.dirname(STORE_PATH), { recursive: true })
  // Write-then-rename so a reader never sees a half-written file.
  const tmp = `${STORE_PATH}.${process.pid}.tmp`
  fs.writeFileSync(tmp, `${JSON.stringify(store, null, 2)}\n`, 'utf8')
  fs.renameSync(tmp, STORE_PATH)
}

// Node is single-threaded and every mutation below is a synchronous
// read-modify-write, so concurrent requests serialise on the event loop.
function mutate(fn) {
  const store = read()
  const result = fn(store)
  write(store)
  return result
}

function assertUnique(rows, table, columns, row) {
  const clash = rows.some((existing) => columns.every((col) => existing[col] === row[col]))
  if (clash) {
    throw new UniqueConstraintError(
      table,
      columns,
      columns.map((col) => row[col]).join(' / '),
    )
  }
}

const UNIQUE = {
  journeys: [['id']],
  postcards: [['slug'], ['journeyId', 'sequenceNum']],
  albumSpreads: [['slug'], ['journeyId', 'pageIndex']],
  letters: [['slug'], ['journeyId']],
}

export function insert(table, row) {
  if (!TABLES.includes(table)) throw new Error(`unknown table: ${table}`)
  return mutate((store) => {
    for (const columns of UNIQUE[table]) assertUnique(store[table], table, columns, row)
    const record = { ...row, createdAt: new Date().toISOString() }
    store[table].push(record)
    return record
  })
}

export function find(table, predicate) {
  return read()[table].filter(predicate)
}

export function findOne(table, predicate) {
  return read()[table].find(predicate) ?? null
}

export function remove(table, predicate) {
  return mutate((store) => {
    const before = store[table].length
    store[table] = store[table].filter((row) => !predicate(row))
    return before - store[table].length
  })
}

/**
 * Delete a journey and everything under it. This is the cascade the
 * per-table deletes would otherwise have to reproduce by hand, and it is
 * idempotent: deleting a journey that is already gone removes nothing and
 * throws nothing.
 */
export function removeJourneyCascade(journeyId) {
  if (!journeyId) return { journeys: 0, postcards: 0, albumSpreads: 0, letters: 0 }
  return mutate((store) => {
    const deleted = {}
    for (const table of TABLES) {
      const before = store[table].length
      store[table] = store[table].filter((row) =>
        table === 'journeys' ? row.id !== journeyId : row.journeyId !== journeyId,
      )
      deleted[table] = before - store[table].length
    }
    return deleted
  })
}

export function snapshot() {
  return read()
}
