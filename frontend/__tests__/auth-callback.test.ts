import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'

const exchangeCodeForSession = vi.hoisted(() => vi.fn())
vi.mock('@/src/lib/supabase/server', () => ({ createClient: async () => ({ auth: { exchangeCodeForSession } }) }))

import { GET } from '../app/auth/callback/route'

const NOW = new Date('2026-12-22T12:00:00Z')
async function arrive(query: string, intent?: string) {
  const res = await GET(new NextRequest(`https://solace.test/auth/callback${query}`, { headers: intent ? { cookie: `solace-oauth-intent=${intent}` } : {} }))
  return { to: res.headers.get('location'), intentCookie: res.cookies.get('solace-oauth-intent')?.value }
}
const account = (secondsOld: number | null) => exchangeCodeForSession.mockResolvedValue({
  data: { user: secondsOld === null ? null : { created_at: new Date(NOW.getTime() - secondsOld * 1000).toISOString() } }, error: null })

beforeEach(() => { vi.resetAllMocks(); vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(NOW); vi.spyOn(console, 'error').mockImplementation(() => {}); account(5) })
afterEach(() => { vi.useRealTimers() })

describe('coming back from Google', () => {
  it('trades the code for a session and goes to onboarding', async () => {
    expect((await arrive('?code=abc', 'login')).to).toBe('https://solace.test/onboarding')
    expect(exchangeCodeForSession).toHaveBeenCalledExactlyOnceWith('abc')
  })
  it.each([
    ['signed up with an account that already existed', 'signup', 3600, '/onboarding?returning=1'],
    ['signed up for the first time',                   'signup', 5,    '/onboarding'],
    ['a plain login to an old account',                'login',  3600, '/onboarding'],
    ['an unknown account age',                         'signup', null, '/onboarding'],
  ])('%s', async (_name, intent, age, path) => {
    account(age)
    expect((await arrive('?code=abc', intent)).to).toBe(`https://solace.test${path}`)
  })
  it.each([['they pressed cancel', '?error=access_denied'], ['no code', ''], ['an error next to a code', '?code=abc&error=x']])('%s: back to login, nothing traded', async (_name, query) => {
    expect((await arrive(query)).to).toBe('https://solace.test/login?error=oauth')
    expect(exchangeCodeForSession).not.toHaveBeenCalled()
  })
  it('a used or expired code goes back to login', async () => {
    exchangeCodeForSession.mockResolvedValue({ data: {}, error: { message: 'expired' } })
    expect((await arrive('?code=old')).to).toBe('https://solace.test/login?error=oauth')
  })
  it('cannot be used to send someone to another site', async () => {
    for (const q of ['next=https://evil.test', 'redirect=//evil.test', 'returning=1&next=/x']) expect((await arrive(`?code=abc&${q}`)).to).toBe('https://solace.test/onboarding')
  })
  it('forgets which button was pressed, whatever happened', async () => {
    expect((await arrive('?code=abc', 'signup')).intentCookie).toBe('')
    expect((await arrive('?error=x', 'signup')).intentCookie).toBe('')
  })
})
