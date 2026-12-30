import { describe, it, expect, vi, beforeEach } from 'vitest'
import { callRoute, day, ME } from '../../__tests__/call-route'

// A small in-memory account row, so two requests can really race each other.
const db = vi.hoisted(() => ({
  user:         { upsert: vi.fn(), update: vi.fn(), updateMany: vi.fn(), findUnique: vi.fn(), findUniqueOrThrow: vi.fn() },
  journalEntry: { create: vi.fn(), updateMany: vi.fn(), update: vi.fn(), findUnique: vi.fn(), findFirst: vi.fn(), findMany: vi.fn() },
}))
vi.mock('../../services/prisma', () => ({ prisma: db }))

import router from '../journal'

type Account = { id: string; journalSalt: string | null; journalKeyKind: string | null }
let account: Account
const SEALED = { ciphertext: 'c2VhbGVk', iv: 'aXY=' }

beforeEach(() => {
  vi.resetAllMocks()
  account = { id: ME.userId, journalSalt: null, journalKeyKind: null }
  const read = async () => ({ ...account })
  db.user.upsert.mockImplementation(read)
  db.user.findUnique.mockImplementation(read)
  db.user.findUniqueOrThrow.mockImplementation(read)
  db.user.update.mockImplementation(async ({ data }) => { Object.assign(account, data); return { ...account } })
  db.user.updateMany.mockImplementation(async ({ where, data }) => {
    const { id: _id, ...conditions } = where
    if (Object.entries(conditions).some(([k, v]) => account[k as keyof Account] !== v)) return { count: 0 }
    Object.assign(account, data)
    return { count: 1 }
  })
  db.journalEntry.findMany.mockResolvedValue([])
})

const salt = async () => (await callRoute(router, 'GET', '/salt')).body.data.salt as string

describe('GET /api/journal/salt', () => {
  it('makes a 16-byte salt once and always returns the same one', async () => {
    const first = await salt()
    expect(Buffer.from(first, 'base64')).toHaveLength(16)
    expect(await salt()).toBe(first)
    expect(account.journalSalt).toBe(first)
  })

  // Signing in and opening the journal both ask. If each got its own salt, pages locked with the
  // losing one could never be opened again.
  it('two requests at the same moment get the same salt', async () => {
    const [a, b] = await Promise.all([salt(), salt()])
    expect(a).toBe(b)
    expect(account.journalSalt).toBe(a)
  })

  it('a slow request cannot replace a salt that is already in use', async () => {
    let carryOn!: () => void
    db.user.upsert.mockImplementationOnce(async () => { const seen = { ...account }; await new Promise<void>(r => { carryOn = r }); return seen })
    const slow = salt()          // has seen "no salt yet", then stalls
    const inUse = await salt()   // meanwhile someone gets one and writes with it
    carryOn()
    expect(await slow).toBe(inUse)
    expect(account.journalSalt).toBe(inUse)
  })

  it('says which secret opens the journal', async () => {
    Object.assign(account, { journalSalt: 's', journalKeyKind: 'PASSPHRASE' })
    expect((await callRoute(router, 'GET', '/salt')).body.data).toEqual({ salt: 's', keyKind: 'PASSPHRASE' })
  })
})

describe('PUT /api/journal/key-kind', () => {
  const pin = (kind: unknown) => callRoute(router, 'PUT', '/key-kind', { body: { kind } })

  it('the first value sticks; later ones only read it back', async () => {
    expect((await pin('PASSPHRASE')).body.data).toEqual({ keyKind: 'PASSPHRASE' })
    expect((await pin('PASSWORD')).body.data).toEqual({ keyKind: 'PASSPHRASE' })
  })
  it('refuses anything else, and is never mistaken for a page id', async () => {
    expect((await pin('FACE')).status).toBe(400)
    expect(db.journalEntry.updateMany).not.toHaveBeenCalled()
  })
})

describe('POST /api/journal', () => {
  const write = (body: unknown) => callRoute(router, 'POST', '/', { body })

  it('always makes a new page: writing twice in a day leaves two', async () => {
    db.journalEntry.create.mockImplementation(async ({ data }) => data)
    const res = await write({ ...SEALED, date: '2026-12-22' })
    expect(res).toEqual({ status: 201, body: { data: { userId: ME.userId, date: day('2026-12-22'), ...SEALED } } })
    await write({ ...SEALED, date: '2026-12-22' })
    expect(db.journalEntry.create).toHaveBeenCalledTimes(2)
  })

  it('drops anything readable that is sent along', async () => {
    await write({ ...SEALED, date: '2026-12-22', plaintext: 'secret', mood: 3 })
    expect(Object.keys(db.journalEntry.create.mock.calls[0][0].data).sort()).toEqual(['ciphertext', 'date', 'iv', 'userId'])
  })

  it('takes the longest page the editor allows', async () => {
    const longest = Math.ceil((260_000 + 16) / 3) * 4 // PAYLOAD_MAX_BYTES + the AES-GCM tag, as base64
    expect((await write({ ...SEALED, ciphertext: 'A'.repeat(longest), date: '2026-12-22' })).status).toBe(201)
  })

  it.each([
    ['no date',             SEALED],
    ['an impossible date',  { ...SEALED, date: '2026-02-30' }],
    ['a date with a time',  { ...SEALED, date: '2026-12-22T10:00:00Z' }],
    ['an empty page',       { ...SEALED, ciphertext: '', date: '2026-12-22' }],
    ['no iv',               { ciphertext: 'x', date: '2026-12-22' }],
    ['a page past the cap', { ...SEALED, ciphertext: 'A'.repeat(360_001), date: '2026-12-22' }],
  ])('refuses %s', async (_name, body) => {
    expect((await write(body)).status).toBe(400)
    expect(db.journalEntry.create).not.toHaveBeenCalled()
  })
})

describe('PUT /api/journal/:id', () => {
  const edit = (body: unknown = SEALED) => callRoute(router, 'PUT', '/p1', { body })

  it('changes only the words, only on their own live page', async () => {
    db.journalEntry.updateMany.mockResolvedValue({ count: 1 })
    db.journalEntry.findUnique.mockResolvedValue({ id: 'p1' })
    expect((await edit({ ...SEALED, date: '2020-01-01', userId: 'x' })).body).toEqual({ data: { id: 'p1' } })
    expect(db.journalEntry.updateMany).toHaveBeenCalledWith({ where: { id: 'p1', userId: ME.userId, deletedAt: null }, data: SEALED })
  })
  it("never returns someone else's page", async () => {
    db.journalEntry.updateMany.mockResolvedValue({ count: 0 })
    expect((await edit()).status).toBe(404)
    expect(db.journalEntry.findUnique).not.toHaveBeenCalled()
  })
  it('refuses an empty page', async () => { expect((await edit({ ciphertext: '', iv: '' })).status).toBe(400) })
})

describe('GET /api/journal', () => {
  const list = (q = '') => callRoute(router, 'GET', `/${q}`)

  it('lists 30 live pages, newest first', async () => {
    await list()
    expect(db.journalEntry.findMany).toHaveBeenCalledWith({ where: { userId: ME.userId, deletedAt: null }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 30 })
  })
  it('continues after the last page shown', async () => {
    db.journalEntry.findFirst.mockResolvedValue({ id: 'p9' })
    await list('?cursor=p9&limit=10')
    expect(db.journalEntry.findMany.mock.calls[0][0]).toMatchObject({ take: 10, cursor: { id: 'p9' }, skip: 1 })
  })
  it("ignores a cursor that isn't theirs", async () => {
    db.journalEntry.findFirst.mockResolvedValue(null)
    await list('?cursor=theirs')
    expect(db.journalEntry.findFirst.mock.calls[0][0].where).toEqual({ id: 'theirs', userId: ME.userId, deletedAt: null })
    expect(db.journalEntry.findMany.mock.calls[0][0]).not.toHaveProperty('cursor')
  })
  it.each(['?limit=0', '?limit=101', '?limit=x', '?cursor='])('refuses %s', async q => { expect((await list(q)).status).toBe(400) })
})

describe('DELETE /api/journal/:id', () => {
  it('marks their own page deleted', async () => {
    db.journalEntry.findFirst.mockResolvedValue({ id: 'p1' })
    expect((await callRoute(router, 'DELETE', '/p1')).body).toEqual({ data: { id: 'p1' } })
    expect(db.journalEntry.findFirst).toHaveBeenCalledWith({ where: { id: 'p1', userId: ME.userId, deletedAt: null } })
    expect(db.journalEntry.update).toHaveBeenCalledWith({ where: { id: 'p1' }, data: { deletedAt: expect.any(Date) } })
  })
  it("leaves a page that isn't theirs, or is already gone, alone", async () => {
    db.journalEntry.findFirst.mockResolvedValue(null)
    expect((await callRoute(router, 'DELETE', '/p1')).status).toBe(404)
    expect(db.journalEntry.update).not.toHaveBeenCalled()
  })
})
