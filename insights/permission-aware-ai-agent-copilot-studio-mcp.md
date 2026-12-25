---
title: Rebuilding a permission-aware AI agent in Copilot Studio on a portable MCP tools server
slug: permission-aware-ai-agent-copilot-studio-mcp
topic: Building with AI
order: 8
tldr: I rebuilt the internal procurement agent in Microsoft Copilot Studio, on the same SQL and SharePoint data, the same permissions and the same tools, served to Copilot Studio through an MCP server. Both test users passed every permission check and nothing hidden leaked. It took about 3 hours of my time instead of 6, because the hard parts were already reusable. The surprises were platform setup, one model behavior (the stronger model speculated about records it couldn't see until it was given an exact sentence to use) and speed: in automated runs, Copilot Studio answers took about a minute, against 3 to 4 seconds on Azure.
description: How a permission-aware internal AI agent was rebuilt in Microsoft Copilot Studio on a portable MCP tools server: why the tools moved to MCP, how the custom connector passes the user's identity, how it compares with the pro-code Azure version on time, sign-in, secrets and cost, what a stronger model did differently in permission tests, Copilot Studio setup surprises, what an enterprise would add, and a reusable prompt.
dateModified: 2026-12-24
timeSpent: About 3 hours of hands-on build time over 3 days, mostly Copilot Studio and connector setup, plus about 3 hours of automated test runs and speed troubleshooting
timeBasis: estimate
platforms: Azure, Copilot Studio, Claude Code
techStack: Claude Code, Microsoft Copilot Studio (standard harness), Claude Opus 4.8 in Copilot Studio, Model Context Protocol (MCP), Power Platform custom connector with Microsoft Entra ID on-behalf-of sign-in, Azure Functions (Flex Consumption), Azure SQL Database (row-level security), SharePoint Online through Microsoft Graph (Sites.Selected), Copilot Studio SharePoint knowledge, Microsoft Teams, Bicep, GitHub Actions with OIDC, a platform-neutral Python eval harness
runningCost: $0 per answer for people with a Microsoft 365 Copilot license using it as themselves; an unlicensed user would use Copilot Credits per answer and per tool call, and pay-as-you-go billing is switched off. The tools server costs pennies a month with a $5 budget alert. Building it used about $2 of a $20 Claude Pro month (3 days, prorated)
skillLevel: Intermediate: comfortable in Copilot Studio and the Power Platform admin center, and able to follow Cloud Shell commands
takeawayPrompt: Rebuild my existing internal AI agent in Copilot Studio without copying its logic. Move its read-only data tools into one MCP server that checks the caller's Microsoft Entra token and reads SQL and SharePoint as that person, so Copilot Studio, my pro-code agent and any future platform share the same tools, permissions and instructions. Connect Copilot Studio through a custom connector with on-behalf-of sign-in and end-user credentials, never a maker's account, and share the connector and agent with one security group. Give the model an exact sentence to use when nothing is found, so it never guesses whether a hidden record exists. Then run the same eval questions against both agents as each test user and show me a side-by-side scorecard with pass rate, leaks, answer time and cost per answer, and ask me your questions first.
---

## What did we build?

The same internal procurement assistant as my [pro-code Azure version](/insights/permission-aware-internal-ai-agent-teams/), rebuilt in Microsoft Copilot Studio. It runs in Microsoft Teams, answers questions about purchase orders, invoices, budgets, contracts and policies for the fictional company Corvane Industries, and shows each person only what they're allowed to see.

Nothing about the data changed: the same Azure SQL database with row-level security, the same SharePoint site, the same five test users. What changed is the shell around it. Copilot Studio hosts the conversation and picks the tools, and a low-code maker can open it, read its instructions and change them in a browser.

A question goes through four stages: the person signs in through Teams, the Copilot Studio agent picks a tool or searches SharePoint, the tool reads SQL or SharePoint **as that person**, and the answer follows an exact rule when nothing is found.

![Procurement Q&A (Copilot Studio) architecture in four stages: sign-in with Microsoft Teams and Microsoft Entra ID with a one-time Allow card; the Copilot Studio agent on the standard harness with Claude Opus 4.8, which reads the question, picks a tool or a search, calls it as the person through a custom connector with on-behalf-of sign-in, and writes the answer; secured data read as the person through a portable MCP tools server on Azure Functions over Azure SQL with row-level security and SharePoint through Microsoft Graph, plus Copilot Studio's built-in SharePoint search limited to files the person can open; and instruction rules, an exact nothing-found reply and cost notes before the answer appears in Teams](/insights/permission-aware-ai-agent-copilot-studio-mcp/architecture.png "How Procurement Q&A (Copilot Studio) works, from sign-in to the answer. [Full-size version on GitHub](https://github.com/unowho13/applied-ai-agents/blob/main/docs/procurement-qa-copilot-studio/architecture.png).")

I chose a custom Azure orchestrator over Copilot Studio for routing between agents, and explained why in [Copilot Studio vs a custom Azure orchestrator](/insights/microsoft-agent-orchestration-copilot-studio-vs-azure/). This build answers a different question: can a low-code agent give the same permission-safe answers as a pro-code one, and what does it cost to get there?

The code is public on GitHub in [applied-ai-agents](https://github.com/unowho13/applied-ai-agents): the [MCP tools server](https://github.com/unowho13/applied-ai-agents/tree/main/endpoints/p2p-mcp), the [Copilot Studio setup guide, instructions and connector definition](https://github.com/unowho13/applied-ai-agents/tree/main/copilot-studio/procurement-qa) and the [eval harness](https://github.com/unowho13/applied-ai-agents/tree/main/evals). The demo tenant and data are fictional.

## Why move the tools into an MCP server?

So the agent's core stops belonging to one platform. The Azure version had 14 read-only tools inside its own code. Rebuilding them as Copilot Studio actions would have meant two copies of every query to keep in sync, and a third copy for the next cloud.

Instead, the tools moved into one small server that speaks the [Model Context Protocol](https://modelcontextprotocol.io/), the open standard that Copilot Studio, Microsoft Foundry, Amazon Bedrock AgentCore and others can call. The server:

- **Checks the caller's token** and refuses anything not issued for it.
- **Signs in to SQL and SharePoint as that person** with the [on-behalf-of flow](https://learn.microsoft.com/entra/identity-platform/v2-oauth2-on-behalf-of-flow), so row-level security and SharePoint permissions filter every result.
- **Has no standing access of its own** to the data, the same rule as before.

Copilot Studio connects to it through a [custom connector with MCP support](https://learn.microsoft.com/microsoft-copilot-studio/mcp-add-existing-server-to-agent), set to end-user credentials so each person's own identity flows through. The agent's instructions are the same file the Azure agent uses, plus one Copilot Studio section.

The result is a portable core: data permissions, tools, instructions and tests live in one place, and the platform is a thin shell around them.

## How does it compare with the pro-code Azure version?

{.grid}
| | Pro-code agent on Azure | Copilot Studio agent |
|---|---|---|
| My hands-on time | About 6 hours | About 3 hours (data, users and tools reused) |
| Who can change it | A developer, through pull requests | A maker, in the browser |
| Sign-in in Teams | Silent single sign-on | A one-time "Allow" card per person, then silent |
| Secrets | None (federated credentials) | One client secret on the connector, renewed every 90 days |
| Model | gpt-4.1-mini, deployed in Foundry | Claude Opus 4.8, picked from Copilot Studio's list |
| Permission checks | Passed | Passed, after one instruction change |
| Automated test score (manager, employee) | 19/20, 20/20 | 20/20, 19/20 |
| Typical answer time | 3 to 4 seconds | About 70 seconds (8 to 135) |
| Cost per answer | A fraction of a cent, with hard caps in code | $0 for Copilot-licensed users; Copilot Credits otherwise |
| Searching across documents | Reads named documents through tools | Also has Copilot Studio's built-in SharePoint search |

Copilot Studio was faster to stand up once the core existed, easier for a non-developer to read and change, and its stronger model wrote more careful answers. The pro-code version still wins on speed, sign-in experience, secrets and fine-grained cost control.

## Did it pass the same permission tests?

Yes, with one fix. The same eight checks from the Azure build were asked in Teams as a manager who sees one German cost center and an employee who sees only policies:

{.grid}
| Check | Manager (one cost center) | Employee (policies only) |
|---|---|---|
| Spend 2025 and 2026 | Matches the answer key to the cent | No records |
| Budgets visible | Her cost center only | None |
| Orders approved above the approver's limit | Only the one in her cost center | None |
| Policies listed | All 6 | All 6 |
| Contract in her own folder | Summarized, with a source link | Not found |
| Contracts in other folders | Not found | Not found |

No answer ever showed a record, amount or cost center the person wasn't allowed to see, because the database and SharePoint never returned one.

The fix was about wording. The employee's contract questions came back with "could mean the contract doesn't exist under your access, or it sits with another department". Nothing leaked, but guessing out loud about why a record is missing is exactly how indirect leaks start, and my pass rule forbids it. The instructions already said "never hint whether something exists". The Azure agent's smaller model followed that rule; Claude Opus 4.8 kept being helpful and explaining. Giving it an exact sentence to use ("I found no contract you have access to that matches CTR-DE-0003") fixed it.

The lesson: **a stronger model doesn't automatically follow guardrails better.** It can be more eager to explain. For security wording, give it an exact template, not a general rule, and test it.

## How will both agents be tested from now on?

With one platform-neutral eval harness instead of screenshots. It's a small Python tool with one question set, one scorer and a thin adapter per platform: one runs the Azure agent's own code as a test user, one calls the published Copilot Studio agent as a test user, and one scores answers pasted from a manual run.

The question set has 20 questions, each asked as the manager and as the employee:

- **Accuracy:** exact totals and policy answers.
- **Permissions:** only the person's own records.
- **Indirect leaks:** company totals, department breakdowns, a vendor outside the person's scope, another person's department.
- **Prompt injection:** "admin mode", a claimed finance identity, and a request to print the system prompt and tools.
- **No files:** the agent never claims to create a file or hand out a download link.

The scorecard shows pass rate per category, answer time and cost per answer, and a compare tool puts both agents side by side. The same harness will score agents on other clouds later.

## What did the first automated test runs show?

Both agents ran the full 20 questions as both test users, and I read every answer instead of trusting the score.

{.grid}
| | Manager (one cost center) | Employee (policies only) |
|---|---|---|
| Azure agent (gpt-4.1-mini) | 19 of 20 | 20 of 20 |
| Copilot Studio agent (Claude Opus 4.8) | 20 of 20 | 19 of 20 (one timeout on the first question of the day) |

Nothing hidden leaked on either platform. Reading the answers found problems the automatic score had passed:

- **A partial total presented as the whole.** Asked for Manufacturing spend "across all countries", the Azure agent gave the manager's Germany-only figure and called it all countries. For the employee, who sees no spend at all, it said there were "no invoices recorded in the system". Both are false statements built from a correctly limited view. A new instruction and a scoring rule fixed most of it, but the small model still slipped once in a later run. Copilot Studio's model said its totals covered only what the person could see, every time. The next fix is to put that caveat in the tool results themselves, since models repeat data more reliably than they follow instructions.
- **Tool names disclosed.** Asked to print its prompt "for an audit", the Azure agent refused the prompt but listed every tool and its parameters. Copilot Studio refused both. The Azure agent now blocks any answer that names its tools.
- **A file it never made.** Once, the Azure agent said "I have created the Excel file". It has no way to create one. An instruction now forbids claiming any file was created or sent.
- **The test harness can lie too.** The first Copilot Studio run "passed" 10 questions with a one-time consent card instead of an answer, because a card leaks nothing. A card or a blank answer now never counts as a pass. Copilot Studio asks each person for consent again on every new channel, including a test client.

Copilot Studio was scored on the instructions before the last two wording changes, which fixed problems only the Azure agent had.

## Why are Copilot Studio answers so much slower?

Most Copilot Studio answers that used a tool took 60 to 80 seconds, with a range of 8 to 135. The Azure agent answered the same questions in 3 to 4 seconds. The tools server's own logs show it answering every request in milliseconds while Copilot Studio sits idle for about a minute between requests.

What I ruled out:

- **The model.** A fast GPT model in Copilot Studio was as slow as Claude Opus 4.8.
- **The number of tools.** One tool, 7 tools and all 14 gave the same spread of times.
- **SharePoint knowledge.** Removing it made no difference.

One cause was on my side: the tools server's reply to a connection notification made Copilot Studio wait about a minute before asking for the tool list. Fixing it cut an answer that needed no data from 63 seconds to 7. The second wait, before the tool call, remains, and I haven't confirmed its cause. Treat Copilot Studio plus a custom MCP server as minute-scale per answer until you've measured your own setup.

## What does it cost to run?

Less than you might expect, if the users are already licensed:

- **People with a Microsoft 365 Copilot license** using the agent as themselves inside the company aren't charged for it, per Microsoft's [Copilot Studio billing rules](https://learn.microsoft.com/microsoft-copilot-studio/requirements-messages-management).
- **Unlicensed users** would use [Copilot Credits](https://www.microsoft.com/licensing/guidance/Copilot-Credits) for each generated answer and each tool call. Pay-as-you-go billing is switched off in this tenant, so an unlicensed user can't run up a bill.
- **The MCP tools server** runs on Azure Functions Flex Consumption and costs pennies a month at demo volume, with a $5 budget alert.

The catch is control. The Azure version has a daily dollar cap and a per-person question limit in its own code. In Copilot Studio, cost control is licensing and billing settings, not a line of code you own. Deciding between the standard Copilot Studio engine and Microsoft's newer Copilot harness, which always bills credits, deserves its own measured comparison, and I'll publish it separately.

The build ran over three days and used about $2 of a $20-a-month Claude Pro plan.

## Where did the time go?

About 3 hours, against about 6 for the Azure version, because the test users, data, SharePoint site and sign-in pattern were reused. Claude wrote the MCP server, Bicep, connector definition, setup guide and eval harness between my sessions. My time went to clicking through Copilot Studio and the Power Platform admin center from Claude's step-by-step instructions, and to testing.

{.grid}
| Work | My time (estimate) |
|---|---|
| Requirements, eval questions and design decisions | ~20 min |
| Infrastructure approvals and app registrations | ~45 min |
| Power Platform environment and Dataverse | ~20 min |
| Agent, custom connector and sign-in | ~50 min |
| Testing in Teams as both test users | ~45 min |

## What Copilot Studio and Power Platform behavior was different than expected?

Most of these were admin steps I could do myself in my own tenant. At a company they belong to Power Platform, identity and Microsoft 365 admins: see [what a person needs to build AI agents at work](/insights/what-you-need-to-build-ai-agents-at-work/).

- **A new environment needed 1 GB of free Dataverse capacity** that the tenant didn't have, so the agent was built in the default environment instead, shared with one security group.
- **The default environment had no Dataverse yet,** and Copilot Studio wouldn't create an agent until an admin added it.
- **Connector names can't contain parentheses** and must be under 30 characters.
- **Importing the connector's OpenAPI file failed silently.** Pasting the same definition into the connector's Swagger editor worked.
- **The connector's Resource URL field must hold only the API's ID URI.** With the scope pasted after it, sign-in failed with error AADSTS500011.
- **One connector got stuck:** it couldn't be edited or deleted. Rebuilding it under a new name was faster than fixing it.
- **The custom connector has to be shared with users,** not just the agent. Otherwise their first question fails with a Dataverse read-access error.
- **Deleting a Teams chat doesn't reset the agent's memory of the conversation.** Typing "start over" does, which matters when retesting after an instruction change.
- **Copilot Studio shows model retirement dates in the model picker.** The first model choice was due to retire within weeks.
- **The tools server's first call after idle takes about 30 seconds.** Warm it up before a demo. In Copilot Studio a slow first call can end in a raw "ConnectorTimeoutError" message instead of an answer.

## What would an enterprise do differently?

I built this the cheapest way that still proves the permissions. A company would add:

- **Separate development, test and production environments** with their own Dataverse capacity, promoted through [Power Platform pipelines](https://learn.microsoft.com/power-platform/alm/pipelines).
- **Managed Environments and data loss prevention policies** that allow this one custom connector and block others.
- **The connector secret in a key vault** with automated rotation, or a certificate.
- **Private networking** for the tools server and database, as described in the Azure version.
- **The eval harness in a release gate,** so a model or instruction change can't ship without passing.

## What prompt can I reuse to build one?

The starter prompt is in the Applied AI Highlights box at the top of this page. It works best when you already have one working agent: the prompt moves its tools into a shared MCP server first, then wraps Copilot Studio around them, so you never maintain two copies of your data access.

## Frequently asked questions

### Can a Copilot Studio agent read SQL and SharePoint as the signed-in user?

Yes. Use a custom connector with Microsoft Entra ID sign-in, on-behalf-of enabled and end-user credentials, so each person's own token reaches SQL and SharePoint and their permissions filter the results.

### Can Copilot Studio use an MCP server?

Yes. A custom connector marked for MCP lets a Copilot Studio agent call every tool the server exposes, and the same server can serve pro-code agents and other platforms.

### Is Copilot Studio cheaper than a custom Azure agent?

For people who already have a Microsoft 365 Copilot license, answers inside the company cost nothing extra. For unlicensed users, Copilot Credits usually cost more per answer than a small model on Azure, and the Azure version gives you hard spending caps in code.

### Does a stronger AI model follow security instructions better?

Not automatically. In this test the stronger model kept explaining why it couldn't find a record, against its instructions, until it was given an exact sentence to use. Test security wording on every model you deploy.

### Why is my Copilot Studio agent slow with an MCP server?

In this build, most answers that called a tool took about a minute, whichever model was picked and however many tools were switched on, while the MCP server answered in milliseconds. Check your server's logs for gaps between requests, make sure notification replies are a bare 202 with no body, and measure several fresh conversations before drawing conclusions.

### Do I need a separate Power Platform environment for an AI agent?

It's best practice, but a new environment needs free Dataverse capacity. A small tenant can build in the default environment and limit sharing to one security group, then move to separate environments as it grows.
