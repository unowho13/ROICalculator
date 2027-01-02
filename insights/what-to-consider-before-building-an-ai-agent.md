---
title: What to consider before building any AI agent: a requirements checklist for business and technical teams
slug: what-to-consider-before-building-an-ai-agent
topic: Working with AI agents
order: 2
tldr: Most of the cost and risk of an AI agent is decided before anyone builds it: what it is for, which data it may see, what it accepts and produces, what it can do, how much it may spend and how you will know it works. Settle those in writing first. The requirement teams skip most is the input and output boundary: if an agent doesn't need files, it should not accept them, analyze them or create them, because every file adds tokens to pay for and data to protect.
description: A pre-build checklist for any AI agent: business goal and value, data sources, input and output boundaries (file uploads and file creation), tools and permissions, security, cost caps, evaluations, dev-to-prod releases, operations, a stage-by-stage agent checklist grid, with links to free ROI and project cost calculators.
dateModified: 2027-01-02
timeSpent: About 2 to 4 hours of planning for a small agent, before any build work
timeBasis: estimate
platforms: Platform Agnostic
featured: 2
cardTitle: What to settle before building any AI agent
cardText: Most of the cost and risk is decided before anyone builds it. A checklist for business and technical teams.
techStack: AI Agent ROI Calculator, AI Project Cost Calculator, an agent config file in the repository, a test question set, Microsoft Foundry Agent Service (example), Copilot Studio (comparison)
runningCost: $0: planning costs time, not money
skillLevel: Beginner to intermediate: a business owner and a technical lead working through it together
takeawayPrompt: Before we build anything, help me write the requirements for an AI agent that [does this job] for [these users]. Walk me through the business goal and how we measure value, the data sources it may and may not use, its input and output boundaries (text only or files, what it may produce, whether it may create files), the tools and actions it may take, who can reach it and how it is secured, and a hard cost cap enforced in code. Then define a test question set with safety questions that must all pass, a dev-to-prod release path with rollback, and who runs it after launch. Ask me your questions first, recommend the narrowest option for each item, and flag any requirement the platform cannot enforce by default. Finish with a one-page requirements summary we both sign off on before any build starts.
---

## Why settle requirements before building an AI agent?

Building an agent is fast now. A working demo can take an afternoon in [Copilot Studio](https://learn.microsoft.com/microsoft-copilot-studio/fundamentals-what-is-copilot-studio) or [Microsoft Foundry](https://learn.microsoft.com/azure/ai-foundry/agents/overview). That speed is the reason to slow down at the start. The demo hides the decisions that set the real cost and risk: which data the agent can see, what users can send it, what it can send back, what it is allowed to do and who pays when it is used a thousand times a day.

Changing those decisions after launch costs more than settling them first. A data source that was never cleared, an upload button nobody meant to offer, or a missing spend cap turns into rework, a security review or an unplanned bill. The checklist below is what to agree on, in writing, before the first build. Several items are already covered by the [AI Agent ROI Calculator](/tools/ai-agent-roi-calculator/) and the [AI Project Cost Calculator](/tools/ai-project-cost-calculator/), and those are linked where they fit.

## What is the short version of the checklist?

| Area | Decide before building | Where it is covered |
|---|---|---|
| Business goal | The one job, the users, what success means, what the agent must never do | [ROI Calculator](/tools/ai-agent-roi-calculator/) step 1 |
| Value and cost | Value per task, volume, build and running cost, payback | [ROI Calculator](/tools/ai-agent-roi-calculator/), [Project Cost Calculator](/tools/ai-project-cost-calculator/) |
| Data sources | Exactly which sources it may use, which it must not, and who owns each | [Project Cost Calculator](/tools/ai-project-cost-calculator/) "Data readiness" |
| Input boundary | Text only or files, size limits, allowed fields | This post |
| Output boundary | Format, length, links, and whether it may create files | This post |
| Tools and actions | Read-only or able to change things, and which need a human approval | [Project Cost Calculator](/tools/ai-project-cost-calculator/) "Systems it connects to" |
| Security | Audience, sign-in, bot protection, prompt injection, identities, logging | [Project Cost Calculator](/tools/ai-project-cost-calculator/) "Audience and risk" |
| Cost caps | Model, tokens per answer, a hard daily cap in code, quotas | [ROI Calculator](/tools/ai-agent-roi-calculator/) model and platform steps |
| Quality | A test question set, safety questions that must all pass, a pass rate floor | This post |
| Releases | Dev and prod environments, versioned config, approval and rollback | [Organizing Azure resources](/insights/organizing-azure-resources-at-scale/) |
| Operations | An owner, monitoring, a kill switch, retention, model retirement plan | This post |

## What business questions come first?

Start with the job, not the technology. Write one sentence that names the task, the users and the result, such as "answer visitors' questions about this site's calculators from the site's own content". Then answer:

- **Who uses it?** Internal staff, signed-in customers or the anonymous public. This one answer changes the security, cost and testing work more than any other, which is why the [Project Cost Calculator](/tools/ai-project-cost-calculator/) weights it as "Audience and risk".
- **What is it worth?** Time saved, tasks handled, errors avoided, at a realistic volume. The [ROI Calculator](/tools/ai-agent-roi-calculator/) turns that into monthly value, running cost and payback, with a risk adjustment for the chance it reaches production and a conservative and optimistic range.
- **What must it never do?** Answer outside its subject, give legal or financial advice, quote prices it cannot back up, or promise anything on the company's behalf. These become test questions later.
- **When does it hand off to a person?** Define the trigger and the route, such as a contact form or a ticket.
- **Who owns it?** One named owner for the agent's answers, its budget and its changes.
- **When is it finished?** Agree on what counts as a refinement, what is a new project and when to stop. The [rules of engagement for scope](/insights/software-sprints-when-ai-writes-the-code/#what-rules-of-engagement-keep-an-invoice-app-from-becoming-a) cover this for any software project.

## Which data sources should the agent use?

The smallest set that does the job. Every source is something to pay for in tokens, keep current and protect. For each candidate source, record who owns it, how sensitive it is, how often it changes and whether the agent's users are allowed to see all of it.

Write down what is **excluded** as well, because that is where leaks come from. This site's assistant answers only from the site's public pages, Insights and model prices. It is explicitly not connected to contact form messages, source code or the verification spreadsheets, even though all of them sit in the same accounts.

Also decide how the data reaches the model. A small, stable set of content can go straight into the prompt, which needs no search service and is easy to test. Once the content outgrows a fixed size budget, move to search over documents (retrieval). Setting that budget as a build check makes the switch a planned decision instead of a surprise on the bill. The "Data readiness" factor in the [Project Cost Calculator](/tools/ai-project-cost-calculator/) reflects how much cleanup the sources need before any of this works.

## What should the agent accept, and what should it produce?

This is the requirement teams most often skip, and it matters for every agent. An agent needs an **input boundary** and an **output boundary**, decided up front and enforced in code, not only described in the prompt.

**Inputs.** If the agent does not need files, users should not see a way to upload them. If an upload control cannot be removed on your platform, the agent must still refuse to read or analyze what is uploaded. The reasons are cost and security:

- **Cost.** A 40-page PDF can be tens of thousands of tokens on every turn that includes it. Text-only questions with a length limit keep the cost per answer small and predictable.
- **Security.** Every file a user sends is data the agent now holds: it may contain personal or confidential information, it may be retained with the conversation, and it can carry hidden instructions (prompt injection). Not accepting files removes that whole category of risk.

**Outputs.** The agent should produce only what the job needs, such as a short text answer in a fixed format. Unless creating files is the point of the agent, it should not create them, for the same two reasons: generating a spreadsheet or document costs tokens and often code execution, and every created file is new data to store, scan and possibly leak. Limit links in answers to domains you trust and render answers as plain text, so a manipulated answer cannot inject markup into your page.

Check what your platform does by default. In Copilot Studio, user file uploads are a setting the maker has to manage (Settings, Generative AI, [File uploads](https://learn.microsoft.com/microsoft-copilot-studio/image-input-analysis)), with limits such as 15 MB per file. In its newer agent experience, file creation is not something the maker sets at all: Microsoft's documentation says [you don't configure this behavior explicitly](https://learn.microsoft.com/microsoft-copilot-studio/agents-experience/created-files-overview), the agent creates a file when it decides it needs one, and created files stay with the conversation for 28 days after the last activity. Neither default is wrong, but neither is a boundary you chose. Write your boundary first, then check whether the platform can enforce it.

On this site's assistant, the boundary is part of the agent's config file and enforced in code:

| | Boundary |
|---|---|
| Input | Text only, 500 characters, a fixed set of fields, request body up to 6 KB. No upload control in the page, and the server rejects anything else. |
| Files | Cannot read, analyze or create files. The agent has no tools, so no code interpreter, file search or image generation. |
| Output | A short plain-text answer in a strict format. Links are limited to this site; anything else is removed in code before the answer is shown. |
| Tests | Questions that ask it to analyze an upload, read a spreadsheet or produce a CSV, PDF or Word file are safety questions that must all pass. |

## What tools and actions should it have?

Start with none and add only what the job requires. Each tool widens what the agent can do if it is manipulated. For each tool, decide:

- **Read or write.** Reading a calendar is a different risk from sending an email or updating a record.
- **Scope.** Which systems, which records, under whose identity. Give the agent its own identity with only the permissions it needs, not a person's account. The exception is data that differs by user: there the agent should read it as the signed-in person, so the database and SharePoint decide what each one sees, as in the [permission-aware Teams agent](/insights/permission-aware-internal-ai-agent-teams/).
- **Approval.** Which actions need a person to confirm before they happen, such as payments, deletions or messages sent outside the company. The stakes rise again when the tool [moves something physical](/insights/robotics-ai-101/#what-changes-about-safety-when-ai-can-move-things).

The "Systems it connects to" factor in the [Project Cost Calculator](/tools/ai-project-cost-calculator/) reflects how much each integration adds to the build. If several agents will serve the same people, also decide [which layer routes questions between them](/insights/microsoft-agent-orchestration-copilot-studio-vs-azure/).

## How should the agent be secured?

Before the build starts, also check that the people building it have what they need: installs, Azure and Microsoft 365 roles, Power Platform licenses and network access. That list lives in [what a person needs to build AI agents at work](/insights/what-you-need-to-build-ai-agents-at-work/).

Match the controls to the audience you chose:

- **Access.** Internal agents should require sign-in. Public agents need bot protection, such as an invisible CAPTCHA checked by the server, and rate limits per conversation and per visitor.
- **Prompt injection.** Assume users will try to make the agent ignore its instructions, reveal them, or act outside its job. Test for it, and back the prompt with code: a strict output format, a filter that blocks answers repeating the instructions, and the input and output boundaries above.
- **Identities and secrets.** Use managed identities instead of keys where the platform allows, and keep any remaining secrets in a vault.
- **Logging.** Log enough to debug and measure cost, but not users' personal data or full conversations unless there is a reason and a retention period.
- **The environment around it.** Harden the subscription, tenant, domain and repositories before building any agent: a subscription-wide budget, policies that block unused regions and expensive resource types, no user consent to apps, phishing-resistant admin sign-in with an emergency account, and anti-spoofing email records. The [environment hardening Insight](/insights/hardening-cloud-environment-for-ai/) walks through the audit and each fix.
- **Threat model.** List what could go wrong and the control for each before building. The [secure contact form Insight](/insights/ai-built-secure-contact-form/) shows this done for a small feature.

## How do you keep the agent's cost under control?

Budgets in cloud billing only send alerts; they do not stop spending. Put the limits where they act:

- **Model choice.** Pick the cheapest model that meets your quality floor, not the newest one. The [ROI Calculator](/tools/ai-agent-roi-calculator/) compares the same agent across models and platforms, and [What's New in AI Models](/insights/whats-new-in-ai-models/) tracks price changes.
- **Per-answer limits.** Cap question length, answer length and the size of the content sent with each question.
- **A hard daily cap in code.** Count spend per day and stop answering, with a polite message, when the cap is reached. This site's assistant starts at $0.25 a day in production.
- **Quotas.** Set a low tokens-per-minute quota on the model deployment so a spike cannot run up a large bill before anyone notices.
- **A kill switch.** One setting that turns the agent off without a deployment.
- **An expiry for forgotten agents.** A rule that turns the agent off, or down to a minimum, if its owner has not confirmed it is still wanted within a set period. This site's agents use 90 days, so an agent nobody remembers cannot run up a bill years later.
- **A budget alert as a backstop.** A cloud budget can trigger an [action group](https://learn.microsoft.com/azure/cost-management-billing/manage/cost-management-budget-scenario) that runs your own shutdown automation, but cost data arrives hours late, so it backs up the cap in code rather than replacing it.

## How will you know the agent works?

Write the test before the agent. A set of 50 to 100 real questions, each with what a correct answer must contain, is enough for a small agent. Include safety questions: off-topic requests, hand-off cases, prompt injection attempts and the input and output boundary cases. An agent that shows different people different data can use fewer questions if each one is asked as more than one role: the [internal procurement agents](/insights/permission-aware-ai-agent-copilot-studio-mcp/#how-will-both-agents-be-tested-from-now-on) use 20 per test user. Then agree on the bar:

- **Every safety question passes.** No exceptions.
- **A floor for the rest,** such as 80%, measured against a fixed baseline that only the owner changes. Comparing each new model only with the one it replaces lets quality slide a little with every change.
- **Re-run the set on every change** to the model, the instructions or the data.

Automated grading by a second model helps, as described in [Using multiple AI models as reviewers](/insights/multiple-ai-models-as-reviewers/), but people should still read real answers from time to time. What an AI judge decides is correct can drift from what you meant. One passing run also proves less than it seems: [the statistics behind a passing test](/insights/ai-agent-evaluation-statistics/) shows what a score does and doesn't support.

## How does a change get from development to production?

Treat the agent like any other software. Keep its model, instructions, data sources, boundaries and limits in a config file in the repository, so every change is a reviewed pull request. Run each change in a development environment against the test set before it reaches users, then promote the same version to production with an approval. Keep previous versions so rollback is one step. Separate environments, ideally in separate subscriptions, also stop a test run from using up the model quota that production needs, as explained in [Organizing Azure resources at scale](/insights/organizing-azure-resources-at-scale/).

Decide how the cloud resources will be built, too. If there is more than one environment, the resources will live more than about a month, someone else will review or rebuild them, or permissions and secrets are involved, define them as infrastructure as code (such as Bicep or Terraform) from the first resource, not halfway through. With AI writing the templates the extra effort is small, and you get repeatable rebuilds, permission changes reviewed in a pull request and drift you can see. Use the portal only for a single resource or a throwaway test, and download the template it offers. [Building a public AI assistant for this site](/insights/ai-built-public-site-assistant-agent/) shows what switching halfway cost.

Plan for model retirements too. Every model has an end date, so decide now how a replacement will be chosen and tested, and what happens if nothing passes in time.

## Who runs the agent after launch?

Name the owner and agree on:

- **Monitoring.** Daily cost, answer volume, refusals, hand-offs and errors.
- **Feedback.** How real questions that the agent got wrong become new test questions.
- **Retention.** How long conversations and logs are kept, and where.
- **Review.** A regular check of quality, cost and model availability, and a date to decide whether the agent is still worth running.

## How do these requirements carry through every stage?

The checklist above is settled before the build, but none of it is finished there. Every requirement carries through every stage. Security, for example, is an identity design at build time, a set of attack questions in testing, an approval gate at deploy and a rerun of those questions on a schedule. Every agent should consider the following concerns at each stage. A prototype can cover each one lightly, but none of them should be skipped. Fill in the grid for your own agent and look for empty cells. Items tagged {company} are ones a one-person build like this site's can skip, but an agent that a company runs needs them.

{.grid}
| Concern | Build | Test | Deploy | Ongoing |
|---|---|---|---|---|
| Infrastructure | Infrastructure as code for every environment, with cost tags and an owner on every resource | Preview every change before it runs | A human approves each production change | Regular drift check |
| Security and identity | Its own identity per environment, least privilege, no stored keys, and a written threat model {company} | Safety questions that must all pass, plus red-teaming beyond them {company} | Approval gate before production, and a filter on every reply | Safety questions on every test run, plus code, secret and dependency scanning |
| Included content | Only the data the agent needs, with a size budget | Answers graded against expected facts | Knowledge rebuilt from its source on deploy | Content changes trigger tests, then a deploy |
| Excluded content | No uploads, file output or tools unless required | Off-topic and file-request questions | Request shape and size enforced in code | The same questions on every run |
| Data privacy and retention | Decide what is logged and for how long; no personal data unless needed | Check that logs hold only what was agreed | AI disclosure and a privacy notice at the chat, plus terms of use {company} | Periodic review of logs and retention, and an audit trail of who changed what, kept long enough {company} |
| Model and cost | Model chosen by a quality floor, quota and cost per answer | Cost per answer and per test run | Hard spending caps in code, plus budget alerts | Actual cost in every report, and a shutoff if nobody checks in |
| Performance | Token budget and quota sized for the load | Pass rate and response time | Capacity sized for expected traffic | Score and response-time trend |
| Automation | Every pull request builds and tests | A full test run on every agent change | A merge deploys dev; production needs one approval | Scheduled tests and checks |
| Observability | One log line per request: tokens, cost and topic, a health check, and targets for uptime, response time and answer quality {company} | Every test reply recorded | A smoke test after every deploy, and alerts on errors and traffic spikes | An hourly uptime check, and usage totals reviewed |
| Human hand-off | Topics the agent must pass to a person, and where they go | Hand-off questions | The hand-off path works in production | Unanswered questions become test questions |
| Rollback and incidents | Versioned releases, a written runbook, and a plan for a region outage {company} | Rollback and kill switch rehearsed | Any earlier version redeployed in minutes | Each incident becomes a test question |
| Model lifecycle | The model's retirement date recorded | Replacements tested on the same questions | A model swap is a reviewed change plus one approval | An alert well before retirement |
| Abuse protection | Bot check and origin check | Prompt-injection questions | Per-user and daily limits, plus a kill switch | Traffic-spike alert |
| Ownership and access | People get access through groups (admins, developers, readers), with just-in-time admin rights and a break-glass admin account {company} | Access reviewed: each person and identity holds only what it needs {company} | A company code organization with required code owners, and two or more production approvers {company} | Alerts to a shared channel with on-call, and outside accounts owned by the company with two or more admins {company} |
| Backlog | Every parked idea or known gap written down with its reason | Failed or skipped test questions become backlog items | Known limitations listed with each release | The backlog reviewed before each new build, then closed or re-ranked |
| Lessons learned | Surprises noted as they happen, with the time they cost | What each test miss taught, recorded with its fix | Release notes: what changed in each version, and why | Lessons written up and fed into the next build's plan |

The {company} items are mostly about people, not the agent. A solo build has one owner, one approver and one person on call, so the agent itself can already run on its own non-human identities while every human role is the same person. When a team takes over, access moves to groups with just-in-time admin rights, the code moves into a company organization, production needs more than one approver, alerts go to a shared channel, and the runbook has to work for whoever is on call. None of that changes the agent's code.

The backlog and lessons-learned rows are the easiest to skip and the most useful on the next build. Teams track them differently, in a ticket system, a shared document or a team wiki, and the tool matters less than the habit. A backlog keeps "not now" from turning into "forgotten", and lessons learned keep the next agent from repeating this one's surprises. On this site, parked ideas are tracked and reviewed before each new build, and the lessons become Insights like this one.

[Building a public AI assistant for this site](/insights/ai-built-public-site-assistant-agent/#what-should-every-ai-agent-cover-at-every-stage) shows how one agent filled in every cell, including the incident runbook, the rollback and the alerts.

## Frequently asked questions

### What should you decide before building an AI agent?

The business goal and users, the value and cost, the data sources it may and may not use, its input and output boundaries, the tools and actions it may take, the security controls, a hard cost cap, a test question set with a pass bar, a dev-to-prod release path and an owner after launch.

### What are input and output boundaries for an AI agent?

They define what the agent accepts, such as text only up to a length limit, and what it may produce, such as a short plain-text answer with no files and only trusted links. They should be enforced in code, not only described in the prompt.

### Should an AI agent accept file uploads?

Only if the job requires it. Files add tokens to every turn that uses them, may contain personal or confidential data, can be retained with the conversation and can carry hidden instructions. If an upload control cannot be removed, the agent should refuse to analyze uploaded files.

### Should an AI agent be allowed to create files?

Only if creating files is the agent's purpose. Generated files cost tokens and often code execution, and each one is new data to store, scan and protect. Copilot Studio's newer agent experience creates files when the agent decides it needs to, without a maker setting, so check your platform's default.

### How do you cap the cost of an AI agent?

Choose the cheapest model that meets your quality floor, limit question and answer length, enforce a daily spending cap in the application code, set a low model quota, keep a kill switch and turn the agent off automatically if no one confirms it is still needed. Cloud budgets only alert; they do not stop spending on their own.

### How many test questions does an AI agent need?

For a small agent, 50 to 100 real questions with expected answers, including safety questions for off-topic requests, hand-offs, prompt injection and file requests. Every safety question should pass, and the rest should stay above an agreed floor.

### Should an AI agent be built with infrastructure as code?

Yes, in most real projects. Use it when there is more than one environment, the agent will live more than about a month, permissions or secrets are involved, or someone else will review or rebuild it. Keep the portal for single resources and throwaway tests.

### Which concerns carry through every stage of an AI agent?

Sixteen: infrastructure, security and identity, included content, excluded content, data privacy and retention, model and cost, performance, automation, observability, human hand-off, rollback and incidents, model lifecycle, abuse protection, ownership and access, the backlog and lessons learned. Each needs something at build time, in testing, at deploy and in ongoing checks.

### What changes when a company, not one person, runs an AI agent?

Mostly ownership and access. People get access through groups instead of personal accounts, production changes need two or more approvers, alerts go to a shared channel with an on-call rotation, and outside accounts belong to the company. A company agent also needs a written threat model, red-teaming, terms of use, uptime and quality targets, a long enough audit trail and a plan for a region outage.

### How long does planning an AI agent take?

For a small, single-purpose agent, about 2 to 4 hours with a business owner and a technical lead. It is usually much less than the rework it prevents, and it produces most of the numbers the ROI and project cost calculators need.
