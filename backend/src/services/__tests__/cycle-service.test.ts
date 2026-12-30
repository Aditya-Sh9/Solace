import { describe, it, expect, vi, beforeEach } from 'vitest'

const findUnique = vi.hoisted(() => vi.fn())
vi.mock('../prisma', () => ({ prisma: { userProfile: { findUnique } } }))

import { getCycleSettings, phaseForUserOn, toISODate } from '../cycle-service'

const day = (s: string) => new Date(`${s}T00:00:00Z`)
const PROFILE = { gender: 'FEMALE', cycleTracking: true, lastPeriodStart: day('2026-12-01'), cycleLength: 30, periodLength: 4 }

beforeEach(() => { findUnique.mockReset().mockResolvedValue(PROFILE) })

describe('getCycleSettings', () => {
  it("reads the person's own settings", async () => {
    expect(await getCycleSettings('u')).toEqual({ lastPeriodStart: '2026-12-01', cycleLength: 30, periodLength: 4 })
    expect(findUnique.mock.calls[0][0].where).toEqual({ userId: 'u' })
  })
  it.each([
    ['no profile',            null],
    ['no access',             { ...PROFILE, gender: 'MALE' }],
    ['tracking switched off', { ...PROFILE, cycleTracking: false }],
    ['no start date',         { ...PROFILE, lastPeriodStart: null }],
  ])('is null with %s', async (_name, profile) => {
    findUnique.mockResolvedValue(profile)
    expect(await getCycleSettings('u')).toBeNull()
    expect(await phaseForUserOn('u', day('2026-12-02'))).toBeNull()
  })
})

describe('phaseForUserOn', () => {
  it('finds the phase for a day, and guesses nothing before the start', async () => {
    expect(await phaseForUserOn('u', day('2026-12-02'))).toBe('MENSTRUAL')
    expect(await phaseForUserOn('u', day('2026-11-30'))).toBeNull()
  })
})

it('toISODate keeps the calendar day', () => { expect(toISODate(day('2026-01-05'))).toBe('2026-01-05') })
