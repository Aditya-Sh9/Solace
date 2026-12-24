import type { Request, Response, NextFunction } from 'express'

// This server only ever answers with JSON, so nothing it returns should be rendered, framed or cached.
export function securityHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.set({
    'Content-Security-Policy':   "default-src 'none'; frame-ancestors 'none'",
    'X-Content-Type-Options':    'nosniff',
    'X-Frame-Options':           'DENY',
    'Referrer-Policy':           'no-referrer',
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
    'Cache-Control':             'no-store',
  })
  next()
}
