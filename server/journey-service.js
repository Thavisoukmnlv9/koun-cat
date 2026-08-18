// Creation paths for the site's content.
//
// Everything that ends up on the page goes through these functions: they hold
// the invariants (a postcard's rotation is a small tilt, a spread's index is
// the position the album flips to, a journey has exactly one letter) and the
// fields the page renders but nobody types by hand — the stamp on the back of
// a postcard, the plate label on an album spread, the postcard number.
//
// Callers pass content; the derivation lives here, so a row written any other
// way would render wrong.

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { insert, findOne, find, remove, removeJourneyCascade } from './content-store.js'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

// The badge stamped on the back of a postcard is the month/year label
// abbreviated the way it is written by hand: "ມີນາ 2022" -> "ມ.ນ. '22".
const LAO_MONTH_ABBREVIATIONS = {
  ມັງກອນ: 'ມ.ກ.',
  ກຸມພາ: 'ກ.ພ.',
  ມີນາ: 'ມ.ນ.',
  ເມສາ: 'ມ.ສ.',
  ພຶດສະພາ: 'ພ.ພ.',
  ມິຖຸນາ: 'ມິ.ຖ.',
  ກໍລະກົດ: 'ກ.ລ.',
  ສິງຫາ: 'ສ.ຫ.',
  ກັນຍາ: 'ກ.ຍ.',
  ຕຸລາ: 'ຕ.ລ.',
  ພະຈິກ: 'ພ.ຈ.',
  ທັນວາ: 'ທ.ວ.',
}

export const ENVELOPE_COLORS = ['cream-white', 'linen', 'clay', 'sage']

export class ValidationError extends Error {
  constructor(message) {
    super(message)
    this.name = 'ValidationError'
  }
}

function required(value, field) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new ValidationError(`${field} is required`)
  }
  return value.trim()
}

/**
 * Every image on the page is an asset that ships with the site. A postcard
 * pointing at a file that is not there renders as a broken frame, so the
 * reference is checked at creation time rather than discovered in the browser.
 */
function resolveImageUrl(imageUrl, field) {
  const url = required(imageUrl, field)
  if (/^https?:\/\//i.test(url)) return url
  const relative = url.replace(/^\.?\//, '')
  if (!fs.existsSync(path.join(repoRoot, relative))) {
    throw new ValidationError(`${field} points at a missing asset: ${url}`)
  }
  return relative
}

function stampLabelFor(dateLabel) {
  const [month, year] = dateLabel.split(/\s+/)
  const abbreviation = LAO_MONTH_ABBREVIATIONS[month]
  if (!abbreviation || !/^\d{4}$/.test(year ?? '')) {
    throw new ValidationError(
      `dateLabel must read as "<ເດືອນລາວ> <ປີ>" (e.g. "ມີນາ 2022"), got: ${dateLabel}`,
    )
  }
  return `${abbreviation} '${year.slice(2)}`
}

/**
 * The scoping root. Postcards, spreads and the letter all hang off a journey,
 * and the journey is what gets deleted when the content goes away.
 */
export function ensureJourney(journeyId) {
  const id = required(journeyId, 'journeyId')
  const existing = findOne('journeys', (row) => row.id === id)
  if (existing) return existing
  return insert('journeys', { id })
}

export function createPostcard(input) {
  const journey = ensureJourney(input.journeyId)
  const slug = required(input.slug, 'slug')
  const sequenceNum = Number(input.sequenceNum)
  if (!Number.isInteger(sequenceNum) || sequenceNum < 1) {
    throw new ValidationError(`sequenceNum must be a positive integer, got: ${input.sequenceNum}`)
  }
  const rotationDegrees = Number(input.rotationDegrees ?? 0)
  if (!Number.isFinite(rotationDegrees) || Math.abs(rotationDegrees) > 12) {
    throw new ValidationError(
      `rotationDegrees is the card's tilt on the table and must be within ±12, got: ${input.rotationDegrees}`,
    )
  }
  const dateLabel = required(input.dateLabel, 'dateLabel')

  return insert('postcards', {
    slug,
    journeyId: journey.id,
    sequenceNum,
    dateLabel,
    location: required(input.location, 'location'),
    title: required(input.title, 'title'),
    noteContent: required(input.noteContent, 'noteContent'),
    rotationDegrees,
    imageUrl: resolveImageUrl(input.imageUrl, 'imageUrl'),
    // Derived: the badge on the back and the number printed above the note.
    stampLabel: stampLabelFor(dateLabel),
    numberLabel: String(sequenceNum).padStart(2, '0'),
  })
}

export function createAlbumSpread(input) {
  const journey = ensureJourney(input.journeyId)
  const slug = required(input.slug, 'slug')
  const pageIndex = Number(input.pageIndex)
  if (!Number.isInteger(pageIndex) || pageIndex < 0) {
    throw new ValidationError(
      `pageIndex is the album's flip position and must be a non-negative integer, got: ${input.pageIndex}`,
    )
  }

  return insert('albumSpreads', {
    slug,
    journeyId: journey.id,
    pageIndex,
    leftPageText: required(input.leftPageText, 'leftPageText'),
    rightPageImageUrl: resolveImageUrl(input.rightPageImageUrl, 'rightPageImageUrl'),
    // Derived: spread 0 is the inside cover; the rest are numbered plates.
    plateLabel: pageIndex === 0 ? 'ໜ້າປົກໃນ' : `ແຜ່ນທີ ${pageIndex}`,
  })
}

export function createLetter(input) {
  const journey = ensureJourney(input.journeyId)
  const envelopeColor = required(input.envelopeColor, 'envelopeColor')
  if (!ENVELOPE_COLORS.includes(envelopeColor)) {
    throw new ValidationError(
      `envelopeColor must be one of ${ENVELOPE_COLORS.join(', ')}, got: ${envelopeColor}`,
    )
  }

  return insert('letters', {
    slug: required(input.slug, 'slug'),
    journeyId: journey.id,
    envelopeColor,
    greeting: required(input.greeting, 'greeting'),
    mainMessage: required(input.mainMessage, 'mainMessage'),
    questionText: required(input.questionText, 'questionText'),
    button1Label: required(input.button1Label, 'button1Label'),
    button2Label: required(input.button2Label, 'button2Label'),
  })
}

export function deletePostcard(slug) {
  return remove('postcards', (row) => row.slug === slug)
}

export function deleteAlbumSpread(slug) {
  return remove('albumSpreads', (row) => row.slug === slug)
}

export function deleteLetter(slug) {
  return remove('letters', (row) => row.slug === slug)
}

/** Delete a journey and cascade to its postcards, spreads and letter. */
export function deleteJourney(journeyId) {
  return removeJourneyCascade(journeyId)
}

/** Load a whole journey in render order. Returns null when it has no content. */
export function getJourney(journeyId) {
  if (!journeyId) return null
  const journey = findOne('journeys', (row) => row.id === journeyId)
  if (!journey) return null
  return {
    ...journey,
    postcards: find('postcards', (row) => row.journeyId === journeyId).sort(
      (a, b) => a.sequenceNum - b.sequenceNum,
    ),
    albumSpreads: find('albumSpreads', (row) => row.journeyId === journeyId).sort(
      (a, b) => a.pageIndex - b.pageIndex,
    ),
    letter: findOne('letters', (row) => row.journeyId === journeyId),
  }
}
