import { describe, it, expect, vi, beforeEach } from 'vitest'

const env: { GEMINI_API_KEY?: string; GEMINI_MODEL?: string } = {}
vi.mock('../../../config/env', () => ({ env }))
const { geminiModelChain, getGeminiClient, DEFAULT_GEMINI_MODEL, SMALL_GEMINI_MODEL } = await import('../client')

beforeEach(() => { delete env.GEMINI_API_KEY; delete env.GEMINI_MODEL })

describe('geminiModelChain', () => {
  it('starts with the default and ends with the small one', () => {
    const chain = geminiModelChain()
    expect(chain[0]).toBe(DEFAULT_GEMINI_MODEL)
    expect(chain.at(-1)).toBe(SMALL_GEMINI_MODEL)
  })
  it('puts a configured model first and never lists one twice', () => {
    env.GEMINI_MODEL = 'gemini-3.6-flash'
    expect(geminiModelChain()).toEqual(['gemini-3.6-flash', SMALL_GEMINI_MODEL])
  })
})

it('there is no client without a key, and only one with it', () => {
  expect(getGeminiClient()).toBeNull()
  env.GEMINI_API_KEY = 'k'
  expect(getGeminiClient()).toBe(getGeminiClient())
})
