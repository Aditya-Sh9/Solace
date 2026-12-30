import { describe, it, expect } from 'vitest'
import type { JSONContent } from '@tiptap/core'
import { encodePayload, decodePayload, docToText, payloadBytes, payloadPreview, EMPTY_DOC, PAYLOAD_MAX_BYTES, type JournalPayload } from '../journal-payload'

const doc = (...lines: string[]): JSONContent => ({ type: 'doc', content: lines.map(text => text ? { type: 'paragraph', content: [{ type: 'text', text }] } : { type: 'paragraph' }) })
const previous = (text = 'before') => ({ doc: doc(text), savedAt: '2026-12-20T10:00:00.000Z' })

describe('encodePayload and decodePayload', () => {
  it.each<[string, JournalPayload]>([
    ['a page with a mood',         { mood: 3, doc: doc('hello') }],
    ['mood 0, the lowest face',    { mood: 0, doc: doc('hello') }],
    ['no mood picked',             { mood: null, doc: doc('hello') }],
    ['a page with an older version', { mood: 2, doc: doc('after'), previous: previous() }],
  ])('%s comes back the same', (_name, payload) => { expect(decodePayload(encodePayload(payload))).toEqual(payload) })

  it('drops the older version when both no longer fit, never the page itself', () => {
    const half = 'x'.repeat(PAYLOAD_MAX_BYTES * 0.6)
    const encoded = encodePayload({ mood: 1, doc: doc(half), previous: previous(half) })
    expect(payloadBytes(encoded)).toBeLessThanOrEqual(PAYLOAD_MAX_BYTES)
    expect(decodePayload(encoded)).toEqual({ mood: 1, doc: doc(half) })
  })
  it('measures Hindi by its real size, not by letters', () => {
    const half = 'अ'.repeat(PAYLOAD_MAX_BYTES / 5) // 3 bytes each: two of these don't fit
    expect(decodePayload(encodePayload({ mood: 1, doc: doc(half), previous: previous(half) }))).not.toHaveProperty('previous')
    expect(payloadBytes('अ')).toBe(3)
  })
})

describe('decodePayload with anything unexpected', () => {
  it.each(['just words', '{"half":', '[1,2]', '"text"', '42', '{"v":2,"doc":{}}'])('shows %s as text instead of losing it', text => {
    const page = decodePayload(text)
    expect(page.mood).toBeNull()
    expect(docToText(page.doc)).toBe(text)
  })
  it('keeps the lines of plain text', () => { expect(docToText(decodePayload('one\n\ntwo').doc)).toBe('one\n\ntwo') })
  it.each([-1, 6, 2.5, '3', null])('mood %s counts as not picked', mood => {
    expect(decodePayload(JSON.stringify({ v: 1, mood, doc: EMPTY_DOC })).mood).toBeNull()
  })
  it('a page without a document opens empty', () => { expect(decodePayload('{"v":1,"mood":2}')).toEqual({ mood: 2, doc: EMPTY_DOC }) })
  it.each([{}, { doc: doc('x') }, { doc: 'x', savedAt: 'y' }, { savedAt: 'y' }, 'x'])('ignores a broken older version', broken => {
    expect(decodePayload(JSON.stringify({ v: 1, mood: 1, doc: doc('x'), previous: broken }))).not.toHaveProperty('previous')
  })
})

describe('docToText and payloadPreview', () => {
  it('reads headings and lists as lines', () => {
    const rich: JSONContent = { type: 'doc', content: [
      { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Today' }] },
      { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'walked' }] }] }] },
    ] }
    expect(docToText(rich).split('\n').filter(Boolean)).toEqual(['Today', 'walked'])
  })
  it('a document it cannot read gives no preview rather than an error', () => {
    expect(docToText({ type: 'doc', content: [{ type: 'hologram' }] })).toBe('')
  })
  it('previews the first line with words in it', () => { expect(payloadPreview(doc('', '   ', 'the first', 'the second'))).toBe('the first') })
  it('an empty page has an empty preview', () => { expect(payloadPreview(EMPTY_DOC)).toBe('') })
  it('cuts a long line at the limit, with a mark', () => {
    expect(payloadPreview(doc('a'.repeat(60)))).toBe('a'.repeat(60))
    expect(payloadPreview(doc('a'.repeat(61)))).toBe('a'.repeat(59) + '…')
    expect(payloadPreview(doc('abcd efgh'), 6)).toBe('abcd…')
  })
  it('never cuts an emoji in half', () => {
    for (const max of [4, 5, 6, 7]) expect(payloadPreview(doc('😴'.repeat(20)), max)).toMatch(/^(😴)+…$/u)
  })
})
