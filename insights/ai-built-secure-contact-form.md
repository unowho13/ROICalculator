---
title: Adding a secure contact form with AI: the services, the $0 monthly bill and the 4 hours of my time it took
slug: ai-built-secure-contact-form
topic: Building with AI
order: 2
tldr: Claude built a production contact form for this site on Azure, with a CAPTCHA, rate limiting, a passwordless insert-only database login, a queue so no message is lost while the free database sleeps, dev and prod environments, a deploy approval gate and email alerts. It should cost $0 a month. It took about 4 hours 12 minutes of my time, and most of that was not coding: it was decisions, cloud setup, reviews and testing. About 90% of that time was one-time setup that a second form would not repeat.
description: How an AI-built contact form on Azure Static Web Apps, Azure Functions and the Azure SQL free offer was planned, secured, tested and shipped for about $0 a month, with every service and its pricing, a time log, a reusable prompt and what changes at app scale.
dateModified: 2026-12-21
timeSpent: About 4 h 12 min of hands-on time over 3 days, about 90% of it one-time setup a second form would not repeat
timeBasis: logged
techStack: Claude Code, Azure Static Web Apps, Azure Functions (Flex Consumption), Azure SQL Database free offer, Azure Storage queues, Azure Key Vault, Application Insights, Azure Communication Services Email, Cloudflare Turnstile, GitHub Actions
runningCost: About $0 a month at contact-form volume, with a $5 budget alert. Building it used about $2 of a $20 Claude Pro month (3 days, prorated)
skillLevel: Intermediate: comfortable clicking through the Azure portal from a checklist
takeawayPrompt: Add a secure contact form with name, email and message to my static site on Azure Static Web Apps, backed by an Azure Functions app on Flex Consumption and the Azure SQL Database free offer. Use managed identity for every connection with an insert-only database role, server-side validation, Cloudflare Turnstile checked by the server, rate limiting, logs with no personal data, and a storage queue so a sleeping database never loses a message. Set up separate dev and prod environments, passwordless GitHub deploys with an approval before prod, a $5 budget alert, and an email to me for each new message that contains no visitor data. Ask me your questions first, compare options with verified pricing, and give me a threat model, test plan and build plan before writing code. Build in small pull requests I approve, give me checklists for every portal step instead of asking for secrets, and finish with a runbook.
---

## What did it take to add a contact form with AI?

The [Contact](/contact.html) page on this site, which [Claude built](/insights/building-a-website-with-claude/) on free tiers, looks like three boxes and a button. Behind it is a small production system that Claude designed, wrote and tested while I made the decisions and did every step that needed my own Azure, GitHub and Cloudflare accounts. My rule for the project was "as cheap as possible for as long as possible", with nothing in the design that would have to be thrown away if the site ever grows.

Here is what a visitor's message goes through: the page asks [Cloudflare Turnstile](https://www.cloudflare.com/application-services/products/turnstile/) to confirm a person is sending it; an Azure Functions API checks the origin, the Turnstile token, the field rules and a rate limit; the API puts the message on a storage queue and answers "received"; a second function writes it to an Azure SQL database through a login that can only insert; and I get an email saying a new message is waiting. The email carries no visitor data, only the steps to read it in the database.

![Secure contact form architecture in four stages: the visitor on the static Contact page with a Cloudflare Turnstile check; an Azure Functions API that checks the origin, verifies the Turnstile token with a secret from Key Vault, validates the fields and rate limit, then queues the message and answers; a storage queue and save function that writes to the Azure SQL free offer through an insert-only passwordless login and retries for up to 35 days while the database sleeps; and an email with no visitor data, Application Insights logging and cost guardrails. Bottom bars show the dev to prod path and the about $0 a month cost](/insights/ai-built-secure-contact-form/architecture.png "How the contact form handles a message, from the page to a saved row and an email. [Full-size version on GitHub](https://github.com/unowho13/ROICalculator/blob/main/docs/architecture/contact-form-architecture.png).")

## How much of the work was actually coding?

Very little of my time, and less of the total effort than you would think. I logged my active time in every session: about 4 hours 12 minutes across three days. Claude wrote the code in the gaps. On a $20-a-month Claude Pro plan, three days is about a tenth of the month, so the build used about $2 of the subscription; nearly all of my Claude usage in those days went to this form. What filled my time was everything around the code:

- **Requirements and options.** Claude asked its questions first, then compared two hosting designs with verified prices before writing anything (below).
- **A threat model, a test plan and an 11-step build plan,** each reviewed and approved by me before work started.
- **GitHub hardening:** dependency alerts and updates, secret scanning, code scanning and two-factor sign-in.
- **Database design:** one table, one insert procedure, an insert-only role, and numbered scripts so every change is repeatable.
- **Design for a sleeping free database:** the queue and retry logic that keeps a message for up to 35 days.
- **62 automated tests,** including integration tests against a real SQL Server and a storage emulator on every pull request.
- **Azure setup, twice:** a dev copy and a prod copy, every permission given to an app identity instead of a password.
- **A passwordless deploy pipeline** with a health check and a human approval before prod.
- **Cost guardrails:** a budget alert, a cost anomaly alert and a daily cap on logging.
- **Fixes found along the way** in the rest of the repository, a weekly security scan of the live site, and a runbook.

| Session | My time | What I did |
|---|---|---|
| Prompt | ~5 min | Wrote the original request |
| Planning | ~47 min | Answered questions, picked the design, approved the plans, hardened GitHub, reviewed the first pull requests |
| Dev setup, part 1 | ~31 min | Created the dev resource group, storage and Functions app in the Azure portal |
| Dev setup, part 2 | ~71 min | Key Vault, free SQL database, Turnstile, permissions, database scripts, deploy pipeline, first message saved |
| Prod and go-live | ~60 min | The prod copy, cost alerts, merged and approved the release, first live message |
| Email alerts and runbook | ~38 min | Reviewed the runbook, set up email notifications, shipped them |
| **Total** | **~4 h 12 min** | |

## Which design was cheapest without cutting security?

The site already runs on the free plan of [Azure Static Web Apps](https://azure.microsoft.com/en-us/pricing/details/app-service/static/). The free plan's built-in API functions cannot use a managed identity, which rules out a passwordless database login, so the choice came down to two designs.

| | Static Web Apps Standard with a linked Functions app | Static Web Apps Free with a separate Functions app |
|---|---|---|
| Monthly cost | About $9 for the Standard plan | About $0 |
| How the form reaches the API | Same site address; the API only answers the site | Separate address; CORS and the content security policy allow only the site |
| Security | Slightly smaller attack surface | Same protections: CAPTCHA checked by the server, rate limit, validation, insert-only login |
| Testing on preview sites | Linked APIs do not work on preview environments | Works: previews call a separate dev API |
| Passwordless database login | Yes | Yes |

I chose the free one. The extra work is CORS and one more allowed address in the security headers, and it made testing easier, not harder.

## What does it cost to run?

$0 a month at contact-form volume, plus a few cents if anything at all. Every piece sits inside a free allowance or costs fractions of a cent per use. Prices are US list prices as checked for this post; follow each link for the current figure.

| Service | What it does here | Cost |
|---|---|---|
| [Azure Functions, Flex Consumption](https://azure.microsoft.com/en-us/pricing/details/functions/) | The API and the save step; capped at 2 instances | Free grant of 100,000 GB-seconds and 250,000 executions a month per subscription |
| [Azure SQL Database free offer](https://learn.microsoft.com/en-us/azure/azure-sql/database/free-offer) | Stores the messages | Free: 100,000 vCore-seconds and 32 GB a month per database, up to 10 databases; set to pause instead of billing at the limit |
| [Azure Storage queues and tables](https://azure.microsoft.com/en-us/pricing/details/storage/queues/) | Holds messages until saved; rate-limit counts | Cents a month |
| [Azure Key Vault](https://azure.microsoft.com/en-us/pricing/details/key-vault/) | Keeps the one secret, the Turnstile key | Cents per 10,000 reads |
| [Azure Monitor and Application Insights](https://azure.microsoft.com/en-us/pricing/details/monitor/) | Logs with no personal data | First 5 GB a month free; capped at 0.1 GB a day |
| [Azure Communication Services Email](https://azure.microsoft.com/en-us/pricing/details/communication-services/) | The "new message" email to me | About $0.00025 an email, free sending subdomain |
| [Cloudflare Turnstile](https://www.cloudflare.com/application-services/products/turnstile/) | Bot check | Free |
| [GitHub](https://github.com/pricing) | Code, tests, deploys, security scans | Free |

The guardrails matter more than the prices. A $5 budget emails me at 50%, 100% and a forecast 100%, and a cost anomaly alert flags any unusual day. Neither stops spending, and a pay-as-you-go subscription has no built-in spending stop. Their job is to make sure a surprise shows up within a day, not on the monthly bill. Hard limits have to come from caps you set yourself, such as the 2-instance cap on the Functions app and the daily logging cap; for anything that calls a paid AI model, a spending cap in code, as covered in [What to consider before building any AI agent](/insights/what-to-consider-before-building-an-ai-agent/#how-do-you-keep-the-agent-s-cost-under-control). I also left the paid Microsoft Defender plans off; the SQL one alone is about $15 a month.

For the email I skipped [Power Automate](https://www.microsoft.com/en-us/power-platform/products/power-automate/pricing), which I already know how to use. Its SQL trigger needs a Premium license, and like any "watch the table" approach it polls the database on a timer, which would keep waking the free database and burn its allowance. Sending the email from the code that saves the row costs nothing extra and wakes nothing. Microsoft has [announced the retirement of Azure Communication Services](https://office365itpros.com/2026/09/29/acs-retirement-sept-2028/), email included, for September 2028, so the plan is to switch the sender to my Microsoft 365 mailbox before then. It is one small file.

## How does a free database that sleeps never lose a message?

The free database pauses in two ways: after 15 idle minutes, waking in about a minute on the next connection, and for the rest of the month if the free allowance runs out. So the form never writes to the database directly. The API puts each message on a queue and tells the visitor it was received. A separate function saves it, and if the database is asleep or paused it puts the message back with a growing wait, from 1 minute up to 6 hours, for up to 35 days. A message that can never be saved goes to a separate queue and raises an alert. The first live test took about 70 seconds from send to saved row, most of it the database waking up.

## How do changes get from dev to prod safely?

Every change follows the same path, and nothing reaches the live form without my approval.

1. Claude opens a pull request. Unit tests and integration tests run against a throwaway SQL Server and storage emulator.
2. The pull request gets its own preview copy of the site, which talks to a separate dev stack: its own Functions app, queue, Key Vault and free database.
3. I test the change on the preview and check the row in the dev database.
4. I merge. The pipeline deploys to dev, runs a health check, then waits for my approval before deploying to prod.
5. A real message on the live site confirms it end to end.

Database changes are numbered scripts that are safe to run twice, applied to dev first and prod second. A new field would start as an optional column, so the old page keeps working while the new one rolls out. GitHub signs in to Azure with short-lived OpenID Connect tokens tied to the repository and the environment, so no deployment password exists anywhere.

## What Azure behavior was different than expected?

A few things worked differently from what the documentation or the portal suggested, and each is worth knowing before you start:

- **CORS on Flex Consumption.** The Functions host answers the browser's preflight check itself, from the CORS list in the portal. With the list empty, the request is blocked before the code, which also checks origins, ever sees it. The site's address has to be listed in both places.
- **Region limits.** New SQL servers were blocked in two US East regions on this subscription; Central US worked.
- **Portal defaults.** The Function App wizard offered a new user-assigned identity instead of the app's own, and going back to edit the app name silently reset the Application Insights name. Most Azure resources cannot be renamed, which is why [Organizing Azure resources at scale](/insights/organizing-azure-resources-at-scale/) recommends fixing the naming pattern before the first resource exists.
- **Free-plan limits.** Static Web Apps Free allows three preview environments, and turning on dependency updates opened five pull requests at once and filled them.

## What prompt can I reuse to build one?

This is my original request, tightened with what it took to get to production. Paste it into Claude Code in a repository for a static site and adjust the names:

> Add a secure contact form to my static site on Azure Static Web Apps. Fields: name, email, message only. Backend: an Azure Functions app on Flex Consumption and the Azure SQL Database free offer, set to auto-pause at the free limit. Requirements: managed identity for every connection, with an insert-only database role; no secrets in the repository; server-side validation and parameterized queries; Cloudflare Turnstile checked by the server; rate limiting; safe error messages; security headers; logs with no personal data; a queue so a sleeping or paused database never loses a submission; an email to me for each new message with no visitor data in it; a $5 budget alert plus a cost anomaly alert. Separate dev and prod environments, PR previews calling dev, and a GitHub environment approval before prod. Process: ask me your questions first, compare options with verified pricing, give me a threat model, test plan and build plan, then build in small steps I approve. I do every Azure, GitHub and Cloudflare step myself from your checklists. Never create paid resources, change permissions, merge or deploy without my explicit yes, and never ask me to paste a secret. Finish with a runbook covering architecture, access, costs, rollback and how to delete everything.

## What changes when this is part of a real app or a CRM?

Most of what I built is platform, not form. The Functions app, the queue pattern, the database, the identities, the pipeline and the alerts are set up once per app, not per form. A second form needs one database script, one endpoint with its rules and tests, one page and one permission grant: a couple of pull requests and about 25 to 35 minutes of my time.

A full application adds work this form never needed:

- **Sign-in and row-level permissions.** This form only writes; an app's users read their own data and must never see anyone else's.
- **A different database tier.** A free database that sleeps behind a queue suits fire-and-forget messages. People waiting on a screen need a small always-on tier and direct reads.
- **Migration discipline on live data,** with rollbacks planned before each change.
- **Operations:** backup and restore drills, monitoring and alert routing, dependency updates and privacy deletion requests.
- **A CRM connection.** Point the save step at the CRM's API instead of, or as well as, SQL. The website side does not change.

## Where does testing fit when AI writes the code?

AI compresses the coding, not the testing. This form has 62 automated tests and a weekly security scan, and an app needs far more. What I would add for a real app:

- Permission tests for every endpoint, such as "user A cannot read user B's rows".
- End-to-end browser tests across screens with [Playwright](https://playwright.dev/).
- Dependency and code scanning on every pull request, which GitHub provides free for public repositories.
- An [OWASP ZAP](https://www.zaproxy.org/) scan against each preview, not only the live site.
- A restore test of the database backups, on a schedule.

Even with all of that automated, I still test by hand every so often to re-baseline. Automated tests check what the AI understood I wanted. Using the thing myself checks what I actually meant, and those two can drift apart without any test failing.

## Frequently asked questions

### How much of the time was one-time setup?

About 90%. Of my roughly 4 hours 12 minutes, only about 23 minutes would repeat for a second form: reviewing a smaller pull request, running a database script on dev and prod, testing on a preview site and approving the release. Everything else, from the Azure resources and permissions to the deploy pipeline and cost alerts, is done once per app.

### Can an AI build a production-ready contact form?

Yes, with a person making the decisions and doing the account-level steps. Claude wrote the API, database scripts, tests, pipeline and page, and produced the plans and runbook. I chose between options, approved each step, created the cloud resources from its checklists and tested the result.

### Is the Azure SQL Database free offer enough for a contact form?

Yes. It gives each database 100,000 vCore-seconds and 32 GB a month, up to 10 databases per subscription. Set it to pause when the allowance runs out instead of billing for overage, and put a queue in front so messages wait while it is paused.

### Why use a queue instead of writing straight to the database?

Because the free database sleeps. Writing directly would make visitors wait about a minute while it wakes, or fail outright if it is paused for the month. With a queue, the visitor gets an instant answer and the message is saved as soon as the database is available, kept for up to 35 days.

### How do you get an email when someone submits the form without Power Automate Premium?

Send it from the code that saves the submission. This site uses Azure Communication Services Email at about $0.00025 a message, through the app's managed identity. Tools that watch the database table poll it on a timer, which costs more and keeps a free sleeping database awake.

### Does a budget alert stop Azure spending?

No. Azure budgets and cost anomaly alerts only send email; a pay-as-you-go subscription has no built-in spending stop. Hard limits come from instance caps, logging caps and spending caps in your own code. They make sure an unexpected charge is noticed within about a day, so it can be stopped and disputed early.

### Do you need dev and prod environments for something this small?

It is what made it safe to change. The dev copy costs nothing extra on the free tiers, every preview site tests against it, and prod only changes after a merge and an approval. The same path will carry every future change, such as adding a field.

### What would a second form cost?

Nothing extra in Azure, and about 25 to 35 minutes of my time. It reuses the same Functions app, queue pattern, database, identity, pipeline and alerts; the new work is one page, one endpoint, one table and procedure, and one permission grant.
