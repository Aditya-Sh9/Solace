import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

interface CookieJar { setAll(cookies: { name: string; value: string; options: object }[]): void }
const getUser = vi.hoisted(() => vi.fn())
const jar = vi.hoisted(() => ({ cookies: null as CookieJar | null }))
vi.mock('@supabase/ssr', () => ({
  createServerClient: (_url: string, _key: string, o: { cookies: CookieJar }) => { jar.cookies = o.cookies; return { auth: { getUser } } },
}))

import { config, proxy } from '../proxy'

const visit    = (path: string) => proxy(new NextRequest(`https://solace.test${path}`))
const signedIn = (yes: boolean) => getUser.mockResolvedValue({ data: { user: yes ? { id: 'u' } : null } })
const goesTo   = (res: Response) => res.headers.get('location')?.replace('https://solace.test', '') ?? null

beforeEach(() => { getUser.mockReset() })

describe('signed out', () => {
  beforeEach(() => signedIn(false))
  it.each(['/dashboard', '/checkin', '/journal', '/insights', '/insights/abc', '/wellness', '/settings', '/onboarding'])('%s asks them to sign in', async path => {
    expect(goesTo(await visit(path))).toBe('/login')
  })
  it.each(['/', '/login', '/signup', '/privacy', '/auth/callback?code=x'])('%s is open', async path => { expect(goesTo(await visit(path))).toBeNull() })
})

describe('signed in', () => {
  beforeEach(() => signedIn(true))
  // The onboarding page decides where to go next. Sending people to /dashboard let new ones skip onboarding.
  it.each(['/login', '/signup'])('%s goes to /onboarding', async path => { expect(goesTo(await visit(path))).toBe('/onboarding') })
  it.each(['/dashboard', '/journal', '/onboarding', '/', '/privacy'])('%s opens', async path => { expect(goesTo(await visit(path))).toBeNull() })
})

// Supabase replaces the refresh token when it renews a session, and the old one stops working. If the
// answer leaves without the new cookie, the person is signed out a moment later.
describe('a session renewed on the way', () => {
  const renew = (user: object | null) => getUser.mockImplementation(async () => {
    jar.cookies!.setAll([{ name: 'sb-token', value: 'renewed', options: { path: '/', maxAge: 60 } }])
    return { data: { user } }
  })
  it.each([['/dashboard', null], ['/login', '/onboarding']])('%s carries the new cookie (goes to %s)', async (path, target) => {
    renew({ id: 'u' })
    const res = await visit(path)
    expect(goesTo(res)).toBe(target)
    expect(res.cookies.get('sb-token')).toMatchObject({ value: 'renewed', path: '/', maxAge: 60 })
  })
  it('cookies cleared for a dead session are cleared on the way to /login too', async () => {
    renew(null)
    const res = await visit('/journal')
    expect(goesTo(res)).toBe('/login')
    expect(res.cookies.get('sb-token')).toBeDefined()
  })
})

it('runs on pages, not on images or build files', () => {
  const matcher = new RegExp(`^${config.matcher[0]}$`)
  for (const path of ['/dashboard', '/login', '/']) expect(path).toMatch(matcher)
  for (const path of ['/_next/static/x.js', '/_next/image', '/favicon.ico', '/hero.png', '/a/b.svg']) expect(path).not.toMatch(matcher)
})
