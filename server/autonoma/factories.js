// Autonoma factories.
//
// One per entity the site renders. Each one calls the same creation path the
// server itself uses (`server/journey-service.js`), so a seeded postcard gets
// the derived stamp, the numbered label and the asset check a hand-written row
// would skip.
//
// Scope: every record hangs off a journey, and the journey id defaults to the
// test run id — so one run's content never lands inside another's. Teardown
// deletes that journey and lets the cascade take the rest, which also removes
// anything a test created mid-run.

import { defineFactory } from '@autonoma-ai/sdk'
import { z } from 'zod'
import {
  ENVELOPE_COLORS,
  createAlbumSpread,
  createLetter,
  createPostcard,
  deleteJourney,
} from '../journey-service.js'

/** The scoping root every entity is filed under. */
export const SCOPE_FIELD = 'journeyId'

// The journey a record belongs to. Recipes leave it out and get the test run's
// own journey; it is in the schema so the scope is visible on `discover`.
const journeyId = z.string().optional()

const scopedRef = z.object({ id: z.string(), journeyId: z.string() })

/** Every entity tears down the same way: drop the journey, cascade the rest. */
const teardownJourney = async (record) => {
  deleteJourney(record.journeyId)
}

export const Postcard = defineFactory({
  inputSchema: z.object({
    journeyId,
    slug: z.string(),
    sequenceNum: z.number().int().min(1),
    dateLabel: z.string(),
    location: z.string(),
    title: z.string(),
    noteContent: z.string(),
    rotationDegrees: z.number(),
    imageUrl: z.string(),
  }),
  refSchema: scopedRef,
  create: async (data, ctx) => {
    const postcard = createPostcard({ ...data, journeyId: data.journeyId ?? ctx.testRunId })
    return { id: postcard.slug, journeyId: postcard.journeyId }
  },
  teardown: teardownJourney,
})

export const AlbumSpread = defineFactory({
  inputSchema: z.object({
    journeyId,
    slug: z.string(),
    pageIndex: z.number().int().min(0),
    leftPageText: z.string(),
    rightPageImageUrl: z.string(),
  }),
  refSchema: scopedRef,
  create: async (data, ctx) => {
    const spread = createAlbumSpread({ ...data, journeyId: data.journeyId ?? ctx.testRunId })
    return { id: spread.slug, journeyId: spread.journeyId }
  },
  teardown: teardownJourney,
})

export const Letter = defineFactory({
  inputSchema: z.object({
    journeyId,
    slug: z.string(),
    envelopeColor: z.enum(ENVELOPE_COLORS),
    greeting: z.string(),
    mainMessage: z.string(),
    questionText: z.string(),
    button1Label: z.string(),
    button2Label: z.string(),
  }),
  refSchema: scopedRef,
  create: async (data, ctx) => {
    const letter = createLetter({ ...data, journeyId: data.journeyId ?? ctx.testRunId })
    return { id: letter.slug, journeyId: letter.journeyId }
  },
  teardown: teardownJourney,
})

export const factories = { Postcard, AlbumSpread, Letter }
