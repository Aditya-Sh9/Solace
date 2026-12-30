import { describe, it, expect, vi } from 'vitest'
import type { Request, Response } from 'express'
import { securityHeaders } from '../security-headers'

describe('securityHeaders', () => {
  const set = vi.fn(), next = vi.fn()
  securityHeaders({} as Request, { set } as unknown as Response, next)
  const headers = set.mock.calls[0][0] as Record<string, string>

  it('stops answers from being cached, framed, sniffed or rendered', () => {
    expect(headers).toMatchObject({ 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff' })
    expect(headers['Content-Security-Policy']).toContain("default-src 'none'")
    expect(headers['Content-Security-Policy']).toContain("frame-ancestors 'none'")
  })
  it('keeps browsers on HTTPS for a year', () => { expect(headers['Strict-Transport-Security']).toMatch(/max-age=31536000/) })
  it('passes the request on', () => { expect(next).toHaveBeenCalledExactlyOnceWith() })
})
