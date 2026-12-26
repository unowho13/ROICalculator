---
title: Building a permission-aware internal AI agent in Microsoft Teams over SQL and SharePoint
slug: permission-aware-internal-ai-agent-teams
topic: Building with AI
order: 7
tldr: Claude and I built an internal procurement assistant that runs in Microsoft Teams and answers from Azure SQL and SharePoint as the signed-in person. A manager sees only her own cost center, an employee sees only policies, and none of that relies on the AI behaving: the database and SharePoint enforce it. Tested as two real test users, both passed 8 of 8 permission checks with spend matching the answer key to the cent. It took about 6 hours of my time, and most of it went to identity and sign-in setup, not code.
description: How an internal, permission-aware AI agent was built on Microsoft Teams, the Microsoft 365 Agents SDK, Azure SQL row-level security and SharePoint: why the data layer enforces permissions, how the agent signs in as each user, fixed tools instead of AI-written SQL, how permissions were tested per persona, cost caps, Azure SQL network access, platform surprises and a reusable prompt.
dateModified: 2026-12-24
timeSpent: About 6 hours of hands-on time over 4 days, mostly identity and sign-in setup
timeBasis: estimate
platforms: Azure, Claude Code
featured: 1
cardTitle: How an AI agent can respect who sees what
cardText: Permissions live in the database and SharePoint, so a clever question can’t talk the agent past them.
techStack: Claude Code, Microsoft 365 Agents SDK (Python), Microsoft Teams, Azure Bot Service, Microsoft Entra ID (single sign-on and on-behalf-of tokens, federated credentials), Azure Functions (Flex Consumption), Azure SQL Database (serverless, row-level security), SharePoint Online through Microsoft Graph (Sites.Selected), Azure OpenAI gpt-4.1-mini through Microsoft Foundry, Bicep, GitHub Actions with OIDC
runningCost: A fraction of a cent per answer; hard caps of $0.50 a day and 40 questions per person per day in code, plus a $5 monthly budget alert. Building it used about $3 of a $20 Claude Pro month (4 days, prorated)
skillLevel: Intermediate to advanced: comfortable with the Azure portal, Cloud Shell commands and reading sign-in error codes
takeawayPrompt: Build an internal AI assistant in Microsoft Teams that answers questions from my Azure SQL database and SharePoint site as the signed-in user, never as a service account. Enforce every permission in the data layer: SQL row-level security keyed to the user's identity and SharePoint permissions read through Microsoft Graph with the user's own token, never rules in the prompt. Give the model fixed, parameterized, read-only tools instead of letting it write SQL, answer "no records you have access to" without hinting that more exists, and cite a link to any SharePoint document it used. Add hard caps in code for cost per day and questions per person, a kill switch and an automatic shutoff if nobody checks in for 90 days. Build it with Bicep, keyless GitHub deploys and federated credentials instead of secrets, give me a script that proves what each test user can and cannot see, and ask me your questions first.
---

## What did we build?

An internal assistant in Microsoft Teams that answers procurement questions for a fictional multinational, Corvane Industries. Purchase orders, invoices, payments, budgets and vendors live in Azure SQL. Policies, contracts and invoice PDFs live in SharePoint. Ask "Which invoices are on hold?" or "What is a manager's approval limit?" and it answers from that data, with a link to the source document.

The point of the build is permissions. Five test users play real roles: a finance lead who sees everything, two directors who see their departments, a manager in Germany who sees one cost center, and an employee who sees only policies. The same question gets a different, correct answer for each of them, and nobody can talk the agent into showing more.

A question goes through four stages: the person signs in through Teams, the agent picks one of 14 read-only tools, the tool reads SQL or SharePoint **as that person**, and the answer is checked and capped for cost before it is sent. The data could reach SQL and SharePoint through any business process; this is one common procure-to-pay pattern.

![Procurement Q&A (Azure) architecture in four stages: sign-in with Microsoft Teams and Microsoft Entra ID; the AI agent on Azure Bot Service and Azure Functions, which reads the question, picks one of 14 read-only tools, runs it as the person and writes the answer with gpt-4.1-mini in Microsoft Foundry; secured data read as the person from Azure SQL with row-level security and SharePoint through Microsoft Graph with Sites.Selected; and an output check, logging and cost guardrails before the answer appears in Teams](/insights/permission-aware-internal-ai-agent-teams/architecture.png "How Procurement Q&A (Azure) works, from sign-in to a checked answer. [Full-size version on GitHub](https://github.com/unowho13/applied-ai-agents/blob/main/docs/procurement-qa-azure/architecture.png).")

This website's public agent, the [site assistant](/insights/ai-built-public-site-assistant-agent/), answers from public content, so it has no users to tell apart. This one is the internal, harder case, and I planned it with the checklist in [What to consider before building any AI agent](/insights/what-to-consider-before-building-an-ai-agent/).

The code is public on GitHub in [applied-ai-agents](https://github.com/unowho13/applied-ai-agents): the [agent itself](https://github.com/unowho13/applied-ai-agents/tree/main/endpoints/p2p-bot), its [Bicep infrastructure](https://github.com/unowho13/applied-ai-agents/tree/main/infra/p2p) and the [demo data generator](https://github.com/unowho13/applied-ai-agents/tree/main/demo-data/procure-to-pay). The demo tenant and data are fictional, and nothing in the repo is a secret.

## Why not just tell the AI what each person may see?

Because a prompt is a request, not a control. Anything the model can read, a clever question can sometimes pull out of it. So the model never receives data a person isn't allowed to see in the first place:

- **SQL:** the agent connects to the database **as the signed-in person**, and [row-level security](https://learn.microsoft.com/sql/relational-databases/security/row-level-security) filters every query by that person's identity. A manager's query physically returns only her rows.
- **SharePoint:** the agent reads documents through Microsoft Graph with **the person's own token**, so SharePoint's normal permissions apply. A contract she can't open in SharePoint, the agent can't open either.
- **The agent's own identity** has no standing access to the data at all. It can only act on behalf of whoever is asking.

The model sees results that were already filtered, and its instructions only shape the wording. If someone found a way to make it ignore its instructions, it still couldn't reveal rows the database never returned.

## How does the agent act as the signed-in person?

Teams single sign-on gives the agent a token for the user, and the agent exchanges it for database and Graph tokens with the [on-behalf-of flow](https://learn.microsoft.com/entra/identity-platform/v2-oauth2-on-behalf-of-flow). Nothing stores a password or client secret: the bot's identity is a managed identity, and the sign-in app trusts it through a federated credential.

{.grid}
| Step | What happens |
|---|---|
| 1. User asks in Teams | Teams signs the user in silently, with no extra prompt |
| 2. Token exchange | Azure Bot Service swaps the Teams token for one the agent can use |
| 3. On-behalf-of | The agent gets a SQL token and a SharePoint (Graph) token for that user |
| 4. Tools run as the user | Row-level security and SharePoint permissions filter the results |
| 5. Model writes the answer | From filtered results only, with a source link and a money check |

I chose a custom engine agent built with the Microsoft 365 Agents SDK over a Copilot Studio or hosted Foundry agent, because at the time it was the only option where passing the user's identity all the way to SQL was proven and documented. I have since [done the same in Copilot Studio](/insights/permission-aware-ai-agent-copilot-studio-mcp/) through a custom connector and a shared tools server. The Azure version also needs no per-user Copilot license.

## Why fixed tools instead of letting the AI write SQL?

Letting a model write its own SQL is the riskiest part of most "chat with your data" demos. This agent gets 14 fixed, read-only tools instead: two that read SharePoint documents and [12 that query SQL](https://github.com/unowho13/applied-ai-agents/blob/main/endpoints/p2p-bot/tools.py), such as find invoices, spend summary, budget status and possible duplicate invoices. Each takes validated parameters, and the SQL behind it is written and tested in advance.

That design closes several gaps at once:

- **No injected SQL:** user text only ever arrives as a parameter value, never as code.
- **Exact money:** totals come from the database, not from the model's arithmetic, and an output check flags any amount in the answer that no tool returned.
- **Indirect leaks:** a vendor lookup only returns vendors the person already has records with, so "does vendor X exist?" can't confirm a vendor that belongs to someone else's department.
- **Same answer for missing and forbidden:** "no records you have access to" sounds the same whether nothing exists or it's hidden, so the answer itself leaks nothing.

## How were the permissions tested?

In three layers, from cheapest to most realistic:

1. **Automated tests on every change:** 36 tests run each tool against the demo data for all five roles, using a local copy of the database that copies the row-level security rules. Spend totals and every planted exception match an independent answer key exactly, and no role's hidden facts appear for another role.
2. **A persona check against the real cloud resources:** a [small script](https://github.com/unowho13/applied-ai-agents/blob/main/infra/p2p/persona-check.py) signs in as a test user and runs the agent's own tools with that person's real tokens. It calls no model, so it costs nothing. Both test users passed all 8 checks:

{.grid}
| Check | Manager (one cost center) | Employee (policies only) |
|---|---|---|
| Spend 2025 and 2026 | Matches the answer key to the cent | 0 |
| Budgets visible | Her cost center only | None |
| Other departments' over-limit orders | None returned | None returned |
| Policies listed | All 6 | All 6 |
| Contract in her own folder | Readable | Not readable |
| Contracts in other folders | Not readable | Not readable |

3. **By hand in Teams,** asking the questions a real user would ask.

These checks have since grown into a platform-neutral eval harness of 20 questions asked as two test users, covering accuracy, indirect leaks and prompt injection. It scores this agent and its [Copilot Studio rebuild](/insights/permission-aware-ai-agent-copilot-studio-mcp/) side by side, and will score later agents on other clouds. No hidden data has leaked, but the small model sometimes described a correctly limited total as if it covered the whole company; that finding and its fixes are in the rebuild post.

## What stops it from running up a bill?

The same idea as this website's public agent: Azure budgets only send email, so the hard limits live in code. Each answer costs a fraction of a cent with gpt-4.1-mini.

- A **$0.50 daily cap** that checks the real cost of each answer
- **40 questions per person per day**
- A **kill switch** setting
- An **automatic shutoff after 90 days** without a deploy or check-in, so a forgotten demo can't run for years
- A **$5 monthly budget alert** as a late backstop
- **No files in or out:** it ignores attachments and never creates files

The logs record tokens, cost and topic for each question, never the question text.

## Why did I have to add my IP address to the database?

Because Azure SQL has a public endpoint that refuses every connection by default. To load the data and check it from my own PC, I had to add my IP address to the server's firewall, then remove it when I was done. The same thing happened again when the persona check ran from my PC: the database refused it until I added a temporary rule.

End users never need this. They talk to the agent in Teams, and only the agent's hosting service connects to the database. For this demo the database allows Azure services, accepts only Microsoft Entra sign-ins (no SQL passwords) and filters every row by user, which fits fictional data and a small budget.

A real company would go further:

- **Private endpoint:** the database gets a private address inside a virtual network, and public access is switched off entirely.
- **VNet integration:** the agent's hosting service joins that network to reach the database.
- **Admin access through the network:** a VPN, ExpressRoute or a jump host, instead of personal IP rules.
- **Logging and alerts:** auditing on the database and alerts on unusual queries.

The [Azure SQL firewall](https://learn.microsoft.com/azure/azure-sql/database/firewall-configure) and [private endpoint](https://learn.microsoft.com/azure/azure-sql/database/private-endpoint-overview) docs cover both models. My [cloud hardening Insight](/insights/hardening-cloud-environment-for-ai/) covers the account-level guardrails around them.

## Where did the time go?

Very little of my time went into the agent's code. Claude wrote and tested it between my sessions. Most of my roughly 6 hours went into identity: app registrations, consent, token exchange and sign-in errors, done through the Azure portal and Cloud Shell from Claude's step-by-step instructions. Everything still went through pull requests, automated checks and my explicit approval before each merge and deploy. The build ran over four days, under a seventh of a $20-a-month Claude Pro plan, so it used about $3 of the subscription; nearly all of my Claude usage in those days went to this agent.

{.grid}
| Work | My time (estimate) |
|---|---|
| Requirements, test bars and design decisions | ~45 min |
| Test users, SharePoint site, demo data load | ~1 h 15 min |
| Infrastructure approvals and portal setup | ~1 h |
| Teams sign-in and token exchange debugging | ~2 h |
| Testing in Teams and the persona checks | ~1 h |

Most of it is one-time setup. The Copilot Studio rebuild reused the test users, data, SharePoint site and sign-in pattern, and took about half the time.

## What Microsoft 365 and Azure behavior was different than expected?

I could fix each of these in minutes because I'm the admin of my own demo tenant. Inside a company, most would be tickets to different teams: see [what a person needs to build AI agents at work](/insights/what-you-need-to-build-ai-agents-at-work/) for the installs, roles and licenses to ask for first.

- **"Test connection" passing doesn't prove Teams sign-in works.** The bot's sign-in connection tested fine, but Teams' silent token exchange failed with a generic "unexpected error" until the Teams clients were pre-authorized for the right scope and the app had admin consent for its own scope.
- **The Bot Framework Web Chat test page couldn't complete sign-in** for this setup. Testing in Teams itself worked.
- **Security defaults block device-code sign-in.** The persona check had to use a normal browser sign-in instead.
- **A new test user's temporary password can break script sign-ins.** Signing in once in a browser first to set the real password avoided it.
- **Serverless SQL pauses when idle,** and the first connection after a pause can fail while it wakes up. The agent now retries for up to 30 seconds.
- **The Function app's name isn't its web address** on Flex Consumption: the address has an extra suffix.
- **Some Azure regions refuse new SQL servers** when capacity is tight. The database moved to another US region.
- **The Bot Service resource provider has to be registered** on the subscription before the first deployment.
- **Teams caches app names and icons,** so an updated app package can take a while to show.

## Why stay in dev instead of going to production?

Because the lesson is in the permissions, and dev proves them. Production would repeat the same Bicep with a second sign-in app, SharePoint site and data load, for a few more hours and little new learning. The prod parameter file exists, so production is one approved deployment away. My site assistant already shows the dev-to-prod promotion with approval gates.

## What prompt can I reuse to build one?

The starter prompt is in the Applied AI Highlights box at the top of this page. Swap in your own data sources and roles. The two parts that matter most: insist that permissions are enforced by the database and SharePoint, never the prompt, and ask for a script that proves what each test user can and can't see before you trust any answer.

## Frequently asked questions

### Can an AI agent respect SharePoint and SQL permissions?

Yes, if it reads the data as the signed-in user instead of a service account. Use Teams single sign-on and the on-behalf-of flow to get the user's own tokens, then let SQL row-level security and SharePoint permissions filter the results before the model sees anything.

### Should permissions for an AI agent be in the prompt?

No. Prompt rules shape wording but can be talked around. Enforce access in the data layer, so data a person may not see never reaches the model.

### Should an AI agent write its own SQL?

For anything with permissions or money, fixed and parameterized read-only tools are safer. They rule out injected SQL, keep totals exact and make it possible to test every query in advance.

### Do test users need Microsoft 365 licenses to test an AI agent?

Not to test permissions. A script can sign in as an unlicensed test user and run the agent's own data tools with that person's token. Showing them chat with the agent in Teams does need a license that includes Teams.

### How do you test an AI agent for permission leaks?

Build an answer key of what each role should see, then check both direct questions and indirect ones, such as totals, counts and "does this vendor exist?". The bar for leaks is zero, not a percentage.
