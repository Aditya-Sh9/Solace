import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    include: ['src/**/__tests__/**/*.test.ts'],
    setupFiles: ['src/__tests__/setup.ts'],
    // dotenv never replaces a variable that is already set, so these keep the real .env out of every test.
    env: {
      DATABASE_URL:              'postgresql://test:test@db.invalid:5432/test',
      SUPABASE_URL:              'https://supabase.invalid',
      SUPABASE_SERVICE_ROLE_KEY: 'test-service-key',
      GEMINI_API_KEY:            '',
      ML_SERVICE_URL:            'http://ml.invalid',
      ML_API_KEY:                'test-ml-key',
      TRUST_PROXY_HOPS:          '0',
    },
  },
})
