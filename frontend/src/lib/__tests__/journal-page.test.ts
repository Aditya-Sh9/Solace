import { describe, it, expect, beforeAll } from 'vitest'
import type { JournalEntryRecord } from '@/src/types/journal'
import { deriveKey, encryptText } from '../journal-crypto'
import { encodePayload } from '../journal-payload'
import { decryptRecord, sortNewestFirst, type JournalPage } from '../journal-page'

const doc = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'hello there' }] }] }
let mine: CryptoKey, other: CryptoKey, record: JournalEntryRecord

beforeAll(async () => {
  [mine, other] = await Promise.all(['mine', 'other'].map(s => deriveKey(s, 'c2FsdA==')))
  record = { id: 'p1', userId: 'u', date: '2026-12-22T00:00:00.000Z', createdAt: '2026-12-22T10:00:00.000Z', updatedAt: '2026-12-22T10:00:00.000Z', ...await encryptText(mine, encodePayload({ mood: 4, doc })) }
})

describe('decryptRecord', () => {
  it('opens a page', async () => {
    expect(await decryptRecord(mine, record)).toMatchObject({ id: 'p1', date: '2026-12-22', mood: 4, doc, preview: 'hello there', edited: false, unreadable: false })
  })
  it('a page locked with another key is shown as unreadable, never dropped or thrown', async () => {
    expect(await decryptRecord(other, record)).toMatchObject({ id: 'p1', date: '2026-12-22', mood: null, preview: '', unreadable: true })
  })
  it('damaged data is unreadable too', async () => { expect((await decryptRecord(mine, { ...record, ciphertext: '%%%' })).unreadable).toBe(true) })
  it.each([[60, false], [61, true]])('saved again %i seconds later: edited %s', async (seconds, edited) => {
    const updatedAt = new Date(Date.parse(record.createdAt) + seconds * 1000).toISOString()
    expect((await decryptRecord(mine, { ...record, updatedAt })).edited).toBe(edited)
  })
})

describe('sortNewestFirst', () => {
  const page = (id: string, createdAt: string) => ({ id, createdAt }) as JournalPage
  const pages = [page('a', '2026-12-20T10:00:00Z'), page('b', '2026-12-22T10:00:00Z'), page('c', '2026-12-22T10:00:00Z'), page('d', '2026-12-21T10:00:00Z')]

  it('puts the newest first and settles ties by id, like the server', () => { expect(sortNewestFirst(pages).map(p => p.id)).toEqual(['c', 'b', 'd', 'a']) })
  it('leaves the original list alone', () => { sortNewestFirst(pages); expect(pages.map(p => p.id)).toEqual(['a', 'b', 'c', 'd']) })
})
