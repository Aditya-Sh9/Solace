// npm run phrases:refill: stock the phrase library now instead of waiting for the server's schedule.
import { prisma } from './services/prisma'
import { refillPhrases } from './services/phrases/refill'

refillPhrases()
  .then(({ stopped }) => { process.exitCode = stopped ? 1 : 0 })
  .catch(err => { console.error(err instanceof Error ? err.message : err); process.exitCode = 1 })
  .finally(() => prisma.$disconnect())
