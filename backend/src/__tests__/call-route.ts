import type { Router } from 'express'

export const ME = { userId: 'user-1', email: 'me@example.com' }

interface Options {
  body?:    unknown
  headers?: Record<string, string>
  user?:    typeof ME | null   // null = nobody is signed in
}

/** Runs one request through a router in memory: no server, no port. */
export function callRoute(router: Router, method: string, url: string, { body, headers = {}, user = ME }: Options = {}) {
  const lower = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]))
  const req = {
    method, url, originalUrl: url, body,
    query:   Object.fromEntries(new URL(url, 'http://test.invalid').searchParams),
    headers: lower,
    get:     (name: string) => lower[name.toLowerCase()],
    ...(user && { user }),
  }
  return new Promise<{ status: number; body: any }>((resolve, reject) => {
    let status = 200
    const res = {
      status(code: number) { status = code; return res },
      json(payload: unknown) { resolve({ status, body: payload }); return res },
    }
    const next = (err?: unknown) => reject(err ?? new Error(`No route for ${method} ${url}`))
    ;(router as unknown as (q: unknown, s: unknown, n: typeof next) => void)(req, res, next)
  })
}

export const day = (iso: string) => new Date(`${iso}T00:00:00Z`)
