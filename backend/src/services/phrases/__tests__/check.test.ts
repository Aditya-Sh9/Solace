import { describe, it, expect } from 'vitest'
import { runRuleEngine, type CheckInSnapshot } from '../../rule-engine'
import { TOPICS } from '../topics'
import { STARTER } from '../starter'
import { phraseProblem } from '../check'

const card = (body: string, title = 'Sleep has been short.') => phraseProblem('SLEEP_DEBT', { title, body })
const OK = 'You had {short_nights} nights under six hours this week. That might be part of why things feel heavy.'

describe('phraseProblem', () => {
  it('accepts a good card', () => { expect(card(OK)).toBeNull() })

  it.each([
    ['a number Gemini made up',         OK.replace('{short_nights}', 'five'),                          /missing blank|invented/],
    ['a made-up number beside a blank', OK.replace('this week', 'in 14 days'),                         /invented number: 14/],
    ['a blank that does not exist',     OK.replace('this week', 'in {weeks}'),                         /unknown blank/],
    ['an inherited property as a blank', OK.replace('this week', 'in {constructor}'),                  /unknown blank/],
    ['no blank at all',                 'Your nights have been short this week. That might be part of why things feel heavy.', /missing blank/],
    ['a number left without its noun',  OK.replace(' nights under', ' under'),                         /without a noun/],
    ['a broken blank',                  OK + ' {short_nights',                                         /stray blank/],
    ['no hedge',                        'You had {short_nights} nights under six hours this week. That is why things feel heavy.', /no hedge/],
    ['an instruction',                  OK + ' Try to rest.',                                          /instruction/],
    ['clinical language',               OK + ' It can be a disorder.',                                 /tone/],
    ['an illness',                      OK + ' It could be insomnia.',                                 /illness/],
    ['an absolute',                     OK + ' You never rest.',                                       /absolute/],
    ['something the topic never said',  OK + ' Maybe drink more water.',                               /off topic: water/],
  ])('rejects %s', (_name, body, why) => { expect(card(body)).toMatch(why) })

  // Real lines from Gemini (2026-12-23). The rules count tired days and low-iron days apart.
  it.each([
    ['On {tired_days} days, low energy coincided with a diet light on meat, fish, or greens. It might be worth noticing.', 'claims the same days'],
    ['Low energy was present on {tired_days} days when iron-rich foods were scarce. It could be worth noticing.', 'claims the same days'],
    ['Tiredness may have overlapped with {low_iron_days} days of few greens or beans, which seems worth noticing.', 'claims the same days'],
    ['There were {tired_days} tired days this week, and few greens or beans. That might make mornings feel slow.', 'time of day'],
    ['Tiredness came up on {tired_days} days, and {low_iron_days} days had few greens or beans. The two might be connected.', null],
    ['Tiredness came up on {tired_days} days while {low_iron_days} days lacked greens or beans. The two might be connected.', null],
    ['On {low_iron_days} days, meals were lighter on greens while low energy showed up. That could be worth noticing.', 'claims the same days'],
  ])('two things counted apart stay apart: %s', (body, why) => {
    expect(phraseProblem('IRON', { title: 'Low energy lately', body })).toBe(why)
  })
  it('one thing on its own days is fine', () => {
    expect(card('There were {short_nights} nights when you slept under six hours. That might be part of why things feel heavy.')).toBeNull()
  })

  it('checks titles too', () => {
    expect(card(OK, 'A sleep disorder, maybe')).toMatch(/tone/)
    expect(card(OK, '{short_nights} short nights')).toMatch(/stray blank/)
    expect(phraseProblem('SLEEP_DEBT', { title: null, body: OK })).toBe('no title')
  })
  it('rejects unknown topics', () => { expect(phraseProblem('constructor', { title: 'Something here', body: OK })).toBe('unknown topic') })
})

describe('length and shape', () => {
  const sentence = (body: string, title: string | null = null) => phraseProblem('PATTERN:sleep_hours:mood', { title, body })

  it.each([
    ['a title too short',  () => card(OK, 'Short.'),               'title length'],
    ['a title too long',   () => card(OK, 'x'.repeat(81)),         'title length'],
    ['a card too short',   () => card('{short_nights} nights, maybe.'), 'body length'],
    ['a card too long',    () => card(OK + ' ' + 'x'.repeat(420)), 'body length'],
    ['a sentence with a title', () => sentence('Longer sleep might come before a steadier mood.', 'A title here'), 'unexpected title'],
    ['a sentence too long', () => sentence('Longer sleep might help. ' + 'x'.repeat(200)), 'body length'],
  ])('rejects %s', (_name, run, why) => { expect(run()).toBe(why) })

  it('accepts a plain sentence', () => { expect(sentence('Longer sleep might come before a steadier mood.')).toBeNull() })
  it('"B12" and "those two" are not invented numbers', () => {
    expect(phraseProblem('B12', { title: 'Foggy and tired lately', body: 'Fog came up on {foggy_days} days and tiredness on {tired_days}. B12 might be worth a thought, as those two often travel together.' })).toBeNull()
  })
})

describe('the starter set', () => {
  it('every hand-written line passes the same check as Gemini', () => {
    for (const [topic, phrases] of Object.entries(STARTER)) for (const p of phrases) {
      expect(phraseProblem(topic, p), `${topic}: ${p.body}`).toBeNull()
    }
  })
  it('covers every topic except the rarer pairs, so nobody is left without words', () => {
    const missing = [...TOPICS.keys()].filter(t => !STARTER[t] && !t.includes('+'))
    expect(missing).toEqual([])
  })
})

describe('rules and phrasings agree on the blanks', () => {
  const week = (o: Partial<CheckInSnapshot>): CheckInSnapshot[] => Array.from({ length: 7 }, () => ({
    moodScore: 2, energyScore: 2, sleepHours: 4.5, waterGlasses: 2, sunlightMinutes: 5, stressLevel: 5,
    symptoms: ['fatigue', 'brain fog', 'feeling anxious'], foodGroups: ['sweets'], ...o,
  }))
  const { flags } = runRuleEngine({ dietaryPattern: 'VEGAN', activityLevel: 'SEDENTARY' }, week({}))

  it('all nine rules can fire (sustained stress never could)', () => { expect(flags).toHaveLength(9) })
  it('each rule supplies exactly the blanks its topic offers, always plural', () => {
    for (const f of flags) {
      expect(Object.keys(f.facts).sort(), f.id).toEqual(Object.keys(TOPICS.get(f.id)!.slots).sort())
      for (const v of Object.values(f.facts)) expect(Number(v)).toBeGreaterThanOrEqual(2)
    }
  })
})
