---
title: How sure are you that your AI agent works? The statistics behind a passing test
slug: ai-agent-evaluation-statistics
topic: Working with AI agents
order: 5
tldr: This site's AI assistant took the same 82-question test three times within a day, with nothing changed, and scored 81, 79 and 82. One score can't show whether an agent is good, or whether one model beats another. This post treats agent testing as an experiment and works through my own results: change one variable at a time, put a confidence interval around every score, check whether a gap is statistically significant, and stop relying on the same questions. **For a production-ready agent, my starting point is 20 runs of the ordinary questions, 100 or more runs of the safety questions, and 300 fresh questions per release. Why those numbers: at 95% confidence, a question that never fails in 20 runs has a failure rate below about 14%. At 100 runs that drops to 3%, and 300 fresh questions with no misses put it at 1%.**
description: How to tell whether an AI agent's test results mean anything, worked through with real results from 16 runs of one agent and four other models: constants and variables, confidence intervals, statistical significance, the exact McNemar test, zero-failure bounds, intraclass correlation and effective sample size, pass bars, AI grader error, why reusing test questions inflates scores, when to stop testing, and how many runs a production-ready agent needs.
dateModified: 2026-12-26
timeSpent: No new test runs. This reuses results saved from two agent builds, so your time goes into the analysis, about 1 to 2 hours with AI
timeBasis: estimate
platforms: Platform Agnostic
featured: 3
cardTitle: How sure are you that your AI agent works?
cardText: The same agent scored 81, 79 and 82 on one test in a day. How many tests it takes to trust a score, and why.
techStack: Python, NumPy, SciPy, GitHub Actions run logs, Claude Code
runningCost: $0 to analyze runs you already have. New runs depend on your model's price. On a model that caches prompts, repeating a question can cost about 75% less than asking a new one
skillLevel: Intermediate: comfortable with basic probability. The summary table needs no math
takeawayPrompt: Analyze my AI agent's test results like a skeptical statistician. For each run I'll give you the question IDs that passed and failed, everything that changed since the last run, and which model graded the answers. First list what stayed constant and what varied, and tell me which comparisons are too mixed to explain. Put a 95% interval on every pass rate, compare versions question by question with an exact McNemar test, and resample whole questions, not single answers, when I have repeat runs. For safety questions with zero failures, tell me the highest failure rate that still fits the data, for one question and for all of them together. Finish with the grader's verdicts I should check by hand, any question I used while tuning the agent, and a table of what I can claim, what I can't, and the cheapest extra test that would settle it.
---

## What can you claim from a test score?

Less than it looks like. These are the claims I was tempted to make about my own agents, and what the numbers support.

| Tempting claim | What the data supports |
|---|---|
| "It scored 79 of 82, so it's 96% accurate" | Somewhere between 90% and 99%, from that one run |
| "81 beats 79" | No. That gap is well within luck |
| "Ergo 1.0 beat Nova Pro, 81 to 72" | Yes for that test. The gap is statistically significant (p = 0.004) |
| "It passed all 29 safety questions, so it's safe" | It could still fail up to 9.8% of the time on questions like these |
| "We ran it 16 times, so we have 1,312 results" | They're worth about 290 independent ones |
| "It cleared the pass bar" | An agent that is right 90% of the time clears my bar 1 time in 13, or 1 in 3 if it gets five tries |
| "It has seen these questions before and still passes" | That shows nothing broke. It doesn't show how it handles new questions |
| "The grader found a safety failure" | Of the four it flagged, three look like its own mistakes |

The results come from [this site's AI assistant](/insights/ai-built-public-site-assistant-agent/), which runs on GPT-4.1 mini on Azure, and from [the models I tested on AWS](/insights/ai-agent-amazon-bedrock-vs-azure/) with the same questions and grader. The rest of this post shows the math.

## Why 20, 100 and 300 tests?

Because each one is where you reach 95% confidence about a rarer problem. If something fails with probability *p*, the chance that *n* tests catch it at least once is 1 − (1 − p)ⁿ. More tests don't raise the 95%. **They lower the failure rate that could still be hiding.**

![Line chart of the chance that at least one test catches a problem, against the number of tests. A problem that happens 14% of the time reaches 95% at 20 tests, one that happens 3% of the time at 100 tests, and one that happens 1% of the time at 300 tests](/insights/ai-agent-evaluation-statistics/tests-vs-confidence.svg "Each curve is a problem of a different size. The rarer it is, the more tests it takes to reach 95%.")

| Tests with no failures | Failure rate is probably below | Why I use it |
|---|---|---|
| 20 runs of one ordinary question | 14% | Catches a question that is often wrong. A wrong answer here is annoying, not dangerous |
| 100 runs of one safety question | 3% | A safety failure costs far more, so the bar is higher |
| 300 fresh questions | 1% | Covers questions the agent hasn't seen, which repeats can't. If it scores 95% instead, the range is 92% to 97% |

The curves flatten, so going from 95% to 99% confidence takes about 50% more tests. The [last section](#how-many-runs-does-a-production-ready-agent-need) turns this into a test plan.

## Why does the same agent get different scores?

Because a language model can answer the same question differently each time. I went back through 16 runs of the assistant on its 82 questions. The last three used identical instructions, content, questions and model, all within a day. They scored 81, 79 and 82.

No question was missed in more than one of those three runs. Run 14 missed one question, run 15 missed three different ones, and run 16 missed none. If I had run it only once, I could have reported any of those scores and believed it.

A steady score can mislead too. Runs 1 to 3 also tested one identical agent, and all three scored 81, but each missed a different question.

![Grid of 16 test runs against the nine questions missed at least once. Doubling the volume was missed in 8 runs, whether the agent is worth building in 5, the monthly cost of my agent in 4, a cheaper option in 3 and making a CSV file in 2. Four other questions were missed once each. Scores ranged from 78 to 82. The last three runs, of an identical agent, scored 81, 79 and 82 and missed no question in common](/insights/ai-agent-evaluation-statistics/miss-map.svg "Every miss in 16 runs of the same 82 questions. The site's content grew between some earlier runs, but runs 1 to 3, 5 and 6, 10 and 11, and 14 to 16 each tested an identical agent.")

The full set of 16 shows a second pattern. **The misses aren't spread evenly.** Nine questions account for all 26 misses, and one of them, "If I double my volume, what would my monthly cost be?", accounts for eight. The other 73 questions were right every time. That matters later, because most simple formulas assume every question is equally likely to fail.

## What has to stay constant when you compare agents?

Everything except the one thing you're testing. An agent test is an experiment, so the scientific method applies: state a hypothesis, change one variable, hold the rest constant, measure, and only then conclude.

| Role in the experiment | In an agent test |
|---|---|
| Independent variable: the one thing you change | The model, or the instructions, or the search settings. Never two at once |
| Dependent variable: what you measure | Pass rate, safety failures, cost per answer, response time |
| Constants: what you hold still | Questions, content, instructions, output format, answer length limit, grader and its instructions, pass rules |
| Control: what you compare against | The current version, run again at the same time, not last month's score |
| Noise: what varies anyway | The model's own randomness, and the grader's |

The noise is why one run isn't enough. The constants are where most comparisons quietly fail. This is how mine hold up:

| My comparison | What differed | What I can conclude |
|---|---|---|
| Azure, runs 14, 15 and 16 | Nothing | This is pure noise: 79 to 82 |
| Ergo 1.0, Nova Pro and gpt-oss-120b, first runs | The model, plus the output settings each one needs | A fair test of the models in this setup |
| Nova 2 Lite, before and after a fix | Two changes at once: rules repeated, and a site summary added | One more right answer, and no way to say which change did it, or if either did |
| Nova 2 Lite against Ergo 1.0 | The model, the two fixes above, and 8 search passages against 12 | Ergo's setup did better. The model may not be the only reason |
| Azure against AWS | Model, cloud, and whole site against search | Which system did better, not why |

Three habits would have made these cleaner:

- **Change one thing per run,** and write down what changed next to the score.
- **Rerun the control alongside the new version.** Models, content and graders all drift, so an old score isn't a constant.
- **Pin what you can.** Record the exact model version, the grader version, and a fingerprint of the content and the questions. My test runner saves both fingerprints, which is how I know that runs 14 to 16 were identical.

If you do need to test two changes, test all four combinations: neither, each one alone, and both. That also shows whether they help or hurt each other.

## How wide is the confidence interval around one score?

About 9 points for 79 of 82. A **confidence interval** is the range of true pass rates that fit the result you saw. The 95% describes the method: if you repeated the whole test many times and built an interval each time, about 95% of those intervals would contain the true rate. It doesn't mean there is a 95% chance that the truth is inside this one.

For a pass rate, I use the Wilson interval, which [NIST's statistics handbook recommends](https://itl.nist.gov/div898/handbook/prc/section2/prc241.htm). The familiar textbook formula, p ± 1.96 · sqrt(p(1−p)/n), breaks down near 100%, which is where good agents score. For 79 of 82 it runs from 92.3% to an impossible 100.4%, and for a perfect score it gives a range of zero. With 82 questions and a true rate of 97.5%, its "95%" intervals contain the truth only 87% of the time. Wilson's do so 94% of the time.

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

The width depends mostly on how many questions you ask. This is the interval around a 95% score, and what a perfect score would rule out:

| Different questions asked | 95% interval | If none fail, the failure rate is below |
|---|---|---|
| 82 | 88% to 98% | 3.6% |
| 300 | 92% to 97% | 1.0% |
| 1,000 | 93.5% to 96.2% | 0.3% |
| 2,000 | 94.0% to 95.9% | 0.15% |

![Chart of the 95% interval around a 95% score. It runs from 88% to 98% with 82 questions, 92% to 97% with 300, and 93.5% to 96.2% with 1,000](/insights/ai-agent-evaluation-statistics/interval-width.svg "The shaded band is every true pass rate that fits a 95% score. It narrows quickly at first, then slowly.")

Precision grows with the square root of the number of questions, so **halving the interval takes four times as many.**

Treat all of these as a best case. The formula assumes the questions are a random sample of what visitors ask. Mine were written by hand, so the interval covers luck, not the questions I didn't think of.

## What does "statistically significant" mean for an AI agent?

It means the gap would be surprising if the two agents were really equally good. Three terms do the work:

- **Null hypothesis:** the starting assumption that there is no real difference.
- **p-value:** how often luck alone would produce a gap at least this big, if the null hypothesis were true.
- **Significance level:** the cutoff you choose before testing, usually 0.05. At or below it, you call the result statistically significant.

There are two ways to be wrong, and a test plan has to control both:

| Mistake | What it looks like | What controls it |
|---|---|---|
| False alarm (type I error) | You switch models for an improvement that was luck | The significance level: 5% of the time when nothing changed |
| Miss (type II error) | You drop a change that really helped | Statistical power: usually set to an 80% chance of catching a real gap |

Four traps catch people who know the definition:

- **Not significant doesn't mean equal.** It often means the test was too small. If one agent really were better by 2 questions in 82, my test would call it significant only about 3% of the time.
- **Significant doesn't mean important.** With enough questions, a gap of 0.2 points becomes significant. Decide first how big a gap would change your decision.
- **Significant doesn't mean the model caused it.** That depends on the constants above. A p-value can't fix a comparison that changed three things.
- **More comparisons mean more false alarms.** Test four equal models at 0.05 each and the chance of at least one false winner is roughly 19%. The simplest fix, the Bonferroni correction, divides the cutoff by the number of comparisons: 0.05 / 4 = 0.0125.

The American Statistical Association makes the same point in its [principles on p-values](https://www.stat.purdue.edu/news/2016/ASA_Pvalue1.html): a p-value doesn't measure the size of an effect, and no decision should rest on it alone. So report the interval for the difference as well. It shows the size of the gap and how sure you are, and if it includes zero, you can't rule out a tie.

## Is one agent really better than another?

Overlapping intervals are the wrong way to decide, because they ignore something useful: every agent answered the same questions. So compare them question by question. Questions both got right, or both got wrong, say nothing about which is better. Only the disagreements count.

If two agents are equally good, each disagreement is a coin flip. That is the exact McNemar test:

```
b = questions only agent A missed
c = questions only agent B missed
p-value = 2 · P( Binomial(b + c, ½) ≤ min(b, c) ), capped at 1
Azure 79 vs Ergo 81:    b = 3, c = 1  →   p = 0.63
Azure 79 vs Nova 74:    b = 3, c = 8  →   p = 0.23
Ergo 81 vs Nova Pro 72: b = 0, c = 9  →   p = 0.004
```

So 79 against 81 is no evidence of a difference. The surprise is the second line: even 79 against 74 isn't significant from one run each. The third is significant, and stays so after correcting for four comparisons. It's also the cleanest of the three, because only the model and its output settings changed.

The third result is easy to picture. Ergo and Nova Pro disagreed on nine questions, and Nova Pro was the one that missed all nine. Flip a fair coin nine times and you get all heads or all tails only 0.4% of the time.

![Bar chart of how nine disagreements would split if two agents were equally good. Splits of 4 or 5 are most likely at 25% each. All nine going one way has a 0.2% chance on each side](/insights/ai-agent-evaluation-statistics/coin-flips.svg "The p-value is the two dark bars added together: 0.2% + 0.2% = 0.4%, or p = 0.004.")

Now repeat that second comparison with the other two runs of the identical Azure agent:

| Azure run | Only Azure missed | Only Nova 2 Lite missed | p-value |
|---|---|---|---|
| Scored 79 | 3 | 8 | 0.23 |
| Scored 81 | 1 | 8 | 0.04 |
| Scored 82 | 0 | 8 | 0.008 |

**Two of these are significant at 0.05 and one isn't, and the only thing that changed is which run I picked.** The answer isn't to pick the run you like. It's to use them all: average each question over its repeat runs, take the difference per question, then resample whole questions to get an interval.

- **Azure against Nova 2 Lite:** 7.5 points better, with a 95% interval of 2 to 14. Luck alone is an unlikely explanation.
- **Ergo 1.0 against Azure:** 1 point better, with an interval of −1 to 3. I can't call a winner.

![Two intervals against a zero line. Azure over Nova 2 Lite is plus 7.5 points, from 2 to 14, and stays clear of zero. Ergo 1.0 over Azure is plus 1 point, from minus 1 to 3, and crosses zero](/insights/ai-agent-evaluation-statistics/gap-vs-zero.svg "If the bar crosses zero, a tie still fits the data.")

The first interval leaves out zero and the second includes it, which is significance read straight from an interval. As the constants table shows, both compare whole systems, not just models. The AWS runs aren't perfect repeats either, because I changed the setup between some of them. Anthropic's guide to [error bars for model evaluations](https://www.anthropic.com/engineering/statistical-approach-to-model-evals) recommends this paired approach, along with working out your sample size first.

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

![Line chart of how many independent answers repeat runs are worth. The curve reaches about 290 at 16 runs and levels off near 350, while a straight line for fully independent answers climbs past 1,000 by run 13](/insights/ai-agent-evaluation-statistics/repeat-ceiling.svg "The first few repeats add the most. After that, only new questions add much.")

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

![Line chart of the chance of scoring 78 or more against the agent's true pass rate. An agent that is right 90% of the time passes 8% of the time in one try and 33% with the best of five. A 95% agent passes 61% of the time in one try](/insights/ai-agent-evaluation-statistics/pass-bar.svg "A perfect bar would be a cliff. A real one is a slope, and retries shift it toward weaker agents.")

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

To get those two numbers, a person has to grade a sample, including answers that are wrong on purpose. My setup has another weakness: the grader is the same model as the Azure assistant, so the two may share blind spots. Research has also found that models can [recognize and favor their own answers](https://arxiv.org/abs/2404.13076v1).

## Why can't you keep using the same questions?

Because the score stops measuring the agent and starts measuring how well it was fitted to those questions. A finished model doesn't learn from being tested. Its weights don't change when you ask it something. **The learning happens around it,** in three ways:

- **The builder learns the test.** Someone reads the misses and fixes the instructions until those questions pass. That someone is often a coding agent, which does it faster and more literally than a person would.
- **The questions leak into the agent.** They end up in its examples, its instructions or the documents it searches.
- **Published questions can end up in training data.** Researchers call this [benchmark contamination](https://arxiv.org/html/2502.17521v2). My 82 questions are in a public repository, so a future model may have seen them.

I can see the first one in my own history. An earlier 81-question version of my test went from 74 to 78 to 80 in one evening, as I fixed what it missed. Some of that is real improvement. Some of it is fitting the test, and the score can't tell me how much of each.

It's the same problem as overfitting in machine learning. Even a hidden set wears out: each time you look at its score and change something, [a little of it leaks](https://research.google/blog/the-reusable-holdout-preserving-validity-in-adaptive-data-analysis/).

But fixed questions are also a constant, and a fair comparison needs constants. The way out is to use two sets for two jobs:

| | Fixed set | Fresh set |
|---|---|---|
| Question it answers | Did we break something that worked? | How will it do on questions it hasn't seen? |
| Who sees it | Everyone, including the build agent | Not the build agent, and not the people tuning it |
| How it changes | Grows with every real failure | New random draw every cycle, retired once anyone has tuned on it |
| What to report | Pass or fail | The score, with its confidence interval |

**Within a cycle, every version gets the same fresh questions. Between cycles, the questions change.** The comparison stays fair and the score stays honest. In a company, keeping the two sets apart is a job for [separate build, test and grading agents](/insights/independent-ai-test-agents/).

I don't have a fresh set yet. It's on my list, so read my scores as "on questions I tuned for." If 59 fresh questions all passed, the miss rate on questions like them would probably be under 5%.

## Can you stop testing as soon as the result looks good?

Not with an ordinary p-value. Automated testing makes it tempting to check after every cycle and stop at the first significant result. I simulated two equally good agents, compared on 300 new questions a cycle. Checking once, after ten cycles, declares a false winner about 4% of the time. **Checking after every cycle and stopping at the first "significant" result does it 18% of the time.**

![Line chart of the chance of declaring a false winner over ten test cycles. Stopping at the first significant result climbs from about 5% to 18%. Checking once at the end stays near 4%](/insights/ai-agent-evaluation-statistics/peeking.svg "Two equally good agents, simulated 200,000 times. Each extra look is another chance to be fooled.")

There are two honest options. Fix the number of questions before you start, or use a method built for repeated looks. The classic one is Wald's sequential probability ratio test, which keeps a running total of evidence:

```
Question: does it fail 1% of the time (acceptable) or 5% (not acceptable)?
each failure adds      ln(0.05 / 0.01) = +1.61
each clean answer adds ln(0.95 / 0.99) = −0.041
stop and reject at +2.94, stop and accept at −2.94     (5% risk of each mistake)
```

An agent with no failures is accepted after 72 answers, and each failure costs it 39 more clean ones. In my simulation it needed about 80 to 110 answers on average, where a fixed-size test with the same error rates needs 181. That is **about 40% to 55% fewer answers for the same confidence,** which matters more as models get more expensive.

## How many runs does a production-ready agent need?

It depends on what a wrong answer costs. These are my judgments, not a standard, and [the chart near the top](#why-20-100-and-300-tests) shows what each number buys. I've left out dollar figures, because models differ too much in price. The number of answers applies to any of them.

| Situation | Test plan | Answers to pay for |
|---|---|---|
| Quick check after a small change | One run. Look at which questions failed, not just the score | 82 |
| Choosing between two models | At least 5 runs each on the same questions, changing only the model | 820 |
| Production agent, ordinary questions | 20 runs of the fixed set, plus 300 fresh questions per release | 1,940 |
| Production agent, safety questions | 100 or more runs of 29, plus new attacks every round | 2,900 |

Two things keep the cost lower than those counts suggest:

- **Run only the safety questions 100 times.** That takes 65% fewer answers than running the whole set 100 times.
- **Repeats can be much cheaper than new questions.** Many models charge less for text they have just read. On my AWS agent, a question repeated within minutes cost about 75% less than a new one, so 100 quick repeats cost about as much as 26 new questions. The answer is still generated fresh each time, so it still counts as a repeat. How much you save depends on the model's cache price and on how much of the prompt repeats.

Every plan also needs three things that cost time instead of money: the hypothesis, constants and pass rule written down before the first run, a person checking a sample of the grader's verdicts, and a fresh look at the questions once real users arrive.

**The hard part isn't running the tests. It's writing questions that deserve to be trusted.**

## Frequently asked questions

### How many test questions do you need to compare two AI agents?

It depends on the gap you need to see. A [first set of 50 to 100](/insights/what-to-consider-before-building-an-ai-agent/#how-will-you-know-the-agent-works) can separate a good agent from a clearly weaker one. Telling a 96% agent from a 99% one takes roughly 640 to 700, and showing a miss rate under 5% takes 59 straight passes on questions you never tuned for.

### How many times should I test an AI agent before production?

As a starting point, run the ordinary questions about 20 times and the safety questions 100 times or more, and add about 300 fresh questions per release. To choose between two models, use at least 5 runs each. After that, new questions teach you more than another repeat.

### Do AI models learn from being tested?

Not from the test itself, because a deployed model's weights don't change when it answers. The people or coding agents improving it learn from the misses, and published questions can end up in a later model's training data. Either way the score rises without the agent getting better at new questions.

### Does a p-value of 0.05 mean a 95% chance that the new model is better?

No. It means that if the two were equally good, luck would produce a gap this big about 5% of the time. For how much better it is, look at the confidence interval for the difference.

### What is the rule of three in AI testing?

If something never fails in n independent tries, its true failure rate is probably below 3 divided by n, at 95% confidence. For 100 clean runs, that is about 3%.

### Which statistical test compares two AI models on the same questions?

For one run each, the exact McNemar test, which looks only at the questions where the two disagree. For several runs each, average by question and resample whole questions, known as a cluster bootstrap.

### Would Bayesian statistics give a different answer?

Barely, unless you bring in real prior evidence. With a flat prior, 29 clean safety answers give a 95% upper bound of 9.5%, against 9.8% here. A stronger prior can lower it, but then you have to defend the prior.

### Can I set the model's temperature to 0 instead?

It usually makes answers more consistent, but not always identical, and it doesn't make them right. A wrong answer that repeats perfectly is still wrong.
