import { z } from 'zod'
import dotenv from 'dotenv'

dotenv.config()

const envSchema = z.object({
  PORT:                z.coerce.number().default(4000),
  NODE_ENV:            z.enum(['development', 'production', 'test']).default('development'),
  // How many proxies sit in front of the server, for the IP-keyed limit. 0 = don't trust
  // X-Forwarded-For at all. Never `true`: that lets a caller invent their own address.
  TRUST_PROXY_HOPS:    z.coerce.number().int().min(0).max(5).default(0),
  FRONTEND_URL:        z.string().default('http://localhost:3000'),
  DATABASE_URL:             z.string(),
  SUPABASE_URL:             z.string(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  GEMINI_API_KEY:      z.string().optional(),
  GEMINI_MODEL:        z.string().min(1).optional(), // primary model id; see services/gemini/client.ts
  ML_SERVICE_URL:      z.string().default('http://localhost:8000'),
  ML_API_KEY:          z.string().optional(),
})

export const env = envSchema.parse(process.env)
