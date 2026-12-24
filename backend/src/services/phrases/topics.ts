import type { FlagId } from '../rule-engine/types'
import type { MlPattern } from '../ml-client/schema'

// Everything Solace can ask Gemini to put into words. This file is the ONLY thing a Gemini prompt is
// built from: it is fixed at build time, so nothing about any person can end up in a request.
// Gemini writes sentences with {blanks}; compose.ts fills them in here, on our own server.

export type Domain = 'sleep' | 'stress' | 'water' | 'daylight' | 'food'

export interface TopicSpec {
  about:   string                  // what Gemini is told is true
  slots:   Record<string, string>  // the blanks it may use, and what each will hold
  /** At least one blank from every group has to appear, so a card always says something specific. */
  needs:   string[][]
  /** Its blanks count different things, each on its own: nobody checked whether they fell on the same days. */
  separate?: boolean
  domains: Domain[]                // subjects it may bring up; anything else would be invented
  allow?:  string[]                // number words that are part of the topic itself ("six hours")
  shape:   'card' | 'sentence'     // sentences are added to the end of a card
}

const DAYS = 'number of check-ins in the past week'

const FLAGS: Record<FlagId, Omit<TopicSpec, 'shape'>> = {
  IRON: {
    about:   'Tiredness or low energy came up on several days, and foods that carry iron (red meat, fish, legumes, leafy greens) were scarce in the same week.',
    slots:   { tired_days: 'days with tiredness or low energy', low_iron_days: 'days with none of those foods', food_days: 'days when food was logged', days: DAYS },
    needs:   [['tired_days', 'low_iron_days']],
    separate: true,
    domains: ['food'],
  },
  VITAMIN_D: {
    about:   'Mood was low on several days, and most days had very little daylight.',
    slots:   { low_mood_days: 'days with a low mood', indoor_days: 'days with hardly any daylight', days: DAYS },
    needs:   [['low_mood_days', 'indoor_days']],
    separate: true,
    domains: ['daylight'],
  },
  MAGNESIUM: {
    about:   'Short nights (under six hours) and high-stress days showed up in the same week, along with some feeling tense or on edge.',
    slots:   { short_nights: 'nights under six hours', stress_days: 'days with high stress', days: DAYS },
    needs:   [['short_nights', 'stress_days']],
    separate: true,
    domains: ['sleep', 'stress'],
    allow:   ['six', '6'],
  },
  B12: {
    about:   'Someone who eats mostly plants logged brain fog and tiredness on several days. B12 is harder to get from plants alone.',
    slots:   { foggy_days: 'days with brain fog', tired_days: 'days with tiredness', days: DAYS },
    needs:   [['foggy_days', 'tired_days']],
    separate: true,
    domains: ['food'],
    allow:   ['12'],
  },
  VITAMIN_C: {
    about:   'Energy was low on several days, and fruit and vegetables were scarce in the same week.',
    slots:   { low_energy_days: 'days with low energy', low_fruit_days: 'days with no fruit or vegetables', food_days: 'days when food was logged', days: DAYS },
    needs:   [['low_energy_days', 'low_fruit_days']],
    separate: true,
    domains: ['food'],
  },
  SLEEP_DEBT: {
    about:   'Several nights were under six hours, and the average night was short.',
    slots:   { short_nights: 'nights under six hours', avg_sleep: 'average hours of sleep a night, like 5.5', sleep_days: 'nights that were logged' },
    needs:   [['short_nights', 'avg_sleep']],
    domains: ['sleep'],
    allow:   ['six', '6'],
  },
  DEHYDRATION: {
    about:   'Most days had very little water (four glasses or fewer).',
    slots:   { dry_days: 'days with very little water', water_days: 'days when water was logged' },
    needs:   [['dry_days']],
    domains: ['water'],
    allow:   ['four', '4'],
  },
  SEDENTARY: {
    about:   'Most days had almost no time outdoors, for someone who describes their life as not very active.',
    slots:   { indoor_days: 'days with hardly any daylight', sun_days: 'days when daylight was logged' },
    needs:   [['indoor_days']],
    domains: ['daylight'],
  },
  SUSTAINED_STRESS: {
    about:   'Stress was high on most days of the week.',
    slots:   { stress_days: 'days with high stress', stress_logged: 'days when stress was logged' },
    needs:   [['stress_days']],
    domains: ['stress'],
  },
}

/** When the first one is there, the others would only say the same thing again. */
export const COVERS: Partial<Record<FlagId, FlagId[]>> = {
  MAGNESIUM: ['SLEEP_DEBT', 'SUSTAINED_STRESS'],
  VITAMIN_D: ['SEDENTARY'],
}

const FLAG_IDS = Object.keys(FLAGS) as FlagId[]

const FEATURES = {
  sleep_hours:      { what: 'longer sleep',         domain: 'sleep' },
  water_glasses:    { what: 'more water',           domain: 'water' },
  sunlight_minutes: { what: 'more time outdoors',   domain: 'daylight' },
  food_group_count: { what: 'more variety of food', domain: 'food' },
  stress_level:     { what: 'higher stress',        domain: 'stress' },
} as const
type Feature = keyof typeof FEATURES

export type TrendKind = 'SLEEP' | 'WATER' | 'DAYLIGHT' | 'STRESS'
const TRENDS: Record<TrendKind, { what: string; unit: string | null; domain: Domain }> = {
  SLEEP:    { what: 'sleep',             unit: 'average hours a night, like 5.5', domain: 'sleep' },
  WATER:    { what: 'water',             unit: 'average glasses a day',           domain: 'water' },
  DAYLIGHT: { what: 'time in daylight',  unit: 'average minutes a day',           domain: 'daylight' },
  STRESS:   { what: 'stress',            unit: null,                              domain: 'stress' },
}

/** Two flags in a fixed order, or null when one already covers the other. */
export function pairTopic(a: FlagId, b: FlagId): string | null {
  if (a === b || COVERS[a]?.includes(b) || COVERS[b]?.includes(a)) return null
  return [a, b].sort((x, y) => FLAG_IDS.indexOf(x) - FLAG_IDS.indexOf(y)).join('+')
}

/**
 * Only the direction that fits a concern ("less sleep lately" + "longer sleep comes before a better mood").
 * A pattern pointing the other way would argue with the card it's attached to.
 */
export function patternTopic(p: Pick<MlPattern, 'feature' | 'direction' | 'target'>): string | null {
  if (!Object.hasOwn(FEATURES, p.feature)) return null
  const fits = p.feature === 'stress_level' ? 'negative' : 'positive'
  return p.direction === fits ? `PATTERN:${p.feature}:${p.target}` : null
}

export const trendTopic = (kind: TrendKind, direction: 'up' | 'down') => `TREND:${kind}:${direction}`

function buildTopics(): Map<string, TopicSpec> {
  const topics = new Map<string, TopicSpec>()

  for (const id of FLAG_IDS) topics.set(id, { ...FLAGS[id], shape: 'card' })

  for (const a of FLAG_IDS) for (const b of FLAG_IDS) {
    const id = pairTopic(a, b)
    if (!id || topics.has(id)) continue
    topics.set(id, {
      about:   `Both of these in the same week. First: ${FLAGS[a].about} Second: ${FLAGS[b].about}`,
      slots:   { ...FLAGS[a].slots, ...FLAGS[b].slots },
      needs:   [...FLAGS[a].needs, ...FLAGS[b].needs],
      separate: true,
      domains: [...new Set([...FLAGS[a].domains, ...FLAGS[b].domains])],
      allow:   [...(FLAGS[a].allow ?? []), ...(FLAGS[b].allow ?? [])],
      shape:   'card',
    })
  }

  for (const feature of Object.keys(FEATURES) as Feature[]) for (const target of ['mood', 'energy']) {
    const { what, domain } = FEATURES[feature]
    topics.set(`PATTERN:${feature}:${target}`, {
      about:   `In this person's own history, days with ${what} tend to be followed by a day with ${feature === 'stress_level' ? 'lower' : 'better'} ${target}.`,
      slots: {}, needs: [], domains: [domain], shape: 'sentence',
    })
  }

  for (const kind of Object.keys(TRENDS) as TrendKind[]) for (const direction of ['up', 'down'] as const) {
    const { what, unit, domain } = TRENDS[kind]
    topics.set(trendTopic(kind, direction), {
      about:   `Compared with the week before, ${what} went ${direction}.`,
      slots:   unit ? { now: `this week: ${unit}`, before: `the week before: ${unit}` } : {},
      needs:   unit ? [['now'], ['before']] : [],
      domains: [domain], shape: 'sentence',
    })
  }
  return topics
}

export const TOPICS: ReadonlyMap<string, TopicSpec> = buildTopics()
