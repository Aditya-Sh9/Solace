import { prisma } from './prisma'
import { runRuleEngine } from './rule-engine/index'
import { predictPatterns } from './ml-client/client'
import { toMlPayload } from './ml-client/payload'
import { composeInsights, topicsFor, withCovered, type Draft } from './phrases/compose'
import { loadLibrary } from './phrases/library'
import { findTrends } from './phrases/trends'
import type { CheckInPayload, MlPattern } from './ml-client/schema'
import type { CheckInSnapshot, ProfileSnapshot } from './rule-engine/types'
import type { InsightType } from '@prisma/client'

// Everything here happens on our own servers. The wording comes from the phrase library, which Gemini
// stocks separately without ever seeing a check-in (phrases/refill.ts). Never call Gemini from this file.

const MIN_CHECKINS = 7
const REFRESH_COOLDOWN_MS = 6 * 60 * 60 * 1000 // 6h

export type PipelineResult =
  | { status: 'insufficient_data' }
  | { status: 'cooldown';         nextRefreshAt: Date }
  | { status: 'no_flags' }
  | { status: 'needs_onboarding' }   // no profile: nowhere to keep the cooldown
  | { status: 'ok';               insights: InsightRow[]; generated: 'gemini' | 'fallback' }

export interface InsightRow {
  id:        string
  userId:    string
  type:      InsightType
  title:     string
  body:      string
  flags:     string[]
  createdAt: Date
}

export async function runInsightPipeline(userId: string, today: Date): Promise<PipelineResult> {
  // 1. Eligibility check
  const checkInCount = await prisma.checkIn.count({ where: { userId, deletedAt: null } })
  if (checkInCount < MIN_CHECKINS) return { status: 'insufficient_data' }

  // 2. Rate-limit check (check-and-set pattern per Correction F)
  const currentProfile = await prisma.userProfile.findUnique({ where: { userId } })
  if (!currentProfile) return { status: 'needs_onboarding' }
  const lastRefresh = currentProfile.lastInsightRefreshAt
  if (lastRefresh) {
    const elapsed = Date.now() - lastRefresh.getTime()
    if (elapsed < REFRESH_COOLDOWN_MS) {
      return { status: 'cooldown', nextRefreshAt: new Date(lastRefresh.getTime() + REFRESH_COOLDOWN_MS) }
    }
  }

  // 3. Fetch last 7 days of check-ins + full history (for ML) + profile. The week ends on the person's own
  // today: counting back from the UTC clock lost a day in the Americas every evening.
  const weekStart = new Date(today.getTime() - 6 * 24 * 60 * 60 * 1000)

  const [recentCheckIns, allCheckIns] = await Promise.all([
    prisma.checkIn.findMany({
      where:   { userId, deletedAt: null, date: { gte: weekStart } },
      orderBy: { date: 'desc' },
      take:    7,
    }),
    prisma.checkIn.findMany({
      where:   { userId, deletedAt: null },
      orderBy: { date: 'asc' },
    }),
  ])

  const snapshots: CheckInSnapshot[] = recentCheckIns.map(c => ({
    moodScore:       c.moodScore,
    energyScore:     c.energyScore,
    sleepHours:      c.sleepHours,
    waterGlasses:    c.waterGlasses,
    sunlightMinutes: c.sunlightMinutes,
    stressLevel:     c.stressLevel,
    symptoms:        c.symptoms,
    foodGroups:      c.foodGroups,
  }))

  const profileSnap: ProfileSnapshot = {
    dietaryPattern: currentProfile.dietaryPattern,
    activityLevel:  currentProfile.activityLevel,
  }

  // 4. Run rule engine
  const ruleResult = runRuleEngine(profileSnap, snapshots)
  if (ruleResult.flags.length === 0) return { status: 'no_flags' }

  // 5. Claim the refresh before the slow part (the ML service), not after it. Check-and-set: only the request that
  // still sees the timestamp it read gets to continue (Correction F).
  const now = new Date()
  const claimed = await prisma.userProfile.updateMany({
    where: { userId, lastInsightRefreshAt: lastRefresh },
    data:  { lastInsightRefreshAt: now },
  })
  if (claimed.count === 0) {
    return { status: 'cooldown', nextRefreshAt: new Date(now.getTime() + REFRESH_COOLDOWN_MS) }
  }

  try {
    // The rules look at the last week, so a flag that already has a card from this week would only
    // produce it again. `past` also keeps people from being told something in the same words twice.
    const past = await prisma.insight.findMany({
      where:   { userId },
      orderBy: { createdAt: 'desc' },
      take:    60,
      select:  { title: true, body: true, flags: true, createdAt: true },
    })
    const weekAgo = now.getTime() - 7 * 24 * 60 * 60 * 1000
    const told    = withCovered(past.filter(p => p.createdAt.getTime() >= weekAgo).flatMap(p => p.flags))
    const flags   = ruleResult.flags.filter(f => !told.has(f.id))
    if (flags.length === 0) return { status: 'ok', insights: [], generated: 'fallback' }

    const patterns = await personalPatterns(allCheckIns.map(toMlPayload))
    const trends   = findTrends(allCheckIns, today)
    const library  = await loadLibrary(topicsFor(flags, patterns, trends))
    const drafts   = composeInsights({ flags, patterns, trends, library, past })
    return {
      status:    'ok',
      insights:  await save(userId, drafts),
      generated: drafts.some(d => d.source === 'gemini') ? 'gemini' : 'fallback',
    }
  } catch (err) {
    // Nothing was made, so hand the refresh back rather than making them wait six hours for it.
    await prisma.userProfile.updateMany({
      where: { userId, lastInsightRefreshAt: now },
      data:  { lastInsightRefreshAt: lastRefresh },
    })
    throw err
  }
}

/** Our own ML service, not an outside one. Slow or asleep just means cards without a personal pattern. */
async function personalPatterns(history: CheckInPayload[]): Promise<MlPattern[]> {
  try {
    const result = await predictPatterns(history)
    return result.trained ? result.patterns : []
  } catch {
    return []
  }
}

async function save(userId: string, drafts: Draft[]): Promise<InsightRow[]> {
  return prisma.insight.createManyAndReturn({
    data: drafts.map(({ type, title, body, flags }) => ({ userId, type, title, body, flags })),
  })
}
