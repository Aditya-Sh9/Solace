'use client'

import { useState, useEffect, useCallback } from 'react'
import type { User, Session } from '@supabase/supabase-js'
import { createClient } from '@/src/lib/supabase/client'
import { getJournalSalt } from '@/src/lib/api/journal'
import { deriveKey, cacheKey, clearCachedKey } from '@/src/lib/journal-crypto'
import { OAUTH_INTENT_COOKIE, type OAuthIntent } from '@/src/lib/auth/oauth-intent'

export interface UseAuthReturn {
  user:    User | null
  session: Session | null
  loading: boolean
  signIn:  (email: string, password: string) => Promise<{ error: string | null }>
  signUp:  (email: string, password: string, name: string) => Promise<{ error: string | null; needsConfirmation: boolean }>
  signInWithGoogle: (intent?: OAuthIntent) => Promise<{ error: string | null }>
  signOut: () => Promise<void>
}

// SSO-only accounts never type a password, so the journal can't derive its key from one —
// those users set a separate journal passphrase instead (security-rules.md). This is the switch.
export function hasPasswordIdentity(user: User): boolean {
  return user.identities?.some(i => i.provider === 'email') ?? false
}

// The salt comes from the backend, which can take most of a minute to wake up. Signing in waits this
// long for it, then carries on; the key still lands in the background if the answer comes later.
const KEY_WAIT_MS = 2500

// Bumped by every sign-in and sign-out, so a late key is never cached for someone who has left.
let authTurn = 0

/** Best-effort: without a cached key the journal simply asks for the password. Never blocks or throws. */
async function prepareJournalKey(password: string): Promise<void> {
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

export function useAuth(): UseAuthReturn {
  const [user,    setUser]    = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setUser(session?.user ?? null)
      setLoading(false)
    })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
      setUser(session?.user ?? null)
    })
    return () => subscription.unsubscribe()
  }, [])

  const signIn = useCallback(async (email: string, password: string) => {
    const { error } = await createClient().auth.signInWithPassword({ email, password })
    if (!error) {
      // Password is only ever in scope here, inside this closure, so the journal key is derived now.
      await prepareJournalKey(password)
    }
    return { error: error?.message ?? null }
  }, [])

  const signUp = useCallback(async (email: string, password: string, name: string) => {
    const { data, error } = await createClient().auth.signUp({
      email, password,
      // Where the confirmation link lands once email confirmation is on; it signs them in from there.
      options: { data: { name }, emailRedirectTo: `${window.location.origin}/auth/callback` },
    })
    if (!error && data.session) {
      // Only possible when email confirmation is off / already satisfied — otherwise
      // there's no session yet to call the backend with, and the key derives on the
      // eventual first real sign-in instead.
      await prepareJournalKey(password)
    }
    return {
      error: error?.message ?? null,
      needsConfirmation: !error && !data.session,
    }
  }, [])

  const signInWithGoogle = useCallback(async (intent: OAuthIntent = 'login') => {
    // On success the browser leaves for Google, so this only ever resolves with an error.
    // No journal key here — there is no password in scope (see hasPasswordIdentity).
    // The callback reads this to tell "signed up with a Google account that already has
    // Solace" apart from a plain login. A cookie, not a redirect param: the redirect URL
    // must match Supabase's allow-list exactly.
    document.cookie = `${OAUTH_INTENT_COOKIE}=${intent}; Max-Age=600; Path=/; SameSite=Lax`
    const { error } = await createClient().auth.signInWithOAuth({
      provider: 'google',
      options:  {
        redirectTo: `${window.location.origin}/auth/callback`,
        // Always show Google's account chooser. Without it, a browser signed in to one Google
        // account (with consent already given) went straight back in — logging out and
        // "signing up" again both silently reused the last account (bug, 2026-10-22).
        queryParams: { prompt: 'select_account' },
      },
    })
    return { error: error?.message ?? null }
  }, [])

  const signOut = useCallback(async () => {
    authTurn++
    await createClient().auth.signOut()
    clearCachedKey()
  }, [])

  return { user, session, loading, signIn, signUp, signInWithGoogle, signOut }
}
