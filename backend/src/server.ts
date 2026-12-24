import app from "./app";
import { env } from "./config/env";
import { geminiModelChain } from "./services/gemini/client";
import { startPhraseSchedule } from "./services/phrases/refill";

if (!env.GEMINI_API_KEY) {
  console.warn('[solace-backend] GEMINI_API_KEY not set — insights will use the starter phrasings only');
} else {
  console.log(`[solace-backend] Gemini models (in order): ${geminiModelChain().join(' -> ')}`);
}

app.listen(env.PORT, () => {
  console.log(`[solace-backend] running on port ${env.PORT} (${env.NODE_ENV})`);
  // Production only: a dev server restarts on every save. Locally, use `npm run phrases:refill`.
  if (env.NODE_ENV === 'production') startPhraseSchedule();
});
