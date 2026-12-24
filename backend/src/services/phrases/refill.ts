import { prisma } from '../prisma'
import { getGeminiClient } from '../gemini/client'
import { writePhrases } from '../gemini/write-phrases'
import { TOPICS } from './topics'
import { STARTER } from './starter'
import { phraseProblem } from './check'

// Keeps the phrase library stocked. Runs on a clock, not on anyone's refresh, and what it asks for
// depends only on how full the library is, so neither the words nor the timing say anything about a person.

const BATCH        = 4
const PER_TOPIC    = 4       // asked for each time
const ENOUGH       = 6       // below this, top up
const MOST         = 24      // above this, stop adding
const FRESH_FOR_MS = 30 * 24 * 60 * 60 * 1000
const FEW          = 2       // below this, a line from the small model beats having none
const CHECK_EVERY_MS = 6 * 60 * 60 * 1000
const FIRST_CHECK_MS = 2 * 60 * 1000

export interface RefillResult { saved: number; rejected: Record<string, number>; stopped?: string }

export async function refillPhrases({ pauseMs = 7_000 } = {}): Promise<RefillResult> {
  const result: RefillResult = { saved: 0, rejected: {} }
  const rows   = await prisma.phrase.findMany({ select: { topic: true, title: true, body: true, createdAt: true } })
  const known  = new Map([...TOPICS.keys()].map(t => [t, rows.filter(r => r.topic === t)]))
  const isDue  = (topic: string) => {
    const have = known.get(topic)!
    if (have.length < ENOUGH) return true
    return have.length < MOST && have.every(r => Date.now() - r.createdAt.getTime() > FRESH_FOR_MS)
  }
  // Emptiest first, so a run that gets cut short has still helped where it matters.
  const due = [...TOPICS.keys()].filter(isDue).sort((a, b) => known.get(a)!.length - known.get(b)!.length)

  for (let i = 0; i < due.length; i += BATCH) {
    const topics = due.slice(i, i + BATCH)
    if (i > 0) await new Promise(r => setTimeout(r, pauseMs)) // free tier: a few requests a minute

    let answer
    try {
      answer = await writePhrases(topics, PER_TOPIC, { allowSmallModel: topics.some(t => known.get(t)!.length < FEW), pauseMs })
    } catch (err) {
      result.stopped = err instanceof Error ? err.message : String(err)
      break // the next run picks up where this one stopped
    }

    const good = answer.phrases.filter(p => {
      const seen = [...(known.get(p.topic) ?? []), ...(STARTER[p.topic] ?? [])]
      const problem = !topics.includes(p.topic) ? 'unknown topic'
        : seen.some(s => s.body === p.body || (p.title !== null && s.title === p.title)) ? 'repeat'
        : phraseProblem(p.topic, p)
      if (problem) { result.rejected[problem] = (result.rejected[problem] ?? 0) + 1; return false }
      known.get(p.topic)!.push({ ...p, createdAt: new Date() })
      return true
    })
    const { count } = await prisma.phrase.createMany({ data: good.map(p => ({ ...p, model: answer.model })), skipDuplicates: true })
    result.saved += count
  }

  console.log(`[phrases] saved ${result.saved}, rejected ${JSON.stringify(result.rejected)}${result.stopped ? `, stopped early: ${result.stopped}` : ''}`)
  return result
}

export function startPhraseSchedule(): void {
  if (!getGeminiClient()) return
  let isRunning = false
  const run = async () => {
    if (isRunning) return
    isRunning = true
    try { await refillPhrases() }
    catch (err) { console.warn('[phrases] refill failed:', err instanceof Error ? err.message : err) }
    finally { isRunning = false }
  }
  setTimeout(run, FIRST_CHECK_MS).unref()
  setInterval(run, CHECK_EVERY_MS).unref()
}
