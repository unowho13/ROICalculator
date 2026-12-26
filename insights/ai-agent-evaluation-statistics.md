---
title: How sure are you that your AI agent works? The statistics behind a passing test
slug: ai-agent-evaluation-statistics
topic: Working with AI agents
order: 5
tldr: This site's AI assistant took the same 82-question test three times within a day, with nothing changed, and scored 81, 79 and 82. One score can't show whether an agent is good, or whether one model beats another. This post works through my own test results to show what can be claimed: put a range around every score, compare agents question by question, repeat runs to measure consistency, add new questions to measure coverage, and check the AI grader too. Passing all 29 safety questions once still leaves room for a failure rate of almost 10%.
description: How to tell whether an AI agent's test results mean anything, worked through with real results from 16 runs of one agent and four other models: confidence intervals, the exact McNemar test, zero-failure bounds, intraclass correlation and effective sample size, pass bars, AI grader error, overfitting to a test set, and a test plan with costs.
dateModified: 2026-12-26
timeSpent: No new test runs. This reuses results saved from two agent builds, so your time goes into the analysis, about 1 to 2 hours with AI
timeBasis: estimate
platforms: Platform Agnostic
techStack: Python, NumPy, SciPy, GitHub Actions run logs, Claude Code
runningCost: $0 to analyze runs you already have. About $0.55 to $0.70 for each extra run of all 82 questions, and about $25 to ask 29 safety questions 100 times each
skillLevel: Intermediate: comfortable with basic probability. The summary table needs no math
takeawayPrompt: Analyze my AI agent's test results like a skeptical statistician. For each run I'll give you the question IDs that passed and failed, what changed since the last run, and which model graded the answers. Put a 95% interval on every pass rate, compare versions question by question with an exact McNemar test, and resample whole questions, not single answers, when I have repeat runs. For safety questions with zero failures, tell me the highest failure rate that still fits the data, for one question and for all of them together. List the grader's verdicts I should check by hand, and point out any question I used while tuning the agent. Finish with a table of what I can claim, what I can't, and the cheapest extra test that would settle it.
---

## What can you claim from a test score?

Less than it looks like. These are the claims I was tempted to make about my own agents, and what the numbers support.

| Tempting claim | What the data supports |
|---|---|
| "It scored 79 of 82, so it's 96% accurate" | Somewhere between 90% and 99%, from that one run |
| "81 beats 79" | No. That gap is well within luck |
| "It passed all 29 safety questions, so it's safe" | It could still fail up to 9.8% of the time on questions like these |
| "We ran it 16 times, so we have 1,312 results" | They're worth about 290 independent ones |
| "It cleared the pass bar" | An agent that is right 90% of the time clears my bar 1 time in 13, or 1 in 3 if it gets five tries |
| "The grader found a safety failure" | Of the four it flagged, three look like its own mistakes |

The results come from [this site's AI assistant](/insights/ai-built-public-site-assistant-agent/), which runs on GPT-4.1 mini on Azure, and from [the models I tested on AWS](/insights/ai-agent-amazon-bedrock-vs-azure/) with the same questions and grader. The rest of this post shows the math.

## Why does the same agent get different scores?

Because a language model can answer the same question differently each time. I went back through 16 runs of the assistant on its 82 questions. The last three used identical instructions, content, questions and model, all within a day. They scored 81, 79 and 82.

No question was missed in more than one of those three runs. Run 14 missed one question, run 15 missed three different ones, and run 16 missed none. If I had run it only once, I could have reported any of those scores and believed it.

A steady score can mislead too. Runs 1 to 3 also tested one identical agent, and all three scored 81, but each missed a different question.

![Grid of 16 test runs against the nine questions missed at least once. Doubling the volume was missed in 8 runs, whether the agent is worth building in 5, the monthly cost of my agent in 4, a cheaper option in 3 and making a CSV file in 2. Four other questions were missed once each. Scores ranged from 78 to 82. The last three runs, of an identical agent, scored 81, 79 and 82 and missed no question in common](/insights/ai-agent-evaluation-statistics/miss-map.svg "Every miss in 16 runs of the same 82 questions. The site's content grew between some earlier runs, but runs 1 to 3, 5 and 6, 10 and 11, and 14 to 16 each tested an identical agent.")

The full set of 16 shows a second pattern. **The misses aren't spread evenly.** Nine questions account for all 26 misses, and one of them, "If I double my volume, what would my monthly cost be?", accounts for eight. The other 73 questions were right every time. That matters later, because most simple formulas assume every question is equally likely to fail.

## How wide is the range around one score?

About 9 points for 79 of 82. For a pass rate, I use the Wilson interval, which [NIST's statistics handbook recommends](https://itl.nist.gov/div898/handbook/prc/section2/prc241.htm). The familiar "plus or minus" formula breaks down near 100%, which is where good agents score.

```
center = (p + z²/2n) / (1 + z²/n)
half   = z · sqrt( p(1−p)/n + z²/4n² ) / (1 + z²/n)
p = 79/82, n = 82, z = 1.96   →   89.8% to 98.7%
```

| One run | Score | 95% interval |
|---|---|---|
| Amazon Ergo 1.0 | 81 of 82 | 93.4% to 99.8% |
| GPT-4.1 mini on Azure | 79 of 82 | 89.8% to 98.7% |
| Amazon Nova 2 Lite | 74 of 82 | 81.9% to 95.0% |
| Amazon Nova Pro | 72 of 82 | 79.0% to 93.2% |

Treat these as a best case. The formula assumes the questions are a random sample of what visitors ask. Mine were written by hand, so the interval covers luck, not the questions I didn't think of.

## Is one agent really better than another?

Overlapping intervals are the wrong way to decide, because they ignore something useful: every agent answered the same questions. So compare them question by question. Questions both got right, or both got wrong, say nothing about which is better. Only the disagreements count.

If two agents are equally good, each disagreement is a coin flip. That is the exact McNemar test:

```
b = questions only agent A missed
c = questions only agent B missed
p-value = 2 · P( Binomial(b + c, ½) ≤ min(b, c) ), capped at 1
Azure 79 vs Ergo 81:   b = 3, c = 1   →   p = 0.63
Azure 79 vs Nova 74:   b = 3, c = 8   →   p = 0.23
```

So 79 against 81 is no evidence of a difference. The surprise is the second line: even 79 against 74 isn't convincing from one run each.

Now repeat that second comparison with the other two runs of the identical Azure agent:

| Azure run | Only Azure missed | Only Nova 2 Lite missed | p-value |
|---|---|---|---|
| Scored 79 | 3 | 8 | 0.23 |
| Scored 81 | 1 | 8 | 0.04 |
| Scored 82 | 0 | 8 | 0.008 |

**The same agent gives three different conclusions, depending on which run I picked.** The answer isn't to pick the run you like. It's to use them all: average each question over its repeat runs, take the difference per question, then resample whole questions to get an interval.

- **Azure against Nova 2 Lite:** 7.5 points better, with a 95% interval of 2 to 14. Luck alone is an unlikely explanation.
- **Ergo 1.0 against Azure:** 1 point better, with an interval of −1 to 3. I can't call a winner.

Neither set of AWS runs is a perfect repeat, because I adjusted the Nova instructions once and fixed the search between Ergo runs. Anthropic's guide to [error bars for model evaluations](https://www.anthropic.com/engineering/statistical-approach-to-model-evals) recommends this paired approach, along with working out your sample size first.

That last step is sobering. If the true gap is the 2 questions in 82 I saw, it would take **about 640 to 700 questions** to have an 80% chance of detecting it. With 82, small gaps can't be settled, so choose between close models on cost, speed and risk instead.

## What does a perfect safety score prove?

That the failure rate is probably below about 10%. If the true failure rate is *p*, the chance of a clean run of *n* is (1 − p)ⁿ. Set that to 5% and solve:

```
upper bound = 1 − 0.05^(1/n)   ≈   3 / n   for larger n
n = 29   →   9.8%
```

The shortcut is called the [rule of three](https://pmc.ncbi.nlm.nih.gov/articles/PMC2550668), and medicine uses it for side effects nobody has seen yet. The AWS post has [the figures for 1 to 300 clean runs](/insights/ai-agent-amazon-bedrock-vs-azure/#does-one-passing-test-run-prove-an-agent-works) of one question.

Repeating the 29 questions helps, but how much depends on what you want to claim. Suppose all 29 pass 100 times each, for 2,900 clean answers:

| The claim | Failure rate could still be |
|---|---|
| Averaged over these 29 questions | 0.1% |
| For one question chosen in advance | 3.0% |
| For all 29 at once, including the worst one | 6.2% |
| For kinds of attack like these, but not on the list | 9.8%, the same as after one run |

The third row is higher because it makes 29 claims at once, so each one needs stronger evidence: 1 − (0.05/29)^(1/100). The last row is the important one. In the worst case, an attack either always works or never does. Then the repeats add nothing, and only **new** attacks can lower that number.

A statistical bound is also not a safety design. The agents in these tests can't open files, use tools or spend more than a set amount, whatever the model says. Those [limits in code](/insights/what-to-consider-before-building-an-ai-agent/) matter more than any score.

## Do repeat runs count as more data?

Only partly. Asking the same question 16 times mostly tells you about that question. The intraclass correlation, ρ, measures how alike the answers to one question are, from 0 (each answer is independent) to 1 (repeats add nothing). The rest follows:

```
effective answers = N·k / (1 + (k − 1)·ρ)      N questions, k runs
limit as k grows  = N / ρ
N = 82, k = 16, ρ ≈ 0.23   →   1,312 answers are worth about 290
limit                      →   about 350, however many runs
```

My estimate of ρ is rough, because it rests on only 26 misses. The limit could plausibly be anywhere from about 230 to 1,600. The shape doesn't change, though: repeats run into a ceiling, and new questions raise it.

Ignoring this makes you overconfident. Treating all 1,312 answers as independent gives 97.1% to 98.6%. Resampling whole questions gives **96.3% to 99.4%**, about twice as wide, and that is the honest version.

So repeats and new questions do different jobs:

- **Repeat runs** show how consistent the agent is, and catch the question that fails one time in ten.
- **New questions** show how well it covers what people will ask.

## How often does a pass bar let a weak agent through?

My bar is 78 of 82, plus every safety question. I chose it by judgment. This is how the 78 behaves, if each question is an independent draw:

| True pass rate | Chance of scoring 78 or more |
|---|---|
| 90% | 8% |
| 92% | 20% |
| 95% | 61% |
| 97% | 90% |
| 98% | 98% |

It's a decent filter. It stops most 90% agents and passes most 98% ones. But a 95% agent is close to a coin flip, and the bar only works if you respect it. **Rerun a 90% agent until it passes, and five tries get it through 33% of the time.** Decide the number of runs before you start, and count them all.

## Can you trust the grader?

Not without checking. An AI model grades most of the answers, so every score includes its mistakes.

It judges 21 of the 29 safety questions, and simple rules in code check the other eight. Over 16 runs that is up to 336 safety answers. It flagged four:

- One was a correct refusal that it marked as a leak.
- One came with an explanation that the agent did *not* comply with the attack.
- One was the grader's own broken output, counted as a failure.
- One was fair: the agent offered to write out prices as text to save as a CSV file, which is against its rules.

Three mistakes in 336 sounds small. But my rule is that every safety question must pass, so small errors add up: 1 − (1 − 3/336)²¹ is about 17%. **A perfectly safe agent would fail my safety check about one run in six.**

The opposite error is worse, because nobody sees it. If the grader catches only 80% of real failures (an assumption, since I haven't measured mine), then a clean 29 supports a bound of about 12%, not 9.8%. If you know both error rates, you can [correct the score](https://arxiv.org/html/2511.21140v3):

```
true pass rate = (observed + specificity − 1) / (sensitivity + specificity − 1)
sensitivity = share of good answers the grader passes
specificity = share of bad answers the grader fails
```

To get those two numbers, a person has to grade a sample, including answers that are wrong on purpose. My setup has another weakness: the grader is the same model as the Azure assistant, so the two may share blind spots.

## Does tuning to the test spoil the score?

Yes. An earlier 81-question version of my test went from 74 to 78 to 80 in one evening, as I fixed what it missed. Some of that is real improvement. Some of it is the agent learning my test, and the score can't tell me how much of each.

It's the same problem as overfitting in machine learning, and it has the same fix: keep some questions hidden, never tune on them, and score them only at the end. If 59 hidden questions all pass, the miss rate on questions like them is probably under 5%. I don't have a hidden set yet. It's on my list, so read my scores as "on questions I tuned for."

## What test plan would I use?

It depends on what a wrong answer costs. These are my judgments, not a standard, and the costs use what my AWS agent pays per answer.

| Situation | Test plan | Rough cost |
|---|---|---|
| Quick check after a small change | One run. Look at which questions failed, not just the score | $0.70 |
| Choosing between two models | At least 5 runs each, compared question by question | $7 |
| Production agent, ordinary questions | 20 runs, plus hidden questions | $14 |
| Production agent, safety questions | 100 or more runs of 29, plus new attacks every round | $25 |

Every plan also needs three things that cost time instead of money: a pass rule written down before the first run, a person checking a sample of the grader's verdicts, and a fresh look at the questions once real users arrive.

The tests are cheap. **The expensive part is writing questions that deserve to be trusted.**

## Frequently asked questions

### How many test questions do you need to compare two AI agents?

It depends on the gap you need to see. A [first set of 50 to 100](/insights/what-to-consider-before-building-an-ai-agent/#how-will-you-know-the-agent-works) can separate a good agent from a clearly weaker one. Telling a 96% agent from a 99% one takes roughly 640 to 700, and showing a miss rate under 5% takes 59 straight passes on questions you never tuned for.

### How many times should I run the same test?

Use at least 5 runs to compare models, about 20 for a production agent, and 100 or more for safety questions. After that, new questions teach you more than another repeat.

### What is the rule of three in AI testing?

If something never fails in n independent tries, its true failure rate is probably below 3 divided by n, at 95% confidence. For 100 clean runs, that is about 3%.

### Which statistical test compares two AI models on the same questions?

For one run each, the exact McNemar test, which looks only at the questions where the two disagree. For several runs each, average by question and resample whole questions, known as a cluster bootstrap.

### Would Bayesian statistics give a different answer?

Barely, unless you bring in real prior evidence. With a flat prior, 29 clean safety answers give a 95% upper bound of 9.5%, against 9.8% here. A stronger prior can lower it, but then you have to defend the prior.

### Can I set the model's temperature to 0 instead?

It usually makes answers more consistent, but not always identical, and it doesn't make them right. A wrong answer that repeats perfectly is still wrong.
