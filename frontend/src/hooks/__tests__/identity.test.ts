import { describe, it, expect } from 'vitest'
import type { User } from '@supabase/supabase-js'
import { hasPasswordIdentity } from '../use-auth'
import { getDisplayName } from '../use-cycle-access'

const user = (o: object) => o as unknown as User

describe('hasPasswordIdentity', () => {
  it.each([
    ['an email account',        [{ provider: 'email' }],                          true],
    ['Google only',             [{ provider: 'google' }],                         false],
    ['both',                    [{ provider: 'google' }, { provider: 'email' }],  true],
    ['no list at all',          undefined,                                        false],
  ])('%s', (_name, identities, expected) => { expect(hasPasswordIdentity(user({ identities }))).toBe(expected) })
})

describe('getDisplayName', () => {
  const google = user({ email: 'mira.k@example.com', user_metadata: { full_name: 'Mira Kapoor', name: 'mk' } })
  it('prefers the name typed in onboarding, then the provider, then the email', () => {
    expect(getDisplayName(google, 'Mimi')).toBe('Mimi')
    expect(getDisplayName(google, null)).toBe('Mira Kapoor')
    expect(getDisplayName(user({ email: 'mira.k@example.com', user_metadata: { name: 'mk' } }), null)).toBe('mk')
    expect(getDisplayName(user({ email: 'mira.k@example.com', user_metadata: {} }), null)).toBe('mira.k')
  })
  it('is empty text, never "undefined", when nothing is known', () => {
    expect(getDisplayName(null, null)).toBe('')
    expect(getDisplayName(user({}), '')).toBe('')
  })
})
