---
title: Coding is no longer the bottleneck: how software sprints should change when AI writes the code
slug: software-sprints-when-ai-writes-the-code
topic: Running software projects
order: 1
tldr: With the right AI tools and access in place, writing code should take 1 to 3 days of a two-week sprint, on large projects as well as small ones. The rest should go to automated tests, hands-on testing by the project team and real users, and writing down what to change next. Welcome changes that make the same job work better, and agree up front on what is out of scope and when to stop, so an invoice app doesn't turn into a finance platform.
description: Why AI coding tools move the bottleneck in software projects from writing code to testing, access and user feedback, with a day-by-day two-week sprint, a scope test for change requests, rules for when to stop, how a team keeps the build to 1 to 3 days on a large project, and what can stretch it.
dateModified: 2026-12-24
timeSpent: About 1 to 2 hours to agree on the scope rules and plan the first sprint this way
timeBasis: estimate
platforms: Platform Agnostic
techStack: AI coding assistant, Automated tests, Build pipeline, Test environment, Test users, Shared change list
runningCost: No new tools beyond an AI coding assistant. The real cost is people's time, especially the hours users set aside to test
skillLevel: Beginner to intermediate: project managers, product owners and technical leads
takeawayPrompt: Help me plan a two-week sprint for [this application] where AI writes most of the code and the build takes no more than 3 days. First ask me who the users are, what one job the application does, which systems and data it touches, and which access or approvals are still missing. Then write a one-page scope statement with what is in, what is out and what would make us stop. Give me a day-by-day plan covering the build, automated tests, project team testing, end user testing with named testers and booked hours, fixes, and a change list for the next sprint. Tell me honestly if any part of this work can't be built in 3 days, and split it or say why it needs longer.
---

## Is coding still the bottleneck in software projects?

It shouldn't be. Most projects are still planned as if writing the code is the slow part: developers fill most of the sprint, testing gets the last day or two, and users see the result at the end. AI coding tools change that math. When a working version can exist in a day or two, the slow parts are getting access, testing properly and finding out from users what they really need.

Coding is also a smaller share of the work than most plans assume. In a [survey of 484 Microsoft developers](https://arxiv.org/html/2502.15287v1), people reported spending about 11% of their workweek on coding. Speeding up that slice alone doesn't shorten a project much. The schedule has to change around it.

My own builds point the same way. The [secure contact form](/insights/ai-built-secure-contact-form/#how-much-of-the-work-was-actually-coding) on this site took about 4 hours of my time and the [Copilot Studio procurement agent](/insights/permission-aware-ai-agent-copilot-studio-mcp/#where-did-the-time-go) about 3. AI wrote the code between my sessions. My hours went to decisions, setup, permissions, reviews and testing.

The clearest example is [this site's AI assistant](/insights/ai-built-public-site-assistant-agent/). It went from planning to live in four days with about 5 hours of my time. That covered separate development and production environments, spending caps in code, input and output boundaries, and 67 test questions. These were one-person builds, not team projects, but they show how much finished work, not just code, now fits in a few days.

## What has to be in place before a sprint can move this fast?

Access. An AI tool can write an integration in an hour and then wait two weeks for someone to approve the account it runs under. If that happens inside the sprint, the fast build is wasted.

Before the first sprint, have the AI tools approved, the test environment running, and the roles, licenses and test users granted. I keep the full list, and how to ask IT for it, in [what you need to build AI agents at work](/insights/what-you-need-to-build-ai-agents-at-work/). Treat that list as the entry ticket: if it isn't done, the sprint hasn't started.

## What does a two-week sprint look like when the build takes 1 to 3 days?

Here is the plan I'd start with for ten working days:

{.grid}
| Days | Work | Who leads | Done when |
|---|---|---|---|
| 1 | Agree on the sprint goal, the examples that prove it works, and who will test | Product owner | Every item has a pass or fail check |
| 2 to 4 | Build in small pieces, with automated tests written alongside the code | Developers with AI tools | It runs in the test environment and the automated tests pass |
| 5 to 6 | Project team tests by hand; developers fix what they find | Project team | No known problem would waste a user's time |
| 7 to 8 | End users do their real work in it | End users | Each tester has finished the job, or shown where they got stuck |
| 9 | Fix what blocks the job and rerun every automated test | Developers | Tests pass and users confirm the fixes |
| 10 | Review, decide on release, and write the change list for the next sprint | Product owner | Every request is accepted, parked or declined |

The build gets three days here at most. Small fixes continue all sprint, so developers aren't idle after day 4: they fix, extend the tests and review the AI's code. If the build takes one day, users start sooner.

This isn't a break from agile. The [Scrum Guide](https://scrumguides.org/scrum-guide.html) only caps a sprint at one month, and it already says scope can be renegotiated as more is learned. What changes is how the days are spent. It also doesn't mean holding finished work until day 10: if a piece passes its tests and users approve it, release it.

## Why does testing need more time when AI writes the code?

Because more code arrives faster, and nobody on the team typed it. Google's [2025 DORA report](https://cloud.google.com/blog/products/ai-machine-learning/announcing-the-2025-dora-report) found that AI adoption goes with higher delivery throughput and also with lower stability. Its explanation: without strong automated testing and fast feedback, more change leads to more instability. DORA's follow-up work notes that time saved writing is often [re-spent on verification](https://dora.dev/insights/balancing-ai-tensions/).

So each kind of testing gets its own time in the sprint:

- **Automated tests prove that what worked still works.** They are part of the build, not a task for later. AI can write most of them, but a person should decide what they check, because AI that misread the requirement will write a test that agrees with the mistake.
- **Project team testing proves it does what was asked.** The people who know the requirements try the odd cases: the credit note, the missing purchase order, the invoice in another currency.
- **End user testing proves that what was asked is what they need.** No automated test can tell you that the approval screen is missing the one field an approver looks at first.

The [AI Project Cost Calculator](/tools/ai-project-cost-calculator/) uses a similar balance for AI agent projects: 20% of hours for development and integration, and 30% for testing and evaluation.

## What becomes the new bottleneck?

Your users' calendars. This plan fails if the people who have to test it are "available as needed". They have day jobs, and testing a new application isn't usually one of their goals.

Book them before the sprint starts: two or three named people, a few hours each, on set days, with their manager's agreement. Give them real tasks to finish instead of a script to click through. If no users can be booked, shorten the scope or move the sprint. Building more while you wait only adds to the pile of untested work.

## Should teams stop fighting scope creep?

They should stop fighting the useful kind. Strict change control made sense when a change cost weeks. When a change costs an hour, refusing one that users need because it wasn't in the original document protects the document, not the project.

But cheap to build isn't the same as cheap to own. Every feature still has to be tested, secured, supported and explained, for years. So separate two things that both get called scope creep:

- **Refinement** makes the same job work better for the same users. Expect it and plan for it.
- **Expansion** adds a new job, a new group of users or a new system. That is a new project, even if it's easy to code.

## What rules of engagement keep an invoice app from becoming a finance platform?

Write one sentence before the first sprint: who the application is for, what one job it does and where it ends. For example: "Accounts payable staff use it to check a supplier invoice against its purchase order and send it for approval. It ends when the approved invoice reaches the finance system."

Then put every request through the same questions:

1. Does it help the same users finish that same job?
2. Does it use the data and systems already approved?
3. Can it be built and tested within the next sprint?

Three yes answers: put it on the list for the next sprint. A no to question 3 alone: split it. A no to question 1 or 2: it's expansion, so park it for a separate decision with its own owner, budget and business case.

{.grid}
| Request | Answer | Why |
|---|---|---|
| Flag a possible duplicate invoice | Yes, next sprint | Same users, same job, same data |
| Show the purchase order next to the invoice | Yes, next sprint | Makes the same check faster |
| Read invoices in three more languages | Split it | Same job, but each language needs its own testing |
| Forecast cash flow from open invoices | Park it | A new job for a different group of users |
| Add budgeting and expense reports | Decline | That is the finance platform |

## How do you know when to say "that's enough"?

Decide it at the start, when nobody is attached to a feature yet. I'd stop when any one of these is true:

- **The job is done.** Users finish the task in the one-sentence scope without help, and the checks from day 1 pass.
- **The requests have changed.** New ones are mostly preferences or expansion, and no longer fix something that blocks the job.
- **The value has run out.** The next sprint would cost more than its changes are worth. The [ROI Calculator](/tools/ai-agent-roi-calculator/) can put numbers on that for an AI agent.
- **The agreed limit is reached.** Set a maximum number of sprints, such as three. Going past it takes a new decision, not a quiet extension.

The last one borrows from Basecamp's Shape Up method, which sets an [appetite](https://basecamp.com/shapeup/1.2-chapter-03): start with the time you're willing to spend, then fit the scope to it.

## Does a 1 to 3 day build work for large projects?

Yes, because the 1 to 3 days is the build time in each sprint, not in the whole project. A large project has more sprints and more people, not a longer build phase in each one. Several developers, each working with AI on their own story, can finish a lot in three days, including the tests, boundaries and error handling that a rushed five-day build tends to skip.

A larger team does need a few things a solo builder doesn't:

- **Stories that don't overlap.** Agree on the data model and the interfaces between stories on day 1, so developers and their AI tools aren't changing the same code.
- **Merging every day.** Every story joins the shared version daily and runs the full set of automated tests. Ten finished stories that have never run together aren't a finished build.
- **Review that keeps up.** A person still reviews what AI wrote. If reviews pile up, take on fewer stories and keep the build at three days.
- **People who know how to direct AI.** The gain depends on giving clear requirements, setting boundaries and spotting a wrong answer. Someone experienced gets far more out of the same tool.

This is my position from building this way, not an industry benchmark, and research on AI speed is mixed. METR found experienced developers were [19% slower with AI tools in early 2025](https://metr.org/blog/2026-02-24-uplift-update/). Its later data points toward a speedup, but METR calls that data unreliable. Handing out the tools without changing how the team works is not enough.

## What can stretch the build past three days?

Usually something other than writing code:

- **An old or poorly documented system.** Understanding it is the work, and AI can misread it too. Give that its own sprint before building on it.
- **Few automated tests today.** Build those first, or fast changes will break things nobody notices.
- **Data migrations and core system changes.** Trial runs and rollback plans set the pace.
- **Formal validation or outside approvals.** Those steps don't shrink because the code was quick.

When a story won't fit, split the story before you stretch the build. DORA's guidance points the same way: any batch that takes [more than a week to complete and check](https://dora.dev/capabilities/working-in-small-batches/) is too big.

## How do you try this without changing the whole company?

Pick one small application with one job and users who want it. Get the access sorted first, book the testers, then run two sprints on the plan above. Track three numbers: days from start to the first user test, how many problems users found compared with the automated tests, and how many requests were accepted, parked or declined. If the build is still what everyone is waiting for after two sprints, look at the tools and the access before you blame the plan.

Projects should get shorter this way. Not because people test less, but because the first version reaches users in days, and what they learn shapes the next one.

This is my opinion, and I'm happy to discuss it. If you see it differently, [tell me why](/contact.html).

## Frequently asked questions

### How much of a sprint should be spent on coding when using AI?

Aim for 1 to 3 days of a ten-day sprint, with automated tests written during those days. Use the rest for project team testing, end user testing, fixes and planning the next changes. On a large project, keep the same build window and add sprints or parallel stories.

### Should sprints be shorter if AI makes coding faster?

They can be, but only if users can test that often. A one-week sprint works when testers are available every week. If they aren't, keep two weeks and use the extra time for testing instead of more features.

### Can AI do the testing too?

Part of it. AI is good at writing and running automated tests, and those should run on every change. It can't tell you whether the application fits how people work, and it can misread a requirement in the code and the test alike, so people still need to test by hand.

### What is the difference between scope creep and scope refinement?

Refinement makes the agreed job work better for the same users with the same data. Scope creep, or expansion, adds a new job, new users or new systems. Accept refinement into the next sprint and treat expansion as a separate project.

### What do developers do while users are testing?

They fix what testing finds, add automated tests for each problem, review the AI-written code and prepare the next small piece. They shouldn't start a large new feature, because it would add untested work faster than users can check it.

### Does this replace Scrum?

No. It fits inside Scrum, which already allows short sprints and scope that changes as the team learns. The change is in how the days are used: less time writing code, more time testing it with the people who will use it.
