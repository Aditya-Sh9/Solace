import type { Flag, FlagId, InsightType } from '../rule-engine/types'
import type { MlPattern } from '../ml-client/schema'
import { COVERS, pairTopic, patternTopic, trendTopic, type TrendKind } from './topics'
import { slotsIn, type Phrase } from './check'
import { STARTER } from './starter'
import type { Library } from './library'
import type { Trend } from './trends'

// Where an insight gets written: a saved phrasing plus this person's own details. No AI is called here.

const MAX_CARDS = 4

export interface Draft {
  type:   InsightType
  title:  string
  body:   string
  flags:  FlagId[]
  source: 'gemini' | 'starter'
}

/** Things that say more together than apart. Other pairs are only joined when there'd be too many cards. */
const NATURAL_PAIRS: [FlagId, FlagId][] = [
  ['SLEEP_DEBT', 'SUSTAINED_STRESS'], ['SLEEP_DEBT', 'DEHYDRATION'], ['DEHYDRATION', 'SUSTAINED_STRESS'],
  ['SEDENTARY', 'SUSTAINED_STRESS'], ['SLEEP_DEBT', 'SEDENTARY'], ['MAGNESIUM', 'DEHYDRATION'],
  ['MAGNESIUM', 'SEDENTARY'], ['VITAMIN_D', 'SLEEP_DEBT'], ['VITAMIN_D', 'SUSTAINED_STRESS'],
  ['IRON', 'VITAMIN_C'], ['IRON', 'B12'], ['VITAMIN_C', 'SLEEP_DEBT'],
]

/** What a personal pattern or a week-on-week change has to be about to belong on a card. */
const RELATED: Record<FlagId, { features: string[]; trends: TrendKind[] }> = {
  IRON:             { features: ['food_group_count'],              trends: [] },
  VITAMIN_D:        { features: ['sunlight_minutes'],              trends: ['DAYLIGHT'] },
  MAGNESIUM:        { features: ['sleep_hours', 'stress_level'],   trends: ['SLEEP', 'STRESS'] },
  B12:              { features: [],                                trends: [] },
  VITAMIN_C:        { features: ['food_group_count'],              trends: [] },
  SLEEP_DEBT:       { features: ['sleep_hours'],                   trends: ['SLEEP'] },
  DEHYDRATION:      { features: ['water_glasses'],                 trends: ['WATER'] },
  SEDENTARY:        { features: ['sunlight_minutes'],              trends: ['DAYLIGHT'] },
  SUSTAINED_STRESS: { features: ['stress_level'],                  trends: ['STRESS'] },
}

const NUTRIENT_FLAGS: FlagId[] = ['IRON', 'VITAMIN_D', 'MAGNESIUM', 'B12', 'VITAMIN_C']

function dropCovered(flags: Flag[]): Flag[] {
  const covered = new Set(flags.flatMap(f => COVERS[f.id] ?? []))
  return flags.filter(f => !covered.has(f.id))
}

/** Flags someone has been told about, counting the ones an earlier card already spoke for. */
export function withCovered(told: string[]): Set<string> {
  return new Set(told.flatMap(id => [id, ...(COVERS[id as FlagId] ?? [])]))
}

/** Every topic these flags, patterns and trends could need: what to load from the library. */
export function topicsFor(flags: Flag[], patterns: MlPattern[], trends: Trend[]): string[] {
  const kept = dropCovered(flags)
  return [...new Set([
    ...kept.map(f => f.id),
    ...kept.flatMap(a => kept.map(b => pairTopic(a.id, b.id))),
    ...patterns.map(patternTopic),
    ...trends.map(t => trendTopic(t.kind, t.direction)),
  ].filter((t): t is string => t !== null))]
}

function fill(text: string, facts: Record<string, string>): string | null {
  if (slotsIn(text).some(s => !Object.hasOwn(facts, s))) return null
  return text.replace(/\{([^{}]*)\}/g, (_, slot: string) => facts[slot])
}

interface Written { phrase: Phrase; body: string; source: Draft['source'] }

/** `past` is newest first. New to them beats seen before; Gemini's lines beat the starters. */
function write(topic: string, facts: Record<string, string>, library: Library, past: Phrase[]): Written | null {
  const options = ([['gemini', library.get(topic) ?? []], ['starter', STARTER[topic] ?? []]] as const)
    .flatMap(([source, phrases]) => phrases.flatMap(phrase => {
      const body = fill(phrase.body, facts)
      if (body === null) return []
      // Titles have no blanks, so they identify a card; sentences are recognised inside old cards.
      const lastSeen = past.findIndex(p => phrase.title !== null ? p.title === phrase.title : p.body.includes(body))
      return [{ phrase, body, source, lastSeen }]
    }))
  if (options.length === 0) return null

  const fresh = options.filter(o => o.lastSeen === -1)
  const best  = fresh.some(o => o.source === 'gemini') ? fresh.filter(o => o.source === 'gemini') : fresh
  if (best.length > 0) return best[Math.floor(Math.random() * best.length)]
  return options.reduce((a, b) => (b.lastSeen > a.lastSeen ? b : a)) // seen them all: the longest ago
}

function group(flags: Flag[], canPair: (a: Flag, b: Flag) => boolean): Flag[][] {
  const groups = flags.map(f => [f])
  const join = (a: Flag[], b: Flag[]) => { a.push(...b); groups.splice(groups.indexOf(b), 1) }
  const single = (id: FlagId) => groups.find(g => g.length === 1 && g[0].id === id)

  for (const [x, y] of NATURAL_PAIRS) {
    const a = single(x), b = single(y)
    if (a && b && canPair(a[0], b[0])) join(a, b)
  }
  while (groups.length > MAX_CARDS) {
    const singles = groups.filter(g => g.length === 1)
    const pair = singles.flatMap(a => singles.filter(b => b !== a && canPair(a[0], b[0])).map(b => [a, b] as const))[0]
    if (!pair) break
    join(...pair)
  }
  return groups.slice(0, MAX_CARDS)
}

export function composeInsights(input: {
  flags: Flag[]; patterns: MlPattern[]; trends: Trend[]; library: Library; past: Phrase[]
}): Draft[] {
  const { patterns, trends, library, past } = input
  const factsOf = (g: Flag[]) => Object.assign({}, ...g.map(f => f.facts)) as Record<string, string>
  const pairIsWritten = (a: Flag, b: Flag) => {
    const topic = pairTopic(a.id, b.id)
    return topic !== null && write(topic, factsOf([a, b]), library, past) !== null
  }

  // Each pattern or change is worth saying once per refresh, not on every card.
  const used = new Set<string>()
  const extraFor = (g: Flag[]): Written | null => {
    const about  = g.map(f => RELATED[f.id])
    const topics = [
      ...patterns.filter(p => about.some(r => r.features.includes(p.feature))).map(p => ({ topic: patternTopic(p), facts: {} })),
      ...trends.filter(t => about.some(r => r.trends.includes(t.kind))).map(t => ({ topic: trendTopic(t.kind, t.direction), facts: t.facts })),
    ]
    for (const { topic, facts } of topics) {
      if (!topic || used.has(topic)) continue
      const extra = write(topic, facts, library, past)
      if (extra) { used.add(topic); return extra }
    }
    return null
  }

  return group(dropCovered(input.flags), pairIsWritten).flatMap(g => {
    const topic = g.length === 2 ? pairTopic(g[0].id, g[1].id)! : g[0].id
    const main  = write(topic, factsOf(g), library, past)
    if (!main) return []
    const extra = extraFor(g)
    return [{
      type:   g.every(f => NUTRIENT_FLAGS.includes(f.id)) ? 'DEFICIENCY_FLAG' as const : 'PATTERN' as const,
      title:  main.phrase.title!,
      body:   extra ? `${main.body} ${extra.body}` : main.body,
      flags:  g.map(f => f.id),
      source: main.source,
    }]
  })
}
