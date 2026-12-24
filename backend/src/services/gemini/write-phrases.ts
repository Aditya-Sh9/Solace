import { getGeminiClient, geminiModelChain, SMALL_GEMINI_MODEL } from './client'
import { SYSTEM_PROMPT, buildPrompt } from './prompts/phrases'
import { phraseResponseSchema } from './schema'
import { GeminiUnavailable, GeminiSchemaError, GeminiExhausted } from './errors'

// The only place Solace talks to Gemini. It takes topic names, never anything about a person, and nobody
// is waiting on it, so it can be patient and hold out for a better model.
// __tests__/gemini-privacy.test.ts fails if either stops being true.

const ATTEMPT_TIMEOUT_MS = 60_000
const ROUNDS = 3

// 404 = model retired. 429/5xx/timeouts/network = worth another round. Anything else (a bad request, a
// key problem) won't be fixed by trying again.
type Failure = 'retired' | 'busy' | 'stop'
function classify(err: unknown): { kind: Failure; status: number | null } {
  const raw = (err as { status?: unknown })?.status
  const status = typeof raw === 'number' ? raw : null
  if (status === 404) return { kind: 'retired', status }
  if (status === null || status === 429 || status >= 500) return { kind: 'busy', status }
  return { kind: 'stop', status }
}

async function ask(model: string, prompt: string) {
  const response = await getGeminiClient()!.getGenerativeModel(
    {
      model,
      systemInstruction: SYSTEM_PROMPT,
      // Newer models spend part of maxOutputTokens on reasoning, so leave plenty for the JSON.
      generationConfig: { temperature: 1, maxOutputTokens: 16_384, responseMimeType: 'application/json' },
    },
    { timeout: ATTEMPT_TIMEOUT_MS },
  ).generateContent({ contents: [{ role: 'user', parts: [{ text: prompt }] }] })

  let json: unknown
  try { json = JSON.parse(response.response.text()) } catch { throw new GeminiSchemaError('not valid JSON') }
  const parsed = phraseResponseSchema.safeParse(json)
  if (!parsed.success) throw new GeminiSchemaError(parsed.error.issues[0]?.message ?? 'wrong shape')
  return parsed.data.phrases
}

export async function writePhrases(
  topics: string[],
  each: number,
  { allowSmallModel, pauseMs }: { allowSmallModel: boolean; pauseMs: number },
) {
  if (!getGeminiClient()) throw new GeminiUnavailable()
  const prompt   = buildPrompt(topics, each)
  const attempts: string[] = []
  const retired  = new Set<string>()
  const better   = geminiModelChain().filter(m => m !== SMALL_GEMINI_MODEL)
  const rounds   = [...Array.from({ length: ROUNDS }, () => better), ...(allowSmallModel ? [[SMALL_GEMINI_MODEL], [SMALL_GEMINI_MODEL]] : [])]

  for (const [round, models] of rounds.entries()) {
    if (round > 0) await new Promise(r => setTimeout(r, pauseMs * round))
    for (const model of models.filter(m => !retired.has(m))) {
      const startedAt = Date.now()
      try {
        const phrases = await ask(model, prompt)
        console.log(`[gemini] ${model} wrote ${phrases.length} phrasings in ${Date.now() - startedAt}ms${attempts.length ? ` (after: ${attempts.join('; ')})` : ''}`)
        return { model, phrases }
      } catch (err) {
        if (err instanceof GeminiSchemaError) { attempts.push(`${model}: ${err.message}`); continue }
        const { kind, status } = classify(err)
        attempts.push(`${model}: ${status ?? (err instanceof Error ? err.name : 'error')} after ${Date.now() - startedAt}ms`)
        if (kind === 'stop') throw new GeminiExhausted(attempts)
        if (kind === 'retired') retired.add(model)
      }
    }
  }
  throw new GeminiExhausted(attempts)
}
