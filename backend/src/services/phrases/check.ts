import { validateTone } from '../gemini/validate'
import { TOPICS, type Domain } from './topics'

export interface Phrase { title: string | null; body: string }

const DOMAIN_WORDS: Record<Domain, RegExp> = {
  sleep:    /\b(sleep\w*|slept|nights?|bedtime)\b/i,
  stress:   /\b(stress\w*|pressure)\b/i,
  water:    /\b(water|hydrat\w*|glass(es)?|thirst\w*)\b/i,
  daylight: /\b(sun\w*|daylight|outdoors?|outside|indoors?)\b/i,
  food:     /\b(foods?|eat\w*|ate|meals?|fruits?|vegetables?|greens|iron|b12|diet\w*|plants?|plant-based)\b/i,
}
const HEDGE       = /\b(might|may|maybe|perhaps|could|seems?|seemed|often|sometimes|tends?|worth)\b/i
const NUMBER      = /\d+|\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|dozen|half|twice|double|percent)\b/gi
const ABSOLUTE    = /(?<!not )\b(always|never|every (single )?(day|night|morning)|all week)\b/i
const INSTRUCTION = /\b(make sure|try to|aim for|be sure|remember to|consider|have to|see a doctor|talk to a doctor)\b/i
const ILLNESS     = /\b(an(a)?emi[ac]|depress\w*|insomnia|anxiety|burnout|disease|illness|syndrome|risk|danger\w*|symptoms? of)\b/i
// Check-ins are one a day, so nobody told us about a morning or an afternoon.
const TIME_OF_DAY = /\b(mornings?|afternoons?|evenings?)\b/i
// "{tired_days} days when iron foods were scarce" puts one count on two things that were counted apart.
// "... on {tired_days} days, while {low_iron_days} days had few greens" is fine: each has its own.
const COUNTED     = String.raw`\{\w+\} ([\w-]+ )?(days|nights)\b`
const TOGETHER    = String.raw`\b(coincid\w*|lined up|match(ed|ing)|overlapp\w*)\b`
const SAME_DAYS   = new RegExp([
  String.raw`${COUNTED}[^.{,]*\bwhen\b[^.{]*(\.|$)`,
  String.raw`${COUNTED}[^.{]*\bwhile\b[^.{]*(\.|$)`,
  String.raw`${COUNTED}[^.{]*${TOGETHER}`,
  String.raw`${TOGETHER}[^.{]*\{`,
  String.raw`\bsame (days|nights)\b`,
].join('|'), 'i')
// A blank holds only the number: "There were {tired_days} when..." would read "There were 5 when...".
// Once the first has its noun, later ones can lean on it ("fog on 4 days, tiredness on 3").
const BARE_COUNT  = /^[^{]*\{\w+\}(?! (of (the|your|those|these|them)|hours|([\w-]+ )?(days|nights|check-ins))\b)/i
const SLOT        = /\{([^{}]*)\}/g

export const slotsIn = (text: string): string[] => [...text.matchAll(SLOT)].map(m => m[1])

/** Why a phrasing can't be used, or null when it can. Nothing reaches a person without passing this. */
export function phraseProblem(topic: string, { title, body }: Phrase): string | null {
  const spec = TOPICS.get(topic)
  if (!spec) return 'unknown topic'

  const isCard = spec.shape === 'card'
  if (isCard !== (title !== null)) return isCard ? 'no title' : 'unexpected title'
  if (title !== null && (title.length < 8 || title.length > 80)) return 'title length'
  if (body.length < (isCard ? 60 : 25) || body.length > (isCard ? 420 : 200)) return 'body length'

  const slots = slotsIn(body)
  if (/[{}]/.test(title ?? '') || /[{}]/.test(body.replace(SLOT, ''))) return 'stray blank'
  const unknown = slots.find(s => !Object.hasOwn(spec.slots, s))
  if (unknown !== undefined) return `unknown blank {${unknown}}`
  if (!spec.needs.every(group => group.some(s => slots.includes(s)))) return 'missing blank'

  if (isCard && BARE_COUNT.test(body)) return 'number without a noun'

  const text = `${title ?? ''} ${body}`.replace(SLOT, ' ')
  const tone = validateTone(text)
  if (!tone.ok) return `tone: ${tone.hits.join(', ')}`
  if (!HEDGE.test(body))      return 'no hedge'
  if (ABSOLUTE.test(text))    return 'absolute claim'
  if (INSTRUCTION.test(text)) return 'instruction'
  if (ILLNESS.test(text))     return 'illness'
  if (TIME_OF_DAY.test(text)) return 'time of day'
  if (spec.separate && SAME_DAYS.test(body)) return 'claims the same days'

  // "B12" is a name and "those two" points back at something; neither is a count.
  const invented = (text.replace(/\bB12\b|\b(the|these|those) two\b|\btwo (\w+ )?(things|patterns|threads)\b/gi, ' ').match(NUMBER) ?? []).find(n => !spec.allow?.includes(n.toLowerCase()))
  if (invented) return `invented number: ${invented}`
  const stray = (Object.keys(DOMAIN_WORDS) as Domain[]).find(d => !spec.domains.includes(d) && DOMAIN_WORDS[d].test(text))
  if (stray) return `off topic: ${stray}`
  return null
}
