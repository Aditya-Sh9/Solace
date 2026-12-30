import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const getJournalSalt = vi.hoisted(() => vi.fn())
const crypto_ = vi.hoisted(() => ({ deriveKey: vi.fn(), cacheKey: vi.fn(), clearCachedKey: vi.fn() }))
vi.mock('@/src/lib/api/journal', () => ({ getJournalSalt }))
vi.mock('@/src/lib/journal-crypto', () => crypto_)

import { prepareJournalKey, forgetJournalKey } from '../journal-key'

const salt = (keyKind: string | null) => ({ data: { salt: 's', keyKind }, error: null })
/** An answer from the server that arrives when the test says so. */
const later = () => { let send!: (v: unknown) => void; getJournalSalt.mockReturnValueOnce(new Promise(r => { send = r })); return send }

beforeEach(() => { vi.resetAllMocks(); vi.useFakeTimers(); crypto_.deriveKey.mockImplementation(async (p: string) => `key:${p}`) })
afterEach(() => { vi.useRealTimers() })

describe('prepareJournalKey', () => {
  it.each(['PASSWORD', null])('keeps a key made from the password (kind: %s)', async kind => {
    getJournalSalt.mockResolvedValue(salt(kind))
    await prepareJournalKey('pw')
    expect(crypto_.deriveKey).toHaveBeenCalledWith('pw', 's')
    expect(crypto_.cacheKey).toHaveBeenCalledWith('key:pw')
  })
  // Pages written with it would never open with the passphrase again.
  it('never makes a password key for a journal locked with a passphrase', async () => {
    getJournalSalt.mockResolvedValue(salt('PASSPHRASE'))
    await prepareJournalKey('pw')
    expect(crypto_.deriveKey).not.toHaveBeenCalled()
    expect(crypto_.cacheKey).not.toHaveBeenCalled()
  })
  it.each([
    ['the server says no',   () => getJournalSalt.mockResolvedValue({ data: null, error: 'x' })],
    ['the request fails',    () => getJournalSalt.mockRejectedValue(new Error('x'))],
    ['the key cannot be made', () => { getJournalSalt.mockResolvedValue(salt(null)); crypto_.deriveKey.mockRejectedValue(new Error('x')) }],
  ])('signing in still works when %s', async (_name, arrange) => {
    arrange()
    await expect(prepareJournalKey('pw')).resolves.toBeUndefined()
    expect(crypto_.cacheKey).not.toHaveBeenCalled()
  })

  it('waits 2.5 seconds for a sleepy server, then lets them in and finishes in the background', async () => {
    const send = later()
    let isIn = false
    const signIn = prepareJournalKey('pw').then(() => { isIn = true })
    await vi.advanceTimersByTimeAsync(2499)
    expect(isIn).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    await signIn
    send(salt(null))
    await vi.advanceTimersByTimeAsync(0)
    expect(crypto_.cacheKey).toHaveBeenCalledWith('key:pw')
  })

  it('a key that arrives after signing out is thrown away', async () => {
    const send = later()
    const signIn = prepareJournalKey('pw')
    await vi.advanceTimersByTimeAsync(2500)
    await signIn
    forgetJournalKey()
    send(salt(null))
    await vi.advanceTimersByTimeAsync(0)
    expect(crypto_.cacheKey).not.toHaveBeenCalled()
    expect(crypto_.clearCachedKey).toHaveBeenCalledOnce()
  })
  it("one person's late key never replaces the next person's", async () => {
    const send = later()
    const first = prepareJournalKey('first')
    getJournalSalt.mockResolvedValue(salt(null))
    await prepareJournalKey('second')
    send(salt(null))
    await first
    expect(crypto_.cacheKey.mock.calls).toEqual([['key:second']])
  })
})
