import { z } from 'zod'

// Shape only. Whether a phrasing may be used is decided by phrases/check.ts.
export const phraseResponseSchema = z.object({
  phrases: z.array(z.object({
    topic: z.string(),
    title: z.string().trim().nullish().transform(t => t || null),
    body:  z.string().trim(),
  })).min(1).max(100),
})
