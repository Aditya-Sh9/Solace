// Getting the journal key ready while the password is in hand, and forgetting it again at sign-out.

import { getJournalSalt } from '@/src/lib/api/journal'
import { deriveKey, cacheKey, clearCachedKey } from '@/src/lib/journal-crypto'

// The salt comes from the backend, which can take most of a minute to wake up. Signing in waits this
// long for it, then carries on; the key still lands in the background if the answer comes later.
const KEY_WAIT_MS = 2500

// Bumped by every sign-in and sign-out, so a late key is never cached for someone who has left.
let authTurn = 0

/** Best-effort: without a cached key the journal simply asks for the password. Never blocks or throws. */
export async function prepareJournalKey(password: string): Promise<void> {
  const turn = ++authTurn
  const derive = async () => {
    const { data } = await getJournalSalt()
    // A journal pinned to a passphrase must never get a password-derived key cached —
    // pages written with it would then never open with the passphrase.
    if (!data || data.keyKind === 'PASSPHRASE') return
    const key = await deriveKey(password, data.salt)
    if (turn === authTurn) await cacheKey(key)
  }
  await Promise.race([
    derive().catch(() => { /* the journal's unlock prompt covers it */ }),
    new Promise(resolve => setTimeout(resolve, KEY_WAIT_MS)),
  ])
}

/** Drops the key, and makes sure one still being worked out is never kept. */
export function forgetJournalKey(): void {
  authTurn++
  clearCachedKey()
}
