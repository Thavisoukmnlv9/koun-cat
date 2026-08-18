// The Autonoma endpoint: POST /api/autonoma.
//
// The SDK owns the protocol — HMAC verification, dependency ordering, the
// signed teardown token. All this file supplies is the factory registry, the
// scope field, and the credential the test runner needs to land on the journey
// that was just seeded.

import crypto from 'node:crypto'
import { createNodeHandler } from '@autonoma-ai/server-node'
import { SCOPE_FIELD, factories } from './factories.js'

/** The cookie that tells the server which journey to render. */
export const JOURNEY_COOKIE = 'aj_journey'

/** The header equivalent, for runners that prefer not to carry cookies. */
export const JOURNEY_HEADER = 'x-journey-id'

const sharedSecret = process.env.AUTONOMA_SHARED_SECRET

// The signing secret only this server knows; Autonoma never sees it. When the
// environment does not carry one, derive it from the shared secret — the
// derivation is deterministic, so a refs token still verifies after a restart,
// and it can never come out equal to the shared secret itself.
const signingSecret =
  process.env.AUTONOMA_SIGNING_SECRET ||
  (sharedSecret
    ? crypto.createHmac('sha256', sharedSecret).update('autonoma:refs-signing').digest('hex')
    : undefined)

export const autonomaEnabled = Boolean(sharedSecret)

export const autonomaHandler = autonomaEnabled
  ? createNodeHandler({
      scopeField: SCOPE_FIELD,
      sharedSecret,
      signingSecret,
      factories,
      /**
       * The site has no accounts to log into — what a visitor needs is the
       * journey whose memories they were sent. That journey id is the
       * credential: the server reads it off the cookie (or the header) and
       * serves that journey's postcards, album and letter. Handing the runner
       * a real, freshly seeded id is what makes the seeded page reachable.
       */
      auth: async (_user, context) => ({
        cookies: [
          {
            name: JOURNEY_COOKIE,
            value: context.scopeValue,
            path: '/',
            sameSite: 'lax',
            httpOnly: false,
          },
        ],
        headers: { [JOURNEY_HEADER]: context.scopeValue },
      }),
    })
  : null
