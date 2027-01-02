# Applied AI Center

The code behind https://applied-ai-center.com: guides, working AI agent examples and free planning calculators.

- [AI Agent ROI Calculator](https://applied-ai-center.com/tools/ai-agent-roi-calculator/)
- [AI Project Cost Calculator](https://applied-ai-center.com/tools/ai-project-cost-calculator/)
- [Insights](https://applied-ai-center.com/insights/)
- Agent code: [applied-ai-agents](https://github.com/unowho13/applied-ai-agents)

## AI Agent ROI Calculator

Vendor-neutral, static calculator for the run cost and ROI of a **custom AI agent** (not a broad seat rollout).
Flow: 1) what the agent produces (start from a template) → 2) platform → 3) model → 4) value (time saved or cost per outcome) → 5) project costs → 6) operating costs and timing → 7) risk adjustments. Every input has a ? help tip.

```
chrome.py                       shared header, menu, footer and author details for every page
build_pages.py                  home, About and 404 pages (the words, tiles and links are lists at the top)
build_insights.py               Insights posts and index
site/tools/ai-agent-roi-calculator/index.html   ROI calculator, generated from page.src.html (reads pricing.json; has a built-in fallback copy)
site/tools/ai-project-cost-calculator/index.html   AI Project Cost Calculator: team, suggested hours, cost, duration (edit directly; build.py only refreshes the header)
site/pricing.json               platforms, text/image/voice model prices, Copilot Studio credit rates, sources, dates
site/benchmarks.json            capability scores for the step 3 comparison chart, by task (Epoch AI, LMArena)
site/staticwebapp.config.json   Azure Static Web Apps headers and redirects (old addresses such as /project.html)
scripts/update-pricing.mjs      weekly AI-assisted price check
.github/workflows/update-pricing.yml   runs it every Monday (off until repo + secret exist)
scripts/update-benchmarks.mjs   weekly benchmark refresh (no API key)
.github/workflows/update-benchmarks.yml runs it every Monday before the price check
test/fixtures/                  offline test
```

## Architecture

Diagrams for the site and the features built on it. Each one appears in, and is explained by, its Insight. The `.html` files next to them are the self-contained SVG sources (render at 1920x1080, scale 2, with any headless browser).

| Diagram | Insight |
|---|---|
| [The website: build, deploy, hosting, weekly price check](docs/architecture/website-architecture.png) | [Building a website with Claude](https://applied-ai-center.com/insights/building-a-website-with-claude/) |
| [Secure contact form (`api/`, `db/`)](docs/architecture/contact-form-architecture.png) | [Adding a secure contact form with AI](https://applied-ai-center.com/insights/ai-built-secure-contact-form/) |
| [Hardened cloud environment](https://github.com/unowho13/applied-ai-agents/blob/main/docs/environment/architecture.png) | [Hardening a cloud environment before building AI agents](https://applied-ai-center.com/insights/hardening-cloud-environment-for-ai/) |
| [Public site assistant](https://github.com/unowho13/applied-ai-agents/blob/main/docs/site-assistant/architecture.png) (code in [applied-ai-agents](https://github.com/unowho13/applied-ai-agents)) | [Building a public AI assistant for this site](https://applied-ai-center.com/insights/ai-built-public-site-assistant-agent/) |
| [Site Q&A on AWS](https://github.com/unowho13/applied-ai-agents/blob/main/docs/site-qa-aws/architecture.png) (page in `site/demos/aws-site-qa/`, code in [applied-ai-agents](https://github.com/unowho13/applied-ai-agents)) | [Rebuilding this site's AI assistant on Amazon Bedrock](https://applied-ai-center.com/insights/ai-agent-amazon-bedrock-vs-azure/) |

![applied-ai-center.com architecture: build with Claude Code, code, test and deploy on GitHub, hosting on Azure Static Web Apps with a Cloudflare domain, and the Monday price check](docs/architecture/website-architecture.png)

## Who fills in what (v6)
1. What it produces: business owner. `site/business-checklist.pdf` (source `docs/business-checklist.html`) lists what to decide first.
2. Where it runs and 3. Which model: analyst or technical lead. The model is recommended from the actions turned on (Fast for Q&A, document answers and extraction; Balanced for tool tasks, files and code; Frontier if "complex or high-stakes" is ticked), choosing the lowest-cost model in that tier for the workload (cost-optimized). Any choice can be overridden.
4. Value and project costs: analyst or manager. Build cost is the sum of seven categories, each with help text; the default split weights testing (30%) above development (20%).

To edit the page, change `page.src.html` and run `python3 build.py`.

## AI Project Cost Calculator (`site/tools/ai-project-cost-calculator/index.html`)
Rough, suggestive estimate of what building an agent takes. Pick the same 8 build types (Simple/Standard/Complex; base hours in steps of 20), set effort factors (systems, low-code vs pro-code, data readiness, risk, team experience, contingency), and add team rows (common or custom role, name, location, $/hr suggested from role × location, % time, weekly cost at 40 hrs). Shows cost, hours with a range, duration, blended rate and hours by phase. "Send build cost to the ROI calculator" fills step 4's seven build categories (same split) through sessionStorage, and returns to the ROI scenario the user came from. Hours and rates are starting-point judgments, not market data.

## Platforms and how each is billed
| Platform | Billing model in the calculator | Price confidence |
|---|---|---|
| Microsoft Foundry | Tokens for the chosen model + hosting | Medium (OpenAI rates used as proxy for Azure) |
| Copilot Studio | Copilot Credits per action × $0.01; optional M365 Copilot waiver | Medium (credit rates High, $/credit third-party) |
| GitHub Copilot | Seats ($19/$39) include equal AI credits; overage at model API rates | High |
| Claude API | Tokens + hosting | High |
| Gemini API / Vertex AI | Tokens, per image, per audio minute + hosting | High |
| AWS Bedrock | Tokens (Claude, Nova, Llama) + hosting; image/voice not yet priced | Medium (third-party tracker of AWS Price List) |
| OpenAI API | Tokens, image, realtime voice + hosting | Medium (read from page summary) |

## Actions (what the agent produces)
Basic Q&A, answer from documents, multi-step tool use, file generation, document extraction (per page), image generation, real-time voice (per minute), coding agent task, analyze an image, transcribe audio (per minute), use a computer or website (one call per step), deep research (tokens plus a fee per search), classify or route (decision models where the platform has one, otherwise the text model), video clip (per second). Prices for these live in `transcriptionModels`, `videoModels`, `decisionModels` and `searchPrices` in `site/pricing.json`; the cheapest on the platform is the default. Models that can't read images or use a computer carry `textOnly` and `noComputerUse`. Token profiles are editable assumptions, not vendor data.

## Templates
Customer support agent, sales email writer, invoice processor, voice receptionist, code review agent, blank. Volumes, minutes saved and current cost per outcome are illustrative assumptions.

## Sharing (no server)
Copy share link: every input is compressed into the URL hash, so nothing is stored or sent to a server. Download PDF summary: one-page letter-size report via the browser's print window (Save as PDF). Copy summary text: plain text for email or Teams.

## Hosting cost
Azure Static Web Apps Free plan: $0, 100 GB bandwidth/month (site is about 100 KB per visit, so roughly a million visits), free SSL, 2 custom domains, no SLA. Over 100 GB the Free plan stops serving until the next month; Standard plan adds overage billing at $0.20/GB. Extra costs: custom domain (registrar, yearly) and the weekly AI price check (about $1-3/month in Claude API usage).

## Price updates
Weekly job reads each source page, Claude extracts prices, and a change is accepted only if (a) the quote appears on the page, (b) the new number appears in the quote, (c) confidence isn't Low, (d) it moved less than 40%. Otherwise a pull request asks for review. The check also lists new models it finds on vendor pages; a person decides whether to add them. Not automated: Copilot Studio credit rates, GitHub seat prices, per-minute voice conversions. The Azure Retail Prices API hook exists in the script but no model is wired to it until meter names are confirmed.

## What's New weekly Insight
`scripts/whats-new.mjs` (workflow `whats-new.yml`, Mondays 15:00 UTC, after the benchmark and price checks) writes `/insights/whats-new-in-ai-models/`. It uses LiteLLM's price list as a second source for every vendor and platform: it finds new models from the tracked vendors (including Google and AWS, whose pricing pages the price check can't read) and models a tracked platform added or retired. A platform is added to a model in `site/pricing.json` only when that platform's price matches; a removal needs a passed retirement date; anything else is listed for a person in `whats-new-report.md`. Claude (web search) adds a sourced consensus note per new model. Editions live in `data/whats-new/<date>.md`; last week's snapshot in `data/whats-new-state.json`. Editions opened a PR for preview through Dec 28, 2026 and publish directly from 2027-01-04 (Joel, 2027-01-02); repo variable `WHATS_NEW_AUTOPUBLISH` = `true`/`false` overrides. Offline: `node scripts/whats-new.mjs --dry-run --fixtures test/fixtures`; rebuild the post from editions: `--compose-only`.

## Adding new models
Every Monday, after What's New runs, `node scripts/model-candidates.mjs --auto` checks every text model on a tracked platform that the calculator lacks and applies the weekly rule (Joel, 2027-01-02):

- **Added automatically:** the newest model of its line with an independent benchmark score, or a new release (first seen in the last 21 days, tracked in `data/model-first-seen.json`) that follows a model already in the calculator, because independent scores usually follow within weeks.
- **Held automatically:** older models with no independent score, and new model lines with no score yet. They're added once a score appears.
- **Skipped:** superseded versions and models retiring within 90 days everywhere they're offered.
- **Specialty text models** (cybersecurity, healthcare, legal, finance, safety classification): the newest of each line is added automatically at the second source's list price, marked with `"specialty"` in `site/pricing.json`. The page labels them and **never recommends them** (`recommend()` and the tier bands ignore them); test T27 in `npm run test-calc` checks this. Access may need the vendor's approval, which the entry's note says.
- **Too specialized** (life sciences research): never added (`TOO_NARROW` in `scripts/whats-new.mjs`; Joel, 2027-01-02). What's New covers each one in a standing section (`data/specialized.json`, `scripts/specialized.mjs`) with what it is, how it can be used and sources, and invites readers to contact Joel to have it added. The Monday job writes up new ones, including capabilities Joel rejects; an entry with no source page is dropped.
- **Capability models** (voice and audio, text to speech, transcription, image, video, computer use, robotics) are **pointed out, not added**: the calculator prices that work through its own actions. They're listed in the issue and in What's New.
- Nothing is added on a week when benchmark scores can't be read.

The job then refreshes the What's New page (its "In the calculator?" column gives the public reason for each model, and each edition gets an "Also added to the calculator" list for models added after it, such as older models added once they had a score), the calculator page and the Excel workbook, and it rewrites one GitHub issue labeled `new-models` that lists what was added and what is held. No answer is needed. To override a pick, use `node scripts/model-candidates.mjs --add <id>,<id>`, `--skip <id> --why "reason"` or `--hold <id> --why "reason"`, then `node scripts/whats-new.mjs --compose-only`, `python3 build.py` and `python3 scripts/build-roi-workbook.py . site/ai-roi-calculator.xlsx`. Every decision is logged in `data/model-decisions.json` (`auto: true` for the weekly rule). After new models land, run the "Update benchmarks" workflow so they get scores. Offline test: `node test/model-candidates.test.mjs`.

## Adding new capabilities
A capability is a kind of work the agent does (an action in step 1), not a model. **Joel approves every new one before it goes in** (2027-01-02), mainly so nothing too specialized gets added; the auto-merge rule doesn't cover it. `data/capabilities.json` lists every one and its status: `live`, `proposed`, `approved`, `rejected`, `tracked` (What's New only, such as robotics) or `backlog`.

Every Monday the What's New job runs `node scripts/capabilities.mjs --spot`. It looks for price-list modes no entry claims, asks Claude (web search) for other new kinds of work, and drafts the unit, price, typical use and minutes saved, each marked as sourced or an estimate. The drafts go to one GitHub issue labeled `new-capabilities`. It never edits the calculator.

To decide: `--approve <id>` or `--reject <id> --why "reason"`; a rejected one isn't proposed again. To build an approved one: add it to `ACTIONS`, `SUPPORT` and `NEED` in `page.src.html` (leave out `common:true` unless most companies need it, so it shows under All), add its price branch to `unitCost()` if it isn't priced per token, mirror it in `scripts/build-roi-workbook.py`, update "How the numbers are calculated" and the FAQ if the formula changed, add a cost check to `test/calc-check.mjs`, then run `--live <id>`. `node test/capabilities.test.mjs` fails if the page has an action that isn't `live`.

## Benchmark updates
The chart at the bottom of step 3 plots each text model's capability against its blended price (3 input tokens per output token). "All tasks" uses the Epoch Capabilities Index; each action uses the closest LMArena arena: Q&A → Text (style control), documents → Document, multi-step tools → Agent Arena, extraction → Vision, coding → WebDev. File generation, image generation and real-time voice have no free public benchmark and say so. Both sources are CC BY 4.0, credited under the chart.

Every Monday the job reads Epoch's `eci_scores.csv` and LMArena's Hugging Face dataset, matches names to `site/pricing.json` (reasoning-effort variants like "(High)" collapse to the best score), rebuilds the page's fallback copy, commits and deploys. A source that can't be read, returns too few rows, or loses more than half its matches keeps last week's scores and opens a pull request. When a model has no score because the source names it differently, add the source's name to `aliases` in `site/benchmarks.json`.

Test offline: `npm run test-benchmarks`

## Turn on / deploy
1. Push this folder to a GitHub repo (`main` branch).
2. Azure portal → Create a resource → **Static Web App**. Plan: **Free**. Source: **GitHub**, pick this repo and `main`. Build presets: **Custom**. App location: `/site`. API location: blank. Output location: blank. Create.
   Azure adds a deploy workflow and a deployment-token secret to the repo, and the site is live at a `*.azurestaticapps.net` address within a few minutes. Every push to `main` redeploys.
3. GitHub repo → Settings → Secrets and variables → Actions → New secret `ANTHROPIC_API_KEY` (from console.anthropic.com; about $1 to $3 a month).
4. GitHub → Actions → "Update pricing" → Run workflow once to confirm it works. After that it runs every Monday.
5. Optional: custom domain in the Static Web App's "Custom domains" page (free certificate). This site uses `applied-ai-center.com` (Cloudflare DNS, DNS only: CNAME `@` and `www` to the `*.azurestaticapps.net` host, plus the Azure TXT validation record). It is set as the **default domain**, so Azure 301-redirects the `azurestaticapps.net` host and `www` to it, keeping the path and `#s=` share code. If the domain changes, update `og:url`, `og:image`, `twitter:image`, `canonical` and Umami `data-domains` in `page.src.html` , `chrome.py` and `site/tools/ai-project-cost-calculator/index.html`, then run `python3 build.py`.

Prices the checker can't read (marked `"check": "manual"` in `site/pricing.json`, with the reason in `checkWhy`) are skipped and listed under "Checked by hand" in each report: GitHub-only GPT models, Amazon Nova and Llama on Bedrock (AWS loads those with JavaScript), and converted image and voice figures. Check these by hand every few months.

Prices the vendor-page check can't confirm are compared with LiteLLM's open-source price list (`secondarySource` and each model's `altKey` in `site/pricing.json`). A match confirms the price; a mismatch opens a review. The second source never changes a price by itself.

New models found on vendor pages are reported once, then remembered in `seenModels`. Each run saves the page text it read as a `pages-read` artifact (kept 14 days) to help diagnose misses.

Test offline: `node scripts/update-pricing.mjs --dry-run --fixtures test/fixtures`

## Calculation checks

`npm run test-calc` loads `site/tools/ai-agent-roi-calculator/index.html` in headless Chromium and checks the calculation engine against 12 scenarios (signed time and outcome value, comparable cost per outcome, per-platform hosting, cost ledger reconciliation, external tools with ramp-up, phased build, growth, incomplete platforms, negative conservative case, share-link round trip). It needs Playwright with Chromium installed; it isn't a project dependency or part of CI.

## Accessibility checks

`node scripts/a11y-scan.mjs` scans every page in `site/` with axe-core (WCAG 2.2 AA + best practice) plus Chrome's two form-field checks (every field has an id or name; text fields have autocomplete), at desktop, phone and dark mode. Needs `npm i --no-save playwright axe-core`. `node scripts/lighthouse-scan.mjs` runs Lighthouse (mobile, median of 3) on every page of the live site and adds pages under target (performance 90, others 100) to the same report. Neither ever fails a build. The weekly `Accessibility and performance scan` workflow (Mondays after the price check) runs both and, only when it finds issues, opens a GitHub issue labeled `accessibility` and assigned to unowho13 asking yes or no on fixing them. It comments again only when findings change and closes the issue once a scan is clean. Calculator form fields need a `name` (or id) and `autocomplete="off"`; scrolling tables get a tab stop from a small script on each page.

## Insights posts

Posts are Markdown files in `insights/` with front matter (`title`, `slug`, `topic`, `order`, `tldr`, optional `description`, `dateModified`). Run `python3 build.py` (or `python3 build_insights.py`) to generate `site/insights/` and refresh the Insights entries in `site/llms.txt`. A `## Frequently asked questions` section with `###` questions becomes FAQPage JSON-LD automatically. Dates are never shown on the page; `dateModified` is used only in the Article schema and the sitemap. The index groups posts by topic, then `order`.

### Sitemap

`site/sitemap.xml` is generated, not committed. `build_sitemap.py` (run by `build.py` and by the deploy workflow before every upload) lists every `.html` page and `.pdf` in `site/`, skipping pages with a robots `noindex` meta tag. `lastmod` is each post's `dateModified` for Insights and the file's last commit date for everything else. New pages appear in the sitemap automatically, so it never needs to be resubmitted.
