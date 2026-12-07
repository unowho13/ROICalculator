# Contact form API

Azure Functions app (Node.js 24, Flex Consumption) behind the `/contact` page. Deployed to dev by `.github/workflows/contact-api-deploy.yml`.

| Endpoint | What it does |
|---|---|
| `POST /api/contact` | Checks origin, JSON body, fields, Cloudflare Turnstile and the rate limit, then puts the submission on a Storage queue and answers `202`. It never talks to SQL. |
| `OPTIONS /api/contact` | CORS preflight. Only hosts in `CONTACT_ALLOWED_ORIGINS` get CORS headers. |
| `GET /api/health` | `{"ok":true}` when all settings are present. Reveals nothing else. |
| queue `contact-submissions` | **Save**: writes each submission to SQL through `contact.InsertSubmission`. Database asleep, paused for the month, unreachable or misconfigured: the message goes back on the queue with a growing wait (1 min, doubling, max 6 h) until it saves or turns 35 days old. Data SQL can never accept goes to `contact-failed`, kept for the rest of its 35 days. |
| timer, hourly | Deletes rate-limit hashes older than the current hour. |

## Rules the code enforces
- Collects only `name`, `email`, `message` (plus the Turnstile token, which isn't stored). Any other field is rejected.
- Limits: name 100, email 254, message 5,000 characters. No line breaks in name or email. Control, zero-width and bidi characters are stripped.
- Visitors only ever see fixed messages and a reference ID. No internal details.
- Logs go through `safeLogger`, which keeps only short codes and numbers: never name, email, message, IP or token. A unit test checks this.
- The IP is stored only as a keyed hash in an hourly bucket, deleted within about 2 hours.
- Queue messages live 35 days, enough to outlast a database paused until the 1st of the next month.

## Settings (Functions app settings, none in the repo)
| Setting | Example | Notes |
|---|---|---|
| `CONTACT_ALLOWED_ORIGINS` | `applied-ai-center.com` | Comma-separated hosts; `*` matches one label (dev previews) |
| `TURNSTILE_SECRET` | `@Microsoft.KeyVault(SecretUri=...)` | Key Vault reference, never a pasted value |
| `TURNSTILE_HOSTNAMES` | `applied-ai-center.com` | Defaults to the allowed origins |
| `STORAGE_QUEUE_SERVICE_URI` / `STORAGE_TABLE_SERVICE_URI` | `https://<account>.queue.core.windows.net` | Managed identity sign-in, no keys |
| `RATE_LIMIT_PER_IP_HOUR` / `RATE_LIMIT_GLOBAL_DAY` | `5` / `100` | |
| `ContactStorage__queueServiceUri` | `https://<account>.queue.core.windows.net` | Queue trigger connection (managed identity) |
| `SQL_SERVER` / `SQL_DATABASE` | `<server>.database.windows.net` / `contact` | Managed identity sign-in; no password setting exists |
| `NOTIFY_ACS_ENDPOINT` / `NOTIFY_FROM` / `NOTIFY_TO` | `https://<name>.<region>.communication.azure.com` / `DoNotReply@<id>.azurecomm.net` / owner inbox | Optional new-message email via Azure Communication Services (managed identity, role Communication and Email Service Owner). Carries a reference and the steps to read it, no visitor data. Any one missing = no email |

## Tests
- Unit: `cd api && npm ci && npm test`. No Azure, no containers.
- Integration: start SQL Server and Azurite in Docker (see `.github/workflows/contact-api.yml`), set `SQL_SA_PASSWORD`, then `npm run test:integration`. Covers the full path, database down, bad data, duplicate delivery, injection text, insert-only permissions and the Table-backed rate limiter.

Both run on every PR that touches `api/` or `db/`.
