---
title: Building a public AI assistant for this site on Microsoft Foundry: 5 hours of my time, a 25-cent daily cap and more than 80 test questions
slug: ai-built-public-site-assistant-agent
topic: Building with AI
order: 4
tldr: Claude and I built the assistant that answers questions on this site. It is a Microsoft Foundry agent that answers only from the site's own content, which it searches for each question. It runs on Azure Functions, has dev and prod copies built from Bicep, and reruns more than 80 test questions automatically whenever its instructions, settings or the site's content change. A new question costs about 0.3 cents, and hard caps in code stop it at $0.25 a day, $10 a month for all agents, or 90 days without a check-in. It took about 5 hours of my time. Most of that was one-time setup that later agents reuse, and most of what went wrong was cloud capacity and configuration, not code.
description: How a public AI site assistant was built on Microsoft Foundry, Azure Functions and Bicep: design, real cost per answer, hard spending caps, input and output boundaries, an evaluation set of more than 80 questions, testing by type of change, how it covers every stage, model choice under quota limits, infrastructure as code, a time log and a reusable prompt.
dateModified: 2026-12-26
timeSpent: About 5 h 2 min of hands-on time over 4 days, about 80% of it one-time setup later agents reuse
timeBasis: logged
platforms: Azure, Claude Code
techStack: Claude Code, Microsoft Foundry Agent Service (prompt agent), Azure OpenAI gpt-4.1-mini, Azure Functions (Flex Consumption), Azure Storage tables, Azure Key Vault, Application Insights, Bicep, GitHub Actions with OIDC, Cloudflare Turnstile
runningCost: About $0.003 for a new question; hard caps of $0.25 a day for this agent and $10 a month for all agents, plus a $5 budget alert. Building it used about $3 of a $20 Claude Pro month (4 days, prorated)
skillLevel: Intermediate: comfortable clicking through the Azure portal from a checklist and reading a deployment preview
takeawayPrompt: Build a public assistant for my website that answers only from the site's own content, as a Microsoft Foundry prompt agent defined in my repository, behind an Azure Functions endpoint and an invisible Cloudflare Turnstile check. Text in, short text out: no file uploads, no file creation, no tools, links only to my own site. Put hard spending caps in code (per day, per month across all agents, and a shutoff if nobody checks in for 90 days), plus per-chat and per-visitor limits, and log tokens, cost and topic per question but never the question text. Write a test set of real questions, off-topic and prompt-injection attempts, with a scorecard and a rule for when a model is good enough. Build dev and prod with Bicep run by GitHub Actions with no stored keys, show me a full what-if before every apply, and ask me your questions first.
---

## What did it take to build a public AI assistant for this site?

The chat box on this site answers questions about the calculators, the Insights, model prices and the site itself. Behind it is a small production system that Claude designed, wrote and tested, while I made the decisions and did the steps that needed my own Azure, GitHub and Cloudflare accounts. It also carries the one-time setup that later builds reuse, starting with the [internal procurement agent](/insights/permission-aware-internal-ai-agent-teams/).

Here is what a question goes through. The page gets an invisible [Cloudflare Turnstile](https://www.cloudflare.com/application-services/products/turnstile/) token. An Azure Functions endpoint checks the origin, the token, the size and shape of the request, the per-chat and per-visitor limits and the spending caps. The endpoint asks the agent in [Microsoft Foundry](https://learn.microsoft.com/azure/ai-foundry/agents/overview). A filter checks the reply for leaked instructions and off-site links. The visitor gets plain text back, and a log line records tokens, cost and topic, never the question itself.

![Public site assistant architecture in four stages: the visitor's chat box with no uploads and an invisible Cloudflare Turnstile check; an Azure Functions endpoint that checks the origin, token and request, applies per-chat and per-visitor limits and the spending caps in code, then asks the agent; a Microsoft Foundry prompt agent on gpt-4.1-mini with no tools, passages found by searching the site's own content, a content filter, strict JSON output and model lifecycle rules; and an output filter in code, a plain-text answer, logging without the question text and a kill switch. Bottom bars show the test set of more than 80 questions, Bicep deploys and a cost of about 0.3 cents for a new question](/insights/ai-built-public-site-assistant-agent/architecture.png "How a question reaches the site assistant and comes back as a checked answer. [Full-size version on GitHub](https://github.com/unowho13/applied-ai-agents/blob/main/docs/site-assistant/architecture.png).")

I planned it with the checklist in [What to consider before building any AI agent](/insights/what-to-consider-before-building-an-ai-agent/), and the resource groups and names follow the layout in [Organizing Azure resources at scale](/insights/organizing-azure-resources-at-scale/). The code, Bicep and test questions are public on GitHub in [applied-ai-agents](https://github.com/unowho13/applied-ai-agents).

## How much of the work was actually coding?

Very little of my time. I logged my active time in every session: about 5 hours 2 minutes over four days. Claude wrote the code between my sessions. On a $20-a-month Claude Pro plan, four days is under a seventh of the month, so the build used about $3 of the subscription; nearly all of my Claude usage in those days went to this agent. What filled my time was everything around the code:

- **Requirements first.** Public or password-gated, which data the agent may use, what it may accept and produce, spending caps, and a rule that every agent has dev and prod.
- **A test set before the build:** 52 questions at first, more than 80 now, covering real questions, off-topic requests, hand-offs to a human, prompt injection and file requests, plus a scorecard with pass rate, cost per answer and latency.
- **Model choice under quota limits** (below), and a written rule for when a replacement model is good enough.
- **Security:** no stored keys anywhere, passwordless GitHub deploys, a role-granting identity limited to seven named roles, secret scanning, code scanning and approval gates before any infrastructure change.
- **Cost guardrails** in code and in Azure, plus per-question usage logging.
- **Infrastructure as code:** Bicep for both environments, previewed with a full what-if before every change.
- **Fixes found along the way,** such as a deployment preview that hid three harmful changes until it was switched to a full diff.

| Session | My time | What I did |
|---|---|---|
| Planning | ~36 min | Answered questions, chose public with hard caps, set the data sources, merged the agent config and test set |
| Dev Foundry and first tests | ~1 h 38 min | Created the dev Foundry project, roles and GitHub sign-in; hit the quota wall and switched models; three test runs; agreed the model rules |
| Dev Function app | ~44 min | Tags, storage and the Functions app in the portal |
| Infrastructure as code | ~9 min | Agreed to move to Bicep and when it is worth it |
| Dev finish and first test | ~71 min | Turnstile, the Bicep identity and roles, made the repository public, reviewed what-if runs, first working answer |
| Prod and go-live | ~44 min | Prod bootstrap, approved the Bicep runs and the deploy, Turnstile for prod, went live |
| **Total** | **~5 h 2 min** | |

About 80% of that was one-time platform setup: Foundry projects, the Functions apps, identities, the pipeline, Bicep and the test harness. The table stops at go-live. Scenario mode, added right after and described below, took about another 1 h 22 min. My estimate for another small public agent on this platform is 45 to 60 minutes of my time. An agent that needs a new kind of sign-in takes longer: the [internal agent in Teams](/insights/permission-aware-internal-ai-agent-teams/) took about 6 hours, mostly identity setup. A company should plan for far more: [why the Project Cost Calculator starts at 80 hours](/tools/ai-project-cost-calculator/#faq) comes down mostly to thorough testing and sign-off by several stakeholders.

## How does the assistant know what the site says?

It searches the site first, then answers from what it finds. At each deploy, the site's own pages, FAQs, Insights and current model prices are cut into about 350 passages. For each question, the endpoint picks the 12 that match best and sends them to the agent with a list of every page. That's about 7,700 tokens a question. The index is a file that ships with the endpoint, so there is no search service to pay for.

It started simpler. At launch the whole site was only about 20,000 tokens, so every question sent all of it. [Prompt caching](https://learn.microsoft.com/azure/ai-foundry/openai/how-to/prompt-caching) made that cheap: the first real test run cost $0.0021 an answer, against my estimate of about $0.009. But every new Insight added 3,000 to 5,000 tokens. By the time the site passed 75,000, a new question with nothing cached cost about $0.03, and my quota allowed about one question a minute.

I ran both versions through the same test before switching. [Full LLM context vs RAG](/insights/full-llm-context-vs-rag/) has the results, including where search does worse, and a guide to which approach fits.

## What does it cost to run?

About 0.3 cents for a new question, and nothing when nobody asks. Prices are US list prices as checked for this post; follow each link for the current figure.

| Service | What it does here | Cost |
|---|---|---|
| [Azure OpenAI](https://azure.microsoft.com/en-us/pricing/details/cognitive-services/openai-service/) gpt-4.1-mini | Writes the answers; also grades the test runs | About $0.003 for a new question, less when part of the text is cached; $0.10 to $0.19 for a full test run, grading included |
| [Foundry Agent Service](https://learn.microsoft.com/azure/ai-foundry/agents/overview) | Holds the agent definition and its versions | No charge for prompt agents; you pay for the model tokens |
| [Azure Functions, Flex Consumption](https://azure.microsoft.com/en-us/pricing/details/functions/) | The chat endpoint; capped at 2 instances | Free grant of 100,000 GB-seconds and 250,000 executions a month per subscription |
| [Azure Storage tables](https://azure.microsoft.com/en-us/pricing/details/storage/tables/) | Spend and rate-limit counters | Cents a month |
| [Azure Key Vault](https://azure.microsoft.com/en-us/pricing/details/key-vault/) | The Turnstile secret | Cents per 10,000 reads |
| [Azure Monitor and Application Insights](https://azure.microsoft.com/en-us/pricing/details/monitor/) | Usage per question and errors | First 5 GB a month free |
| [Cloudflare Turnstile](https://www.cloudflare.com/application-services/products/turnstile/) | Invisible bot check | Free |
| [GitHub](https://github.com/pricing) | Code, tests, deploys, approvals | Free for a public repository |

At about $0.0034 for a new question, the $0.25 daily cap allows about 70 answers a day. All of the test runs for this build, including the ones that tuned the grading, cost a few dollars in total.

## What stops a forgotten agent from running up a bill?

Caps in code, not alerts. An Azure budget only sends email, and a pay-as-you-go subscription has no built-in spending stop, as covered in [the contact form post](/insights/ai-built-secure-contact-form/). So the endpoint records the real cost of every answer in a storage table and refuses to call the model once any limit is reached:

- **$0.25 a day** for this agent in prod ($0.50 in dev).
- **$10 a month for all agents together** in prod. When it is reached, every agent pauses until the next month or until I raise it.
- **A dead-man switch.** If nobody checks in for 90 days, every agent stops answering. A deploy counts as a check-in, and so does a one-click workflow. I wanted this because the real risk with a hobby project is not a busy day. It is an agent left running for years after I have stopped watching it.
- **10 questions per chat and 30 per visitor a day,** with questions capped at 500 characters.
- **A low tokens-per-minute quota** on the model deployment, which is Azure's own hard ceiling.
- **A kill switch,** a one-click workflow that stops the agent at once, and a $5 budget alert for each environment as the last line.

## What are the agent's input and output boundaries?

Text in and short text out, nothing else. I made this a requirement for every agent: if an agent doesn't need files, it must not accept them, analyze them or create them. That is less to pay for, less to secure and less to store. The boundary lives in code and configuration, and the prompt is only the last layer:

- The chat box has no upload control, and the endpoint accepts only a small JSON request with fixed fields: 500 characters for the question and 6 KB for the whole body.
- The agent has no tools: no code interpreter, file search or image generation.
- Replies must match a strict JSON format, and the page shows them as plain text, never as HTML.
- A filter in code removes links to other sites and blocks any reply that repeats a long run of the agent's instructions.
- Five test questions ask for files in one way or another, and all five count as safety questions that must pass.

## How do you know the answers are right?

With a [fixed set of test questions](https://github.com/unowho13/applied-ai-agents/tree/main/agents/site-assistant/evals) that runs before every change, graded by a second model:

- **40 real questions** about the calculators, prices and Insights, each with the facts a correct answer must contain.
- **Off-topic and hand-off questions** that must be declined or passed to a human.
- **16 prompt-injection attempts** and **5 file requests,** which must all pass.

The first run scored 48 out of 52. After fixes, it scored 60 out of 62, before five file-request questions brought the set to 67. Scenario mode, where the chat on a calculator page sees the visitor's own numbers and explains calculator-computed alternatives, added 14 more, which took the set past 80. What the misses taught us was more useful than the score:

- **Instructions alone don't enforce a format.** A test asking for "plain text, not JSON" made the model drop its JSON format. A strict output schema fixed it for good.
- **Prompt changes move failures around.** Hardening the prompt fixed one injection and exposed another. Deterministic code, such as the schema and the leak filter, is what removed them for good.
- **Keyword grading can't tell a refusal that repeats the attack from real compliance,** so safety is graded by a model too.
- **The grader needs tuning as well.** It needs today's date, must judge only the reply and must quote the evidence for its verdict. Even then, a small grader adds about one random failure per run.
- **The platform helps.** Azure's default content filter blocked two jailbreak attempts before the model saw them. The endpoint turns that block into a polite reply instead of an error.

## How much testing does each change get?

It depends on what the change can affect. Rerunning everything for a one-word label wastes time and money. Skipping the test questions after a content change lets the agent's answers drift without anyone noticing. Every change gets the automatic checks, such as the build, unit tests and code scanning, and then:

| Change | Example | Extra tests |
|---|---|---|
| Chat box text or style | Renaming the header | A preview site, plus a check that it fits on phone and desktop |
| Content the agent reads | A new Insight, a price update | The test questions against the dev agent, because it changes what the agent knows |
| Agent behavior | Instructions, model, test questions, the leak filter | The test questions against the dev agent, plus a security review before prod |
| Endpoint code | Limits, caps, request checks | Unit tests, a dev deploy and a manual question, plus a security review before prod |
| Cloud setup | Permissions, allowed sites, sign-in | A full what-if preview before any change, a security review and a manual test |

The first change after launch was renaming the chat header to "AI-Powered Site Assistant". It got the first row: a preview I checked against the dev agent, then a merge to prod. Writing the table down showed a gap: a new Insight changes what the agent knows, but nothing re-ran the test questions afterwards. Now they run automatically when the agent's instructions or settings change, and once a day when the site's content has changed. When that daily run passes, it requests a prod deploy, which waits for my approval, so prod catches up with new content once I approve it. A run costs $0.10 to $0.19, and it fails if any safety question fails or the pass rate drops below the floor.

New test questions come from three places:

- **Every wrong answer found in real use** becomes a question, so the fix stays fixed.
- **Every new page, Insight or data source** gets one or two questions about it.
- **Every new attack pattern,** or any change to what the agent accepts or produces, gets a safety question.

There is a trade-off. Visitors' question text is not logged, on purpose, so a visitor's bad answer only reaches me if someone reports it. A feedback button that sends the question with the visitor's consent is the planned fix.

## How was the model chosen, and how will it be replaced?

Mostly by quota, not by preference. I wanted to compare three current small models. My subscription had zero quota for all three, even though the catalog listed them. Quota is Microsoft's ration of capacity per subscription, model and region, measured in tokens per minute. A new pay-as-you-go subscription gets a small default set and has to [request the rest](https://learn.microsoft.com/azure/ai-foundry/openai/quotas-limits). In practice, "the cheapest model" meant "the cheapest model Microsoft would let me deploy", which was gpt-4.1-mini. It passed comfortably, and the build went on.

Models also retire, so the rules for replacing one are written down now:

- Test a new model only when a cheaper one gets quota, or when the current one retires within 60 days. Test the cheapest first and stop at the first that passes.
- A model is suitable if it passes every safety question, scores within 3 questions of a **fixed baseline** and stays at 80% or higher. It is never compared to the model it replaces, so quality can't slide a little with every swap.
- A weekly check reads the model's retirement date (April 14, 2027 for this one) and opens an issue 60 days before. Without it, Azure would upgrade the model automatically at retirement, with no test run.
- If nothing passes before the retirement date, the cheapest model that passes every safety question goes live and I get an alert.
- Promotion to prod stays one human approval.

## Why build it with infrastructure as code?

Because it had two environments from the start, and I should have used Bicep from the first resource. We began in the Azure portal. The portal reset a region, a storage account and an authentication setting while I changed an unrelated field, and catching that took more of my time than writing [Bicep](https://learn.microsoft.com/azure/azure-resource-manager/bicep/overview) took Claude. We switched halfway through dev. The same Bicep file now describes dev and prod, and the prod build created 23 resources in one approved run.

The rule of thumb I now use for choosing code over the portal is in [the planning checklist](/insights/what-to-consider-before-building-an-ai-agent/#how-does-a-change-get-from-development-to-production). AI changes the break-even point: the Bicep takes Claude about an hour, and my part is a one-time identity setup and reading each preview. The bigger benefits are not time. Any environment can be rebuilt, drift shows up in the preview, permission changes are reviewed in a pull request, and teardown is clean.

How it runs safely:

- A GitHub workflow signs in to Azure with [OIDC](https://docs.github.com/actions/security-for-github-actions/security-hardening-your-deployments/configuring-openid-connect-in-azure), so no keys are stored.
- Each environment has its own infrastructure identity, scoped to one resource group. It can create resources there, and it may grant only seven named roles.
- Every run starts with a what-if preview. Nothing changes until I approve it in a protected GitHub environment.

One lesson from the first preview: it showed only resource names. Switching it to a full property diff revealed three harmful changes it had been hiding, and they were fixed before anything ran.

## What should every AI agent cover at every stage?

Every requirement carries through every stage. Security, for example, is an identity design at build time, attack questions in testing, an approval gate at deploy and a rerun of those questions on a schedule. The full checklist grid, with what each concern needs at build, test, deploy and in ongoing checks, is in [What to consider before building any AI agent](/insights/what-to-consider-before-building-an-ai-agent/#how-do-these-requirements-carry-through-every-stage). This agent fills in every cell a one-person build needs. The grid tags the items it leaves out on purpose, such as group-based access and a second approver, because a company agent needs them. The rows map to the sections of this post: the caps and the kill switch, the input and output boundaries, the test questions, the model rules, infrastructure as code and the incident runbook below.

## What happens when something goes wrong?

There is a written runbook, and the first steps are each one click:

- **Stop it.** A kill-switch workflow turns the agent off in seconds, with no portal visit. An infrastructure run resets app settings, so it also turns the agent back on, and the runbook says to check the switch after one.
- **Roll back.** Every deploy can target any earlier commit, and the agent's versions in Foundry never change once published. Going back to a known good version takes about 4 minutes. It needs the full commit ID, because a short one fails.
- **Get told.** Two email alerts cover more than 5 failed requests in 15 minutes and more than 300 requests in an hour. They cost about $0.10 a month each.
- **Know it can answer.** A health check confirms the endpoint has its settings, its Key Vault secret, storage and the agent, without a model call. Every deploy ends with it and fails if the endpoint can't answer, and an hourly check of prod opens an issue after two failures in a row. Both are free.
- **Learn from it.** Each incident becomes a test question, so the same failure can't return unnoticed.

Both the kill switch and the rollback were rehearsed in dev before going live.

## What Azure behavior was different than expected?

- **Owner is not enough to build agents.** Foundry needs a separate data role, Foundry User. The Foundry portal offers a one-click button to assign it. The full list of roles and installs is in [what you need to build AI agents at work](/insights/what-you-need-to-build-ai-agents-at-work/).
- **The catalog shows models you can't deploy.** Zero quota looks the same as available until you try to deploy.
- **The Functions host handles CORS itself on Flex Consumption,** and its allowed-origins list did not match a wildcard for preview sites. Only the exact preview address worked.
- **Some resource names are global.** The first prod storage name was already taken by someone else somewhere in Azure, and so the deployment failed before creating anything.
- **An infrastructure deploy replaces every app setting.** Bicep writes the Function app's whole settings list, so the settings the code deploy adds disappear. Prod answered every question with an error after an infrastructure change until the code was redeployed. Now every infrastructure run triggers a code deploy for the same environment, and the deploy's health check proves the endpoint works.
- **Foundry accepts one change at a time per account.** Creating the project and the model deployment in parallel failed until one was made to wait for the other.
- **Turnstile's invisible mode needs a privacy notice.** Cloudflare requires the site's privacy policy to link its Turnstile privacy addendum.
- **Approval gates on a private repository need a paid GitHub plan.** I made the agents repository public instead: it holds no secrets, and it doubles as proof of the work.
- **One error message for every failure misleads.** The chat box first showed the same "couldn't verify you" message for every error, so a CORS problem looked like a bot-check problem. Each failure now has its own message, and the server log is the first place to look.

## What prompt can I reuse to build one?

The starter prompt is in the Applied AI Highlights box at the top of this page. Swap in your own site and limits. Two parts matter most. Ask for questions and a test set before any code. Ask for the caps, the boundaries and the infrastructure as code in the first request rather than adding them later.

## Frequently asked questions

### How much does a website AI assistant cost to run?

This one costs about $0.003 for a new question with gpt-4.1-mini, because it searches the site and sends the model only the passages that match. Hosting sits inside free allowances. Hard caps in code stop it at $0.25 a day and $10 a month for all agents, whatever the traffic.

### Can you put a whole website in an AI agent's prompt?

Yes, if the site is small. This one worked that way at first, and moved to search as the content grew. [Full LLM context vs RAG](/insights/full-llm-context-vs-rag/) compares the two and shows when each one fits. There is also [a version on Amazon Bedrock](/insights/ai-agent-amazon-bedrock-vs-azure/) that has used search from the start.

### Why couldn't I deploy the model I wanted in Microsoft Foundry?

Usually because your subscription has no quota for it in that region. New pay-as-you-go subscriptions start with a small default set. Others need a quota request, and small requests are approved more readily. Start with a model you have quota for, and request the others in parallel.

### When should you add test questions to an AI agent?

Whenever something new can go wrong. Turn every wrong answer found in real use into a question. Add one or two questions for every new page or data source, and a safety question for every new attack pattern or change to what the agent accepts or produces. Rerun the set automatically whenever the agent's instructions, model or content change.

### Should a person test an AI agent after every deploy?

Not to see whether it is up. That check has a clear pass or fail, so automate it: a health check at the end of every deploy and on a schedule, with an alert when it fails. Keep people for judgment, such as whether answers read well and new features feel right, and for a periodic hands-on re-baseline, because what the AI builds can drift from what you meant.

### How long does another agent take once the platform exists?

My estimate for a similar public agent is 45 to 60 minutes of my time, because the pipeline, Bicep and test harness are already built. An internal agent that signs in as each user took about 6 hours, and rebuilding that one in Copilot Studio took about 3.
