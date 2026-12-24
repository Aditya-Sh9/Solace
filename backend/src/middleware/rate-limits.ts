import type { Request } from 'express'
import rateLimit, { ipKeyGenerator } from 'express-rate-limit'

// Everything behind a login is limited per person. Keying on the address alone put every user in one
// shared bucket behind Render's proxy, so a few busy (or hostile) callers could lock everyone out.

const MINUTE = 60 * 1000
const SLOW_DOWN = { data: null, error: 'Too many requests — please slow down a little.' }

const common = {
  standardHeaders: 'draft-7' as const,
  legacyHeaders:   false,
  message:         SLOW_DOWN,
  // TRUST_PROXY_HOPS is a deliberate setting (config/env.ts), so the library needn't warn about it.
  validate:        { xForwardedForHeader: false },
}

const byUser = (req: Request) => req.user?.userId ?? ipKeyGenerator(req.ip ?? '')

/**
 * Runs before auth, so all it knows is an address, which may be shared by everyone behind a proxy.
 * Only a coarse ceiling to protect the token check; the per-person limits below do the real work.
 */
export const addressLimiter = rateLimit({ ...common, windowMs: 15 * MINUTE, limit: 1500 })

/** Everything one person does, reads included. */
export const userLimiter = rateLimit({ ...common, windowMs: 15 * MINUTE, limit: 300, keyGenerator: byUser })

/** Saves only. Opening a page must never use up someone's ability to save. */
export const writeLimiter = (perHour: number) => rateLimit({
  ...common,
  windowMs:     60 * MINUTE,
  limit:        perHour,
  keyGenerator: byUser,
  skip:         req => req.method === 'GET',
})
