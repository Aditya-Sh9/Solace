import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('.', import.meta.url)) } },
  test: {
    environment: 'node',
    include: ['**/__tests__/**/*.test.ts'],
    exclude: ['node_modules/**', '.next/**'],
    setupFiles: ['src/__tests__/setup.ts'],
    // Made-up addresses: vitest doesn't read .env.local, and these make sure nothing real is ever used.
    env: {
      NEXT_PUBLIC_SUPABASE_URL:      'https://supabase.invalid',
      NEXT_PUBLIC_SUPABASE_ANON_KEY: 'test-anon-key',
      NEXT_PUBLIC_API_URL:           'https://api.invalid',
    },
  },
})
