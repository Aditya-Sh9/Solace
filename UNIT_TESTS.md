# Unit tests

| Part | Tests | Tool | What they cover |
|---|---|---|---|
| Backend (`backend/`) | 495 | Vitest | Every API route, sign-in check, rate limits, error answers, settings, check-in maths, cycle phases, the rule engine, the insight pipeline, the phrase library |
| Frontend (`frontend/`) | 212 | Vitest | Journal encryption, the API client, page redirects, the Google sign-in callback, dates, graph data, themes, wellness wording |
| ML service (`ml-service/`) | 113 | pytest | API key check, input checks, feature building, training rules, predictions |

820 in total. They cover 95.6% of the backend's statements. None of them needs a database, a server, an API key or the internet.

## Running them

```powershell
cd backend;     npm test
cd frontend;    npm test
cd ml-service;  py -3.14 -m pytest -q     # any Python with requirements.txt installed
```

## Bugs they found

37 of the new tests failed when first run on the code as it was. All of these are fixed:

| Bug | Effect |
|---|---|
| Two requests for the journal salt at the same moment each made their own, and the later one replaced the first | Pages locked with the replaced one could never be opened again |
| A redirect dropped the cookie Supabase had just renewed (`proxy.ts`) | Someone opening `/login` with a session due for renewal could be signed out soon after |
| Setting up a cycle, or editing a profile, did not create the account row first | Error 500 for anyone signed in who had skipped onboarding |
| "The past week" was counted from the UTC clock | In the evening in the Americas, insights read six days instead of seven. In the early morning in India they could reach back eight |
| Broken JSON or an oversized request answered 500 | The wrong error, and the log line quoted part of what the person had written |
| An error after an answer had started tried to send a second answer | A second error on top of the first |
| `/api/checkin/history` accepted negative and fractional `days` | The oldest check-ins instead of the newest, or an error 500 |
| Symptoms and foods had no length limit, and onboarding had no limit on how many | Up to 100 KB of text stored as one "symptom" |
| A name made only of spaces was accepted | A greeting with nobody in it |
| Flying west with an entry dated "tomorrow" broke the streak | The streak showed 0 |
| The symptom chart said "mostly" for an even split between two phases | It claimed a pattern that wasn't there |
| Journal previews could cut an emoji in half | A broken character at the end of the preview |
| ML service: an unreadable date crashed the request, and dates like `2026-1-5` were accepted | Error 500, or the wrong day taken as the newest |
| ML service: an API key with an accented letter crashed the check | Error 500 instead of 401 |

## What changed in the code to make testing possible

Pure logic moved out of components and hooks into `frontend/src/lib/` (`journal-page.ts`, `auth/journal-key.ts`,
`format/graph-points.ts`, `format/measures.ts`, `wellness/symptom-rows.ts`), and the backend's error handler into
`middleware/error-handler.ts`. The screens look the same.

## Safety

- The backend tests use made-up settings (`vitest.config.ts`), so `.env` is never used and the real database, Gemini and
  ML service can't be reached. The frontend and ML tests do the same.
- `fetch` is switched off in every Vitest run. A test that needs an answer supplies its own.
- Route tests run in memory: no port is opened and the database is a stand-in.

## How the tests were checked

- 66 deliberate breakages, one line at a time: removing an ownership check, shifting a limit, reusing an encryption IV. All 66
  are noticed. Three slipped through at first, one of them in the journal salt fix, and those tests were tightened.
- Backend and frontend tests also pass with the clock set to Los Angeles, India and Auckland.
- The encryption is compared with Node's own implementation, so a change that would lock people out of old pages fails.

## Not covered

- How components look, and the state inside the larger hooks (`use-journal`, `use-wellness`, `use-speech-dictation`). Testing
  those needs a simulated browser, which would be a new dependency.
- `app.ts` and `server.ts`, which only connect the tested parts, and the database itself.

## Decide later

- "Week" on the mood graph shows the last seven check-ins, not the last seven days. For someone who logs rarely it can cover months.
- PBKDF2 uses 300,000 rounds; current advice is 600,000. Changing it needs a stored count per account, or old pages stop opening.
- `frontend/src/lib/format/greeting.ts` isn't used anywhere. In `routes/wellness.ts`, the "period longer than the cycle allows"
  message can't appear, because the limits before it already rule that out.
