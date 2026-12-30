import { Router } from 'express'
import { z } from 'zod'
import { requireAuth } from '../middleware/auth'
import { chipList } from './fields'
import { prisma } from '../services/prisma'
import { resolveToday, calculateStreak } from '../services/checkin-service'
import { phaseForUserOn } from '../services/cycle-service'

const router = Router()

const checkInSchema = z.object({
  moodScore:       z.number().int().min(1).max(6),
  energyScore:     z.number().int().min(1).max(6),
  sleepHours:      z.number().min(0).max(24).nullable().optional(),
  waterGlasses:    z.number().int().min(0).max(30).nullable().optional(),
  sunlightMinutes: z.number().int().min(0).max(720).nullable().optional(),
  stressLevel:     z.number().int().min(1).max(5).nullable().optional(),
  symptoms:        chipList(30).optional().default([]),
  foodGroups:      chipList(15).optional().default([]),
  notes:           z.string().max(2000).nullable().optional(),
})

// POST /api/checkin — create or update today's entry
router.post('/', requireAuth, async (req, res) => {
  const parsed = checkInSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'Something looks off with that entry — check your inputs and try again.' })
    return
  }

  const { userId, email } = req.user!
  const today             = resolveToday(req.get('x-local-date'))
  const data              = parsed.data

  // Ensure the public.users row exists — Supabase auth.users ≠ public.users.
  // This is a no-op when onboarding has run; it's a safety net when it hasn't.
  await prisma.user.upsert({
    where:  { id: userId },
    update: {},
    create: { id: userId, email },
  })

  // Stamped at save, so the phase reflects what the person knew about their cycle that day.
  const cyclePhase = await phaseForUserOn(userId, today)

  const checkIn = await prisma.checkIn.upsert({
    where:  { userId_date: { userId, date: today } },
    update: {
      moodScore:       data.moodScore,
      energyScore:     data.energyScore,
      sleepHours:      data.sleepHours ?? null,
      waterGlasses:    data.waterGlasses ?? null,
      sunlightMinutes: data.sunlightMinutes ?? null,
      stressLevel:     data.stressLevel ?? null,
      symptoms:        data.symptoms,
      foodGroups:      data.foodGroups,
      notes:           data.notes ?? null,
      cyclePhase,
    },
    create: {
      userId,
      date:            today,
      moodScore:       data.moodScore,
      energyScore:     data.energyScore,
      sleepHours:      data.sleepHours ?? null,
      waterGlasses:    data.waterGlasses ?? null,
      sunlightMinutes: data.sunlightMinutes ?? null,
      stressLevel:     data.stressLevel ?? null,
      symptoms:        data.symptoms,
      foodGroups:      data.foodGroups,
      notes:           data.notes ?? null,
      cyclePhase,
    },
  })

  res.json({ data: checkIn })
})

// GET /api/checkin/today — today's row or null (used to detect edit mode)
router.get('/today', requireAuth, async (req, res) => {
  const { userId } = req.user!
  const today      = resolveToday(req.get('x-local-date'))

  const checkIn = await prisma.checkIn.findFirst({
    where: { userId, date: today, deletedAt: null },
  })

  res.json({ data: checkIn })
})

// Whole numbers only: Prisma reads a negative `take` as "the oldest ones" and throws on a fraction.
const historyQuerySchema = z.object({ days: z.coerce.number().int().min(1).max(365).default(30) })

// GET /api/checkin/history?days=30 — recent check-ins for graphing
router.get('/history', requireAuth, async (req, res) => {
  const parsed = historyQuerySchema.safeParse(req.query)
  if (!parsed.success) {
    res.status(400).json({ data: null, error: 'Something looks off with that request — try again in a moment?' })
    return
  }
  const { userId } = req.user!

  const checkIns = await prisma.checkIn.findMany({
    where:   { userId, deletedAt: null },
    orderBy: { date: 'desc' },
    take:    parsed.data.days,
  })

  res.json({ data: checkIns })
})

// GET /api/checkin/streak
router.get('/streak', requireAuth, async (req, res) => {
  const { userId } = req.user!

  const rows = await prisma.checkIn.findMany({
    where:   { userId, deletedAt: null },
    select:  { date: true },
    orderBy: { date: 'desc' },
    take:    400, // more than a year — practical ceiling
  })

  const streak = calculateStreak(rows.map(r => r.date), resolveToday(req.get('x-local-date')))
  res.json({ data: { streak } })
})

export default router
