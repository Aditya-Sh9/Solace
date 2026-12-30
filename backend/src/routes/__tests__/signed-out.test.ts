import { describe, it, expect, vi } from 'vitest'
import type { Router } from 'express'
import { callRoute } from '../../__tests__/call-route'

// Any use of the database fails the test: a signed-out request must be stopped before it.
vi.mock('../../services/prisma', () => ({ prisma: new Proxy({}, { get: (_t, table) => { throw new Error(`touched ${String(table)}`) } }) }))

import checkin from '../checkin'
import dashboard from '../dashboard'
import insights from '../insights'
import journal from '../journal'
import onboarding from '../onboarding'
import patterns from '../patterns'
import profile from '../profile'
import wellness from '../wellness'

const routers: Record<string, Router> = { checkin, dashboard, insights, journal, onboarding, patterns, profile, wellness }

// Read from the routers themselves, so a route added later is covered without touching this file.
const routes = Object.entries(routers).flatMap(([name, router]) =>
  (router.stack as unknown as { route?: { path: string; methods: Record<string, boolean> } }[])
    .filter(layer => layer.route)
    .flatMap(({ route }) => Object.keys(route!.methods).map(m => [m.toUpperCase(), name, route!.path] as const)))

describe('signed out', () => {
  it('knows about every route', () => { expect(routes.length).toBeGreaterThanOrEqual(24) })

  it.each(routes)('%s /api/%s%s answers 401', async (method, name, path) => {
    expect((await callRoute(routers[name], method, path.replace(':id', 'x'), { user: null, body: {} })).status).toBe(401)
  })
})
