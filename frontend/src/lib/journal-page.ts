// One journal page as the screen shows it, opened from the sealed row the server returns.

import { decryptText } from '@/src/lib/journal-crypto'
import { decodePayload, payloadPreview, type JournalPayload } from '@/src/lib/journal-payload'
import { entryISODate } from '@/src/lib/format/journal-date'
import type { JournalEntryRecord } from '@/src/types/journal'

const EDITED_AFTER_MS = 60_000

export interface JournalPage extends JournalPayload {
  id:         string
  date:       string   // YYYY-MM-DD
  preview:    string
  edited:     boolean
  createdAt:  string
  updatedAt:  string
  unreadable: boolean  // locked under a different key — shown, never dropped
}

export async function decryptRecord(key: CryptoKey, r: JournalEntryRecord): Promise<JournalPage> {
  const base = {
    id:        r.id,
    date:      entryISODate(r.date),
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
    edited:    new Date(r.updatedAt).getTime() - new Date(r.createdAt).getTime() > EDITED_AFTER_MS,
  }
  try {
    const payload = decodePayload(await decryptText(key, r.ciphertext, r.iv))
    return { ...base, ...payload, preview: payloadPreview(payload.doc), unreadable: false }
  } catch {
    return { ...base, mood: null, doc: { type: 'doc' }, preview: '', unreadable: true }
  }
}

// Newest first by when the page was begun — matches the server's createdAt/id ordering.
export function sortNewestFirst(pages: JournalPage[]): JournalPage[] {
  return [...pages].sort((a, b) =>
    a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : a.id < b.id ? 1 : -1)
}
