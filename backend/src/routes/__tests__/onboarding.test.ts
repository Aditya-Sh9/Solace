import { describe, it, expect, vi, beforeEach } from 'vitest'
import { callRoute, ME } from '../../__tests__/call-route'

const db = vi.hoisted(() => {
  const tables = {
    user:        { upsert: vi.fn() },
    userProfile: { upsert: vi.fn() },
    insight:     { count: vi.fn(), findMany: vi.fn(), createManyAndReturn: vi.fn() },
  }
  return { ...tables, $transaction: vi.fn(), tables }
})
vi.mock('../../services/prisma', () => ({ prisma: db }))

import router from '../onboarding'

const FULL = {
  name: 'Mira', age: 24, activityLevel: 'SEDENTARY', dietaryPattern: 'VEGAN', symptoms: ['Fatigue', 'Brain fog'],
  sleepHours: 5, stressLevel: 4, wellnessGoal: 'rest', cycleTracking: true, gender: 'FEMALE',
}
const submit  = (body: unknown) => callRoute(router, 'POST', '/', { body })
const profile = () => db.userProfile.upsert.mock.calls[0][0]

beforeEach(() => {
  vi.resetAllMocks()
  db.$transaction.mockImplementation(async (work: (tx: unknown) => unknown) => work(db.tables))
  db.userProfile.upsert.mockImplementation(async ({ create }) => create)
  db.insight.count.mockResolvedValue(0)
  db.insight.createManyAndReturn.mockImplementation(async ({ data }) => data)
})

describe('POST /api/onboarding', () => {
  it('saves the account, the profile and two welcome cards', async () => {
    const { status, body } = await submit(FULL)
    expect(status).toBe(200)
    expect(db.user.upsert).toHaveBeenCalledWith({ where: { id: ME.userId }, update: { name: 'Mira' }, create: { id: ME.userId, email: ME.email, name: 'Mira' } })
    expect(body.data.profile).toEqual({ userId: ME.userId, age: 24, activityLevel: 'SEDENTARY', dietaryPattern: 'VEGAN', wellnessGoal: 'rest', gender: 'FEMALE', cycleTracking: true })
    expect(body.data.insights).toHaveLength(2)
    for (const card of body.data.insights) expect(card.userId).toBe(ME.userId)
  })

  it('every question can be skipped', async () => {
    expect((await submit({})).status).toBe(200)
    expect(profile().create.cycleTracking).toBe(false)
    expect(db.user.upsert.mock.calls[0][0].update).toEqual({}) // no name given: keep the one they have
  })

  it('sending it twice does not make the welcome cards twice', async () => {
    db.insight.count.mockResolvedValue(2)
    db.insight.findMany.mockResolvedValue([{ id: 'old' }])
    expect((await submit(FULL)).body.data.insights).toEqual([{ id: 'old' }])
    expect(db.insight.createManyAndReturn).not.toHaveBeenCalled()
  })

  it('never turns cycle tracking on for someone without that section', async () => {
    await submit({ ...FULL, gender: 'MALE' })
    expect(profile().create.cycleTracking).toBe(false)
    expect(profile().update.cycleTracking).toBe(false)
  })

  it('"rather not say" keeps it', async () => {
    await submit({ ...FULL, gender: 'UNDISCLOSED' })
    expect(profile().create.cycleTracking).toBe(true)
  })

  it('trims the name', async () => {
    await submit({ name: '  Mira ' })
    expect(db.user.upsert.mock.calls[0][0].create.name).toBe('Mira')
  })

  it.each([
    ['an empty name',         { name: '' }],
    ['a name of only spaces', { name: '   ' }],
    ['age 12',                { age: 12 }],
    ['age 121',               { age: 121 }],
    ['an unknown diet',       { dietaryPattern: 'KETO' }],
    ['an unknown activity',   { activityLevel: 'OLYMPIC' }],
    ['a goal past 200',       { wellnessGoal: 'x'.repeat(201) }],
    ['a symptom as long as a book', { symptoms: ['x'.repeat(50_000)] }],
    ['a thousand symptoms',   { symptoms: Array(1000).fill('x') }],
  ])('refuses %s without saving anything', async (_name, body) => {
    const res = await submit(body)
    expect(res.status).toBe(400)
    expect(res.body.error).toEqual(expect.any(String))
    expect(db.$transaction).not.toHaveBeenCalled()
  })
})
