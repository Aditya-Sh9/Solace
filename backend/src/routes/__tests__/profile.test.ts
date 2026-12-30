import { describe, it, expect, vi, beforeEach } from 'vitest'
import { callRoute, ME } from '../../__tests__/call-route'

const db = vi.hoisted(() => ({ user: { findUnique: vi.fn(), update: vi.fn(), upsert: vi.fn() }, userProfile: { upsert: vi.fn() } }))
vi.mock('../../services/prisma', () => ({ prisma: db }))

import router from '../profile'

beforeEach(() => { vi.resetAllMocks() })
const patch = (body: unknown) => callRoute(router, 'PATCH', '/', { body })

describe('GET /api/profile/status', () => {
  const status = async (user: unknown) => { db.user.findUnique.mockResolvedValue(user); return (await callRoute(router, 'GET', '/status')).body.data }

  it('a brand-new account is "not onboarded", not an error', async () => {
    expect(await status(null)).toEqual({ onboarded: false, cycleAccess: true, name: null })
  })
  it('an account row without a profile still has onboarding to do', async () => {
    expect(await status({ name: 'Mira', profile: null })).toEqual({ onboarded: false, cycleAccess: true, name: 'Mira' })
  })
  it.each([['FEMALE', true], ['UNDISCLOSED', true], [null, true], ['MALE', false]])('gender %s: cycle section %s', async (gender, cycleAccess) => {
    expect(await status({ name: null, profile: { gender } })).toEqual({ onboarded: true, cycleAccess, name: null })
  })
})

describe('GET /api/profile', () => {
  it('returns their own row, or 404', async () => {
    db.user.findUnique.mockResolvedValueOnce({ id: ME.userId }).mockResolvedValueOnce(null)
    expect((await callRoute(router, 'GET', '/')).body).toEqual({ data: { id: ME.userId } })
    expect((await callRoute(router, 'GET', '/')).status).toBe(404)
    expect(db.user.findUnique.mock.calls[0][0].where).toEqual({ id: ME.userId })
  })
})

describe('PATCH /api/profile', () => {
  it('changes only what was sent', async () => {
    await patch({ dietaryPattern: 'VEGAN' })
    expect(db.userProfile.upsert.mock.calls[0][0]).toMatchObject({ where: { userId: ME.userId }, update: { dietaryPattern: 'VEGAN' } })
    expect(db.userProfile.upsert.mock.calls[0][0].update).toEqual({ dietaryPattern: 'VEGAN' })
  })
  it('a name on its own leaves the profile alone', async () => {
    expect((await patch({ name: 'Mira' })).status).toBe(200)
    expect(db.userProfile.upsert).not.toHaveBeenCalled()
  })
  it('an empty change does nothing', async () => {
    expect((await patch({})).body).toEqual({ data: { user: null, profile: null } })
    expect(db.userProfile.upsert).not.toHaveBeenCalled()
  })
  it('choosing "male" also turns cycle tracking off', async () => {
    await patch({ gender: 'MALE', cycleTracking: true })
    expect(db.userProfile.upsert.mock.calls[0][0].update).toEqual({ gender: 'MALE', cycleTracking: false })
  })

  // A signed-in account can exist without a public.users row, and the profile points at that row.
  it('makes the account row before the profile that needs it', async () => {
    await patch({ age: 30 })
    expect(db.user.upsert).toHaveBeenCalledWith(expect.objectContaining({ where: { id: ME.userId }, create: expect.objectContaining({ id: ME.userId, email: ME.email }) }))
    expect(db.user.upsert.mock.invocationCallOrder[0]).toBeLessThan(db.userProfile.upsert.mock.invocationCallOrder[0])
  })
  it('a name works for an account without a row too', async () => {
    db.user.update.mockRejectedValue(new Error('Record to update not found'))
    db.user.upsert.mockResolvedValue({ id: ME.userId, name: 'Mira' })
    expect((await patch({ name: 'Mira' })).body.data.user).toMatchObject({ name: 'Mira' })
  })

  it.each([['a name of only spaces', { name: '  ' }], ['age 12', { age: 12 }], ['an unknown gender', { gender: 'X' }]])('refuses %s', async (_n, body) => {
    expect((await patch(body)).status).toBe(400)
    expect(db.userProfile.upsert).not.toHaveBeenCalled()
  })
})
