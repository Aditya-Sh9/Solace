import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

vi.mock('dotenv', () => ({ default: { config: vi.fn() } })) // the real .env must never be read here

const REQUIRED = { DATABASE_URL: 'postgresql://x', SUPABASE_URL: 'https://x.invalid', SUPABASE_SERVICE_ROLE_KEY: 'k' }
const OPTIONAL = ['PORT', 'NODE_ENV', 'TRUST_PROXY_HOPS', 'FRONTEND_URL', 'GEMINI_API_KEY', 'GEMINI_MODEL', 'ML_SERVICE_URL', 'ML_API_KEY']

async function load(vars: Record<string, string | undefined>) {
  for (const key of [...Object.keys(REQUIRED), ...OPTIONAL]) vi.stubEnv(key, undefined)
  for (const [key, value] of Object.entries({ ...REQUIRED, ...vars })) vi.stubEnv(key, value)
  vi.resetModules()
  return (await import('../env')).env
}

beforeEach(() => { vi.resetModules() })
afterEach(() => { vi.unstubAllEnvs() })

describe('env', () => {
  it('fills in safe defaults', async () => {
    expect(await load({})).toMatchObject({ PORT: 4000, NODE_ENV: 'development', TRUST_PROXY_HOPS: 0, FRONTEND_URL: 'http://localhost:3000' })
  })

  it.each(Object.keys(REQUIRED))('refuses to start without %s', async key => {
    await expect(load({ [key]: undefined })).rejects.toThrow(key)
  })

  it('reads numbers from text', async () => {
    expect(await load({ PORT: '5050', TRUST_PROXY_HOPS: '2' })).toMatchObject({ PORT: 5050, TRUST_PROXY_HOPS: 2 })
  })

  // `true` would let any caller invent their own address and dodge the limits.
  it.each(['true', '-1', '1.5', '99'])('refuses TRUST_PROXY_HOPS=%s', async value => {
    await expect(load({ TRUST_PROXY_HOPS: value })).rejects.toThrow('TRUST_PROXY_HOPS')
  })

  it('refuses a port that is not a number, and an unknown NODE_ENV', async () => {
    await expect(load({ PORT: 'abc' })).rejects.toThrow('PORT')
    await expect(load({ NODE_ENV: 'staging' })).rejects.toThrow('NODE_ENV')
  })
})
