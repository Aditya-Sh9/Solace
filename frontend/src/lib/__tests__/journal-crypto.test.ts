import { createCipheriv, createDecipheriv, pbkdf2Sync, randomBytes } from 'node:crypto'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { memoryStorage } from '@/src/__tests__/memory-storage'
import { deriveKey, encryptText, decryptText, cacheKey, getCachedKey, clearCachedKey } from '../journal-crypto'

const SALT  = Buffer.from('0123456789abcdef').toString('base64')
const raw   = async (key: CryptoKey) => Buffer.from(await crypto.subtle.exportKey('raw', key)).toString('hex')
// The same recipe written with Node's own crypto. If ours ever drifts from it, pages already written stop opening.
const expected = (secret: string) => pbkdf2Sync(secret, Buffer.from(SALT, 'base64'), 300_000, 32, 'sha256')

let key: CryptoKey
let storage: ReturnType<typeof memoryStorage>
beforeEach(async () => {
  storage = memoryStorage()
  vi.stubGlobal('sessionStorage', storage)
  key ??= await deriveKey('correct horse', SALT)
})
afterEach(() => { vi.unstubAllGlobals() })

describe('deriveKey', () => {
  it('is PBKDF2-SHA-256 with 300,000 rounds: change that and old pages stop opening', async () => {
    expect(await raw(key)).toBe(expected('correct horse').toString('hex'))
  })
  it('gives the same key every time, and another one for another secret or salt', async () => {
    expect(await raw(await deriveKey('correct horse', SALT))).toBe(await raw(key))
    expect(await raw(await deriveKey('correct horsf', SALT))).not.toBe(await raw(key))
    expect(await raw(await deriveKey('correct horse', Buffer.from('another-salt-16b').toString('base64')))).not.toBe(await raw(key))
  })
  it('takes secrets in any script', async () => {
    expect(await raw(await deriveKey('मेरी डायरी 🌿', SALT))).toBe(expected('मेरी डायरी 🌿').toString('hex'))
  })
})

describe('encryptText and decryptText', () => {
  it.each([
    ['plain words',    'Slept badly. Still went out.'],
    ['Hindi',          'आज थोड़ा भारी लगा'],
    ['emoji',          'tired 😴 but ok 👩‍👩‍👧'],
    ['nothing',        ''],
    ['a very long page', 'word '.repeat(50_000)],
  ])('%s comes back exactly as written', async (_name, text) => {
    const { ciphertext, iv } = await encryptText(key, text)
    expect(await decryptText(key, ciphertext, iv)).toBe(text)
  })

  it('the sealed page holds none of the words', async () => {
    const { ciphertext } = await encryptText(key, 'a private sentence')
    expect(Buffer.from(ciphertext, 'base64').toString('latin1')).not.toContain('private')
  })

  // Using one iv twice with the same key would let someone compare the two pages.
  it('never uses the same iv twice', async () => {
    const sealed = await Promise.all(Array.from({ length: 200 }, () => encryptText(key, 'same words')))
    expect(new Set(sealed.map(s => s.iv)).size).toBe(200)
    expect(new Set(sealed.map(s => s.ciphertext)).size).toBe(200)
    expect(Buffer.from(sealed[0].iv, 'base64')).toHaveLength(12)
  })

  it('is standard AES-256-GCM: Node can open ours, and ours opens a page Node sealed', async () => {
    const bytes = expected('correct horse')
    const ours = await encryptText(key, 'hello')
    const sealed = Buffer.from(ours.ciphertext, 'base64')
    const open = createDecipheriv('aes-256-gcm', bytes, Buffer.from(ours.iv, 'base64')).setAuthTag(sealed.subarray(-16))
    expect(open.update(sealed.subarray(0, -16)).toString() + open.final()).toBe('hello')

    const iv = randomBytes(12), cipher = createCipheriv('aes-256-gcm', bytes, iv)
    const theirs = Buffer.concat([cipher.update('an old page'), cipher.final(), cipher.getAuthTag()])
    expect(await decryptText(key, theirs.toString('base64'), iv.toString('base64'))).toBe('an old page')
  })

  it('the wrong secret cannot open it', async () => {
    const { ciphertext, iv } = await encryptText(key, 'x')
    await expect(decryptText(await deriveKey('wrong', SALT), ciphertext, iv)).rejects.toThrow()
  })
  it('a page changed by a single bit is refused, not shown wrong', async () => {
    const { ciphertext, iv } = await encryptText(key, 'I feel fine')
    const bytes = Buffer.from(ciphertext, 'base64'); bytes[0] ^= 1
    await expect(decryptText(key, bytes.toString('base64'), iv)).rejects.toThrow()
    const other = Buffer.from(iv, 'base64'); other[0] ^= 1
    await expect(decryptText(key, ciphertext, other.toString('base64'))).rejects.toThrow()
  })
})

describe('the key kept for this tab', () => {
  it('survives a reload and still opens pages', async () => {
    const { ciphertext, iv } = await encryptText(key, 'still here')
    await cacheKey(key)
    expect(await decryptText((await getCachedKey())!, ciphertext, iv)).toBe('still here')
  })
  it('is gone after clearing', async () => {
    await cacheKey(key)
    clearCachedKey()
    expect(storage.items.size).toBe(0)
    expect(await getCachedKey()).toBeNull()
  })
  it('stores the key, never the password', async () => {
    await cacheKey(key)
    expect([...storage.items.values()].join()).not.toContain('correct horse')
  })
  it('damaged storage means "ask again", not a crash', async () => {
    storage.items.set('solace-journal-key', 'not a key!')
    expect(await getCachedKey()).toBeNull()
  })
  it('a browser that blocks storage only loses the shortcut', async () => {
    vi.stubGlobal('sessionStorage', memoryStorage(true))
    await expect(cacheKey(key)).resolves.toBeUndefined()
    expect(await getCachedKey()).toBeNull()
    expect(() => clearCachedKey()).not.toThrow()
  })
})
