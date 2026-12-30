import { Router } from 'express'
import { z } from 'zod'
import { requireAuth } from '../middleware/auth'
import { nameField } from './fields'
import { prisma } from '../services/prisma'
import { hasCycleAccess } from '../services/cycle-access'

const router = Router()

const patchSchema = z.object({
  name:           nameField.optional(),
  age:            z.number().int().min(13).max(120).optional(),
  activityLevel:  z.enum(['SEDENTARY', 'LIGHTLY_ACTIVE', 'MODERATELY_ACTIVE', 'VERY_ACTIVE']).optional(),
  dietaryPattern: z.enum(['OMNIVORE', 'VEGETARIAN', 'VEGAN', 'PESCATARIAN', 'OTHER']).optional(),
  wellnessGoal:   z.string().max(200).optional(),
  cycleTracking:  z.boolean().optional(),
  gender:         z.enum(['FEMALE', 'MALE', 'UNDISCLOSED']).optional(),
})

// Always 200 so the client can tell "hasn't onboarded yet" apart from a failed request —
// GET / returns 404 when the public.users row is missing, which looks like an error to apiFetch.
// Also carries the name typed in onboarding, so the app greets people by the name they chose
// rather than their account metadata or email prefix.
router.get('/status', requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({
    where:  { id: req.user!.userId },
    select: { name: true, profile: { select: { gender: true } } },
  })
  const profile = user?.profile ?? null
  res.json({
    data: {
      onboarded:   profile !== null,
      cycleAccess: hasCycleAccess(profile?.gender),
      name:        user?.name ?? null,
    },
  })
})

router.get('/', requireAuth, async (req, res) => {
  const user = await prisma.user.findUnique({
    where:   { id: req.user!.userId },
    include: { profile: true },
  })
  if (!user) {
    res.status(404).json({ error: 'Profile not found' })
    return
  }
  res.json({ data: user })
})

router.patch('/', requireAuth, async (req, res) => {
  const parsed = patchSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ error: 'Something looks off with that update — please check your inputs.' })
    return
  }

  const { name, ...profileFields } = parsed.data
  if (profileFields.gender && !hasCycleAccess(profileFields.gender)) profileFields.cycleTracking = false
  const { userId, email } = req.user!
  const hasProfileChange = Object.keys(profileFields).length > 0
  if (!name && !hasProfileChange) {
    res.json({ data: { user: null, profile: null } })
    return
  }

  // The account row comes first: someone signed in may not have one yet, and the profile points at it.
  const user = await prisma.user.upsert({
    where:  { id: userId },
    update: { ...(name && { name }) },
    create: { id: userId, email, name },
  })
  const profile = hasProfileChange
    ? await prisma.userProfile.upsert({
        where:  { userId },
        update: profileFields,
        create: { userId, ...profileFields },
      })
    : null

  res.json({ data: { user: name ? user : null, profile } })
})

export default router
