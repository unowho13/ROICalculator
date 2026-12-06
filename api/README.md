# Contact form API

Azure Functions app (Node.js 22, Flex Consumption) behind the `/contact` page. **Not deployed yet.**

| Endpoint | What it does |
|---|---|
| `POST /api/contact` | Checks origin, JSON body, fields, Cloudflare Turnstile and the rate limit, then puts the submission on a Storage queue and answers `202`. It never talks to SQL. |
| `OPTIONS /api/contact` | CORS preflight. Only hosts in `CONTACT_ALLOWED_ORIGINS` get CORS headers. |
| `GET /api/health` | `{"ok":true}` when all settings are present. Reveals nothing else. |
| timer, hourly | Deletes rate-limit hashes older than the current hour. |

The queue-to-SQL Save function comes in the next step.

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

## Tests
`cd api && npm ci && npm test`. They need no Azure and run on every PR (`.github/workflows/contact-api.yml`).
