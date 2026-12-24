import express, { type NextFunction, type Request, type Response } from 'express'
import cors from 'cors'
import { env } from './config/env'
import { requireAuth } from './middleware/auth'
import { securityHeaders } from './middleware/security-headers'
import { addressLimiter, userLimiter, writeLimiter } from './middleware/rate-limits'
import onboardingRouter from './routes/onboarding'
import profileRouter    from './routes/profile'
import checkInRouter    from './routes/checkin'
import dashboardRouter  from './routes/dashboard'
import insightsRouter   from './routes/insights'
import patternsRouter   from './routes/patterns'
import journalRouter    from './routes/journal'
import wellnessRouter   from './routes/wellness'

const app = express()
app.disable('x-powered-by')
app.set('trust proxy', env.TRUST_PROXY_HOPS)

app.use(securityHeaders)
app.use(cors({ origin: env.FRONTEND_URL }))

// Before the limiters: an uptime ping shouldn't use anything up.
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'solace-backend' })
})

// Every /api route needs a login. Auth runs here, before the limits, so they can count per person.
app.use('/api', addressLimiter, requireAuth, userLimiter)

// Journal pages are sealed client-side and can be long (the route caps ciphertext at 360k chars),
// so they get a larger body limit. Parsed here first; the global parser then skips them.
app.use('/api/journal', express.json({ limit: '400kb' }))
app.use(express.json({ limit: '100kb' }))

app.use('/api/onboarding', writeLimiter(10),  onboardingRouter)
app.use('/api/profile',    writeLimiter(30),  profileRouter)
app.use('/api/checkin',    writeLimiter(30),  checkInRouter)
app.use('/api/dashboard',  dashboardRouter)
// The 6h cooldown in the pipeline is the real gate; this stops hammering the button.
app.use('/api/insights',   writeLimiter(10),  insightsRouter)
app.use('/api/patterns',   patternsRouter)
app.use('/api/journal',    writeLimiter(60),  journalRouter)
// The gentle log saves as chips are tapped (debounced client-side).
app.use('/api/wellness',   writeLimiter(120), wellnessRouter)

// Central error handler — catches all unhandled async errors thrown by routes
// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
  const timestamp = new Date().toISOString()
  const route     = `${req.method} ${req.path}`
  const message   = err instanceof Error ? err.message : String(err)
  console.error(`[${timestamp}] ERROR ${route}: ${message}`)
  if (err instanceof Error && err.stack) {
    console.error(err.stack)
  }
  res.status(500).json({ data: null, error: 'Something went wrong. Please try again.' })
})

export default app
