import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { memoryStorage } from '@/src/__tests__/memory-storage'
import { AI_STATUS_EMAIL, canSeeAiStatus, readAiStatus, writeAiStatus } from '../ai-status'

let storage: ReturnType<typeof memoryStorage>
beforeEach(() => { storage = memoryStorage(); vi.stubGlobal('sessionStorage', storage) })
afterEach(() => { vi.unstubAllGlobals() })

it('only the demo account sees the line', () => {
  expect(canSeeAiStatus(AI_STATUS_EMAIL.toUpperCase())).toBe(true)
  for (const email of ['someone@example.com', `x${AI_STATUS_EMAIL}`, '', null, undefined]) expect(canSeeAiStatus(email)).toBe(false)
})

describe('the saved status', () => {
  it('comes back as written', () => { writeAiStatus({ source: 'gemini', at: 5 }); expect(readAiStatus()).toEqual({ source: 'gemini', at: 5 }) })
  it.each(['', 'null', '{', '{"source":"other","at":1}', '{"source":"gemini","at":"1"}', '{"source":"gemini"}'])('ignores %s', raw => {
    if (raw) storage.items.set('solace-ai-status', raw)
    expect(readAiStatus()).toBeNull()
  })
  it('copes with blocked storage', () => {
    vi.stubGlobal('sessionStorage', memoryStorage(true))
    expect(() => writeAiStatus({ source: 'gemini', at: 1 })).not.toThrow()
    expect(readAiStatus()).toBeNull()
  })
})
