// Banned phrases, matched as whole words: plain substring matching threw out "secure" for "cure" and
// "air conditioning" for "condition". `\w*` covers the word's other endings where those are banned too.
// Covers: prescriptive language, clinical register, soft-clinical phrasing, causation language (Phase 4).
const BANNED: Record<string, string> = {
  'optimize':           'optimi[sz]\\w*',
  'you should':         'you should',
  'you must':           'you must',
  'you need to':        'you need to',
  'you are deficient':  'deficient',
  'diagnose':           'diagnos\\w*',
  'treatment':          'treatments?',
  'cure':               'cure[sd]?',
  'condition':          'conditions?',
  'disorder':           'disorders?',
  'prescribe':          'prescri\\w*',
  'medication':         'medicat\\w*',
  'unfortunately':      'unfortunately',
  'research suggests':  'research (suggests|shows)',
  'studies show':       'studies (show|suggest)',
  'evidence indicates': 'evidence (indicates|shows|suggests)',
  'clinical':           'clinical(ly)?',
  'supplement':         'supplement\\w*',
  'deficiency':         'deficienc(y|ies)',
  // causation language — patterns suggest correlation, never causation
  'improves':           'improves',
  'causes':             'caus(es|ed|ing)',
  'leads to':           '(leads|leading|led) to',
  'because of':         'because of',
}
const BANNED_PATTERNS = Object.entries(BANNED).map(([name, pattern]) => ({ name, regex: new RegExp(`\\b(${pattern})\\b`, 'i') }))

export interface ToneResult {
  ok:   boolean
  hits: string[]
}

export function validateTone(text: string): ToneResult {
  const hits = BANNED_PATTERNS.filter(b => b.regex.test(text)).map(b => b.name)
  return { ok: hits.length === 0, hits }
}
