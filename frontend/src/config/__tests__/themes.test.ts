import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { DEFAULT_MODE, DEFAULT_THEME, getThemeDefinition, getTokens, THEME_DEFINITIONS, type ThemeId } from '../themes'

const css = readFileSync(join(__dirname, '../../../app/globals.css'), 'utf8')
const squash = (s: string) => s.replace(/\s+/g, '').toLowerCase()

describe('themes', () => {
  // The colours live in two places: here, and in globals.css, which is what people actually see.
  it.each(THEME_DEFINITIONS.flatMap(t => (['light', 'dark'] as const).map(mode => [t.id, mode] as const)))('%s %s matches globals.css', (id, mode) => {
    const block = css.match(new RegExp(`\\[data-theme="${id}"\\]\\[data-mode="${mode}"\\] \\{([^}]*)\\}`))![1]
    for (const [token, value] of Object.entries(getTokens(id, mode))) {
      const name = token.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`).replace(/2$/, '-2')
      expect(squash(block.match(new RegExp(`--${name}:([^;]+);`))![1]), `--${name}`).toBe(squash(value))
    }
  })
  it('an unknown saved theme falls back to the default', () => {
    expect(getThemeDefinition('neon' as ThemeId).id).toBe(DEFAULT_THEME)
    expect(getTokens(DEFAULT_THEME, DEFAULT_MODE)).toBeDefined()
  })
})
