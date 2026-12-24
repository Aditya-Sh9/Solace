import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join, resolve, dirname, relative } from 'node:path'
import { buildPrompt, SYSTEM_PROMPT } from '../prompts/phrases'
import { TOPICS } from '../../phrases/topics'

// "No AI company sees what you share." These tests are what makes that more than a sentence on a page.
// If one fails, a path from someone's data to Gemini may have opened. Don't loosen it to make it pass.

const SRC   = resolve(__dirname, '../../..')
const files = (readdirSync(SRC, { recursive: true }) as string[])
  .filter(f => f.endsWith('.ts') && !f.includes('__tests__')).map(f => join(SRC, f))
const name  = (f: string) => relative(SRC, f).replaceAll('\\', '/')
const code  = (f: string) => readFileSync(f, 'utf8')

/** Everything a file pulls in at runtime, followed all the way down. */
function reaches(entry: string, seen = new Set<string>()): Set<string> {
  if (seen.has(entry)) return seen
  seen.add(entry)
  for (const [, spec] of code(entry).matchAll(/^(?:import|export)(?! type)[^'"]*from ['"](\.[^'"]+)['"]/gm)) {
    const base = resolve(dirname(entry), spec)
    const file = [`${base}.ts`, join(base, 'index.ts')].find(existsSync)
    if (file) reaches(file, seen)
  }
  return seen
}

describe('what can reach Gemini', () => {
  it('one file sends requests, and only the scheduled refill uses it', () => {
    expect(files.filter(f => /generateContent|startChat|embedContent/.test(code(f))).map(name)).toEqual(['services/gemini/write-phrases.ts'])
    expect(files.filter(f => /generativelanguage\.googleapis/.test(code(f)))).toEqual([])
    expect(files.filter(f => /@google\/generative-ai/.test(code(f))).map(name)).toEqual(['services/gemini/client.ts'])
    expect(files.filter(f => /from ['"].*write-phrases['"]/.test(code(f))).map(name)).toEqual(['services/phrases/refill.ts'])
    expect(files.filter(f => /from ['"].*phrases\/refill['"]/.test(code(f))).map(name).sort()).toEqual(['refill-phrases.ts', 'server.ts'])
  })

  it('nothing that handles a request can reach the Gemini client', () => {
    const reached = [...reaches(join(SRC, 'app.ts'))].map(name)
    expect(reached).toContain('services/insight-pipeline.ts') // the walk really does follow imports
    expect(reached.filter(f => /gemini\/(client|write-phrases|prompts)|phrases\/refill/.test(f))).toEqual([])
  })

  it('the refill reads one table, and it is not about people', () => {
    const tables = [...code(join(SRC, 'services/phrases/refill.ts')).matchAll(/prisma\.(\$?\w+)/g)].map(m => m[1])
    expect(new Set(tables)).toEqual(new Set(['phrase']))
    const model = readFileSync(resolve(SRC, '../prisma/schema.prisma'), 'utf8').match(/model Phrase \{[\s\S]*?\n\}/)![0]
    expect(model).not.toMatch(/\bUser\b\s*@relation|userId|user_id/)
  })

  it('a prompt can only be built from known topics', () => {
    expect(() => buildPrompt(['SLEEP_DEBT', 'isha@example.com slept 4 hours'], 4)).toThrow('Not a known topic')
    expect(() => buildPrompt(['constructor'], 4)).toThrow()
  })

  it('the full set of prompts holds blanks, not values', () => {
    const everything = SYSTEM_PROMPT + buildPrompt([...TOPICS.keys()], 4)
    expect(everything).toContain('{short_nights}')
    expect(everything).not.toMatch(/@|\b20\d\d-\d\d-\d\d\b|\b\d+ of \d+\b/)
  })
})
