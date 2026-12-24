import { prisma } from '../prisma'
import { phraseProblem, type Phrase } from './check'

export type Library = Map<string, Phrase[]>

/**
 * Gemini's saved phrasings for these topics. Rechecked on the way out, so tightening the check also
 * retires old lines. An unreadable table just means the hand-written starters are used.
 */
export async function loadLibrary(topics: string[]): Promise<Library> {
  const library: Library = new Map()
  try {
    const rows = await prisma.phrase.findMany({ where: { topic: { in: topics } }, select: { topic: true, title: true, body: true } })
    for (const { topic, title, body } of rows) {
      if (phraseProblem(topic, { title, body })) continue
      library.set(topic, [...(library.get(topic) ?? []), { title, body }])
    }
  } catch (err) {
    console.warn('[phrases] library unavailable, using the starter set:', err instanceof Error ? err.message.split('\n').at(-1) : err)
  }
  return library
}
