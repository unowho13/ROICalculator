---
title: Who should test your AI agent? Why the agent that builds it shouldn't
slug: independent-ai-test-agents
topic: Working with AI agents
order: 6
tldr: An agent that writes its own test will pass it. For an enterprise AI agent, I'd split the work between separate agents: one builds, one manages the tests, one runs them and one grades, and a person sets the bar and approves the release. The test manager draws random questions the build agent has never seen, so the score means something. Automating that cycle is what makes it practical to collect enough evidence for every release.
description: A design for testing enterprise AI agents with independent agents: the roles of the build agent, question writers, test manager agent, test agent and grader, what each one must not see, how one automated test cycle works, how to draw random but balanced questions, what can go wrong, and how to start small.
dateModified: 2026-12-26
timeSpent: This is a design, not a finished build, so there is no build time to report. Allow a few hours to write the roles and rules for your own agent
timeBasis: estimate
platforms: Platform Agnostic
techStack: Build agent, Test manager agent, Test agent, Grading model, Question bank, CI/CD pipeline
runningCost: Depends on the models you choose and how many questions you draw each cycle. Stopping early when the evidence is clear can cut the number of answers by about 40% to 55%
skillLevel: Intermediate: comfortable with automated tests and separate environments. No statistics needed to follow it
takeawayPrompt: Design an independent test process for my AI agent, and ask me about its users, its data and the cost of a wrong answer first. Define separate roles for building, writing questions, managing tests, running tests and grading, and list what each role must not see or change. Propose the question categories, how many questions to draw at random from each one, and how a question moves from fresh to retired. Write the pass rule and the stopping rule before any test runs, and don't let any agent change them. Show me how you would enforce each limit with permissions rather than instructions, and which decisions stay with a person. Finish with the smallest version I could set up this week.
---

## Why shouldn't the build agent test its own work?

Because it will test the cases it already thought of. The same misunderstanding that causes a bug also leaves that bug out of the test. Companies separate these jobs for people already: developers don't approve their own releases, and accountants don't audit their own books.

AI makes the problem sharper. A coding agent that can see the test will fix the agent until that test passes, quickly and very literally. The score goes up, and nobody can tell how much of it is real. [The statistics behind a passing test](/insights/ai-agent-evaluation-statistics/#why-can-t-you-keep-using-the-same-questions) shows this happening in my own results.

The idea is the same as [using a different AI model as a reviewer](/insights/multiple-ai-models-as-reviewers/), applied to testing. I haven't built the full version yet. It's the design I'd start from for an enterprise agent.

## Which agents do you need?

Four agents and a source of questions, plus a person who owns the result:

| Role | Its job | What it must not see or do |
|---|---|---|
| Build agent | Builds and fixes the agent. Adds questions to the fixed set | Never sees a fresh question while it is in use |
| Question writers | Write questions and expected answers from the requirements and source documents, and from real user questions with personal details removed | Don't see the agent's instructions, so they test what it should do, not what it was told |
| Test manager agent | Owns the question bank. Draws a random sample each cycle, holds the constants, and applies the stopping rule | Can't change the pass bar, or skip a draw it doesn't like |
| Test agent | Asks the questions in a clean copy of the environment and records everything | Doesn't grade, and doesn't know which version is the new one |
| Grader | Marks answers against the expected facts. A different model from the one being tested | Doesn't know which version it is marking |
| A person | Sets the pass bar, checks a sample of verdicts, approves the release | Doesn't hand over the final decision |

**The last column matters most.** Enforce it with permissions, not instructions: separate identities, a question store the build agent can't read, and a pass bar only a person can change. An agent that is told not to look can still look.

## What does one test cycle look like?

1. **Freeze.** The build agent hands over a version. The test manager records the model, instructions, content and grader versions, so that only the intended change differs.
2. **Draw.** The test manager picks fresh questions at random from the bank.
3. **Ask.** The test agent puts the same questions to the new version and to the current one, in a clean environment, without knowing which is which.
4. **Grade.** The grader marks each answer against the expected facts, also without knowing the version.
5. **Decide.** The test manager applies the stopping rule: pass, fail, or draw more questions.
6. **Check.** A person reads every safety failure and a random sample of the other verdicts.
7. **Retire.** Any question shown to the build agent moves to the fixed set for good, where it guards against the same mistake coming back.

Step 7 settles a real conflict. The build agent needs to see a failure to fix it, but a question it has seen is no longer a fair test. So each fresh question gets used once for a score, and after that it's a regression test.

## How should the test manager choose questions?

At random, but balanced. It splits the bank into groups, such as easy, hard, off-topic, unsafe and different user roles, and draws at random within each one. That way a rare but serious group is never skipped by chance.

- **It shouldn't pick questions it expects to pass.** That's a natural instinct for a release gate, and it inflates the score. The draw should include questions the agent will probably get wrong.
- **The random draw is what makes the statistics valid.** A confidence interval assumes a random sample, and a hand-picked list isn't one. Even then, the result covers the question bank, so the bank has to look like real use.
- **If a group is drawn more often than it occurs in real use, weight the total.** Otherwise a large safety group distorts the overall pass rate. Report safety separately anyway.
- **The build agent can suggest questions.** They go in the fixed set, not the fresh one.

## Why does automation matter so much here?

Because evidence takes volume. Telling two close agents apart can take hundreds of questions, and nobody runs that by hand for every release. Agents can ask them side by side, overnight or on every change.

It also creates a new risk: a system that tests constantly will eventually find a "significant" result by luck. The test manager needs a rule for [when it's allowed to stop](/insights/ai-agent-evaluation-statistics/#can-you-stop-testing-as-soon-as-the-result-looks-good), written before the first question. The right rule is also faster. In my simulation, one built for repeated checks needed about 40% to 55% fewer answers than a fixed-size test.

## What can still go wrong?

| Risk | What helps |
|---|---|
| Every agent runs on the same model and shares its blind spots | Use a different model for the grader, and ideally for writing questions |
| AI-written questions are wrong. In one set covered by [a survey of AI benchmarks](https://arxiv.org/html/2502.17521v2), reviewers found problems with about 10% of them | A person checks a sample before questions enter the bank |
| The grader is wrong, and nobody notices | A person grades a sample each cycle, and you track how often they disagree |
| The bank goes stale while users move on | Add real user questions regularly, with personal details removed |
| The test environment has real access | Give it test users and test data, never production credentials |
| Nobody owns the result | Name one person who approves the release and can stop it |

## How would you start small?

You don't need five agents on the first day. This order gives the most value early:

1. **Write 50 to 100 questions** with expected answers, as in [What to consider before building any AI agent](/insights/what-to-consider-before-building-an-ai-agent/#how-will-you-know-the-agent-works).
2. **Hide some of them** from whoever tunes the agent, person or AI.
3. **Use a different model to grade,** and check a sample yourself.
4. **Add a test agent** that runs everything on each change.
5. **Add the test manager last,** once the bank is big enough to draw from.

Step 2 costs nothing, and it does more for the honesty of the score than any of the agents.

## Frequently asked questions

### What is a test agent?

An AI agent whose only job is to test another agent. It asks questions, records the answers and passes them to a separate grader. It should be independent of the agent that did the building.

### What does a test manager agent do?

It owns the question bank, draws a random and balanced sample for each test cycle, keeps everything else constant, and applies the pass and stopping rules. It can't change those rules.

### Can the same AI model build an agent and test it?

It can, but it's likely to share its own blind spots. Use a different model at least for grading, and keep the test questions away from whichever model does the building.

### Do people still need to test AI agents?

Yes. People set the pass bar, check the questions, review a sample of the grading and approve the release. Agents provide the volume, and people provide the judgment.

### How is this different from normal software testing?

Normal software usually gives the same result every time, so one pass means something. An AI agent can answer the same question differently, so you need many answers and a statistical rule to decide what a pass means.
