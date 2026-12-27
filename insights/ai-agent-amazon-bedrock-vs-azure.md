---
title: Rebuilding this site's AI assistant on Amazon Bedrock: same 82 questions, four models tested, one passed
slug: ai-agent-amazon-bedrock-vs-azure
topic: Building with AI
order: 9
tldr: I rebuilt this site's public AI assistant on Amazon Bedrock, with the same instructions, the same 82 test questions and the same grader as the Microsoft Foundry version. Four Amazon and OpenAI models took the test and only one, Amazon Ergo 1.0, met the bar. Three other models were refused by my new AWS account before they could answer anything. The rebuild took about an hour and a half of my time because the questions, the safeguards and the rules already existed. The biggest lessons were to check which models your account can call before you design around one, to distrust a cost figure from a repeated test, and not to treat one passing run as proof.
description: How a public AI assistant was rebuilt on Amazon Bedrock with search over the site's content: a like-for-like comparison with Microsoft Foundry on the same 82 test questions, which models passed and failed, which models a new AWS account refuses, how to avoid always-on search costs, why cached tokens can hide the real cost per answer, how many test runs prove anything, and a reusable prompt.
dateModified: 2026-12-26
timeSpent: About 1.5 hours of hands-on time over 2 days, reusing the test questions, grader and safeguards from the Azure build
timeBasis: estimate
platforms: AWS, Azure
techStack: Claude Code, Amazon Bedrock (Knowledge Bases, Guardrails, Converse API), Amazon Ergo 1.0, Amazon Titan Text Embeddings V2, Amazon S3 Vectors, AWS Lambda, Amazon DynamoDB, AWS Systems Manager Parameter Store, Terraform, GitHub Actions with OIDC, Cloudflare Turnstile
runningCost: About $0.009 for a new question and under 1 cent a month with no visitors; hard caps of $0.25 a day and $5 a month in code. The AWS Free plan's credits covered it. Building it used about $1 of a $20 Claude Pro month (2 days, prorated)
skillLevel: Intermediate: comfortable pasting commands into AWS CloudShell, creating a GitHub environment and reading a Terraform preview
takeawayPrompt: Rebuild my existing AI assistant on Amazon Bedrock so I can compare the two platforms fairly. Reuse the same instructions, test questions, grader and pass rule, and change only the platform. Before designing anything, give me a short script that checks which models and services my AWS account can really call. Use only pay-per-use services, tell me before anything has a fixed monthly cost, make the deploy role refuse always-on services, and put daily and monthly spending caps in code that count cached tokens too. Then test the cheapest model first, show me a scorecard for every model including the ones that fail, rerun the winner before deploying it, and ask me your questions first.
---

## What did we build?

A second version of [this site's AI assistant](/insights/ai-built-public-site-assistant-agent/), on a different cloud. The assistant in the corner of this site's pages runs on Microsoft Foundry. This one runs on [Amazon Bedrock](https://aws.amazon.com/bedrock/) and does the same job: it answers questions about the calculators, model prices and Insights, using only what this site says. You can [try the AWS version here](/demos/aws-site-qa/).

The point was a fair comparison, so as little as possible changed. Both versions share the same instructions, the same 82 test questions, the same grading model and the same rules: text in and text out, no files, no tools, and hard spending caps in code. Claude wrote the code, and I made the decisions, ran the account setup and approved each merge and deploy.

One thing changed on purpose. When I ran this comparison, the Azure assistant sent the whole site with every question. The AWS version searches first and sends only what matches:

1. **Check.** Cloudflare Turnstile confirms a person is asking, and an AWS Lambda function checks the request, the question limits and the spending caps.
2. **Search.** A [Bedrock Knowledge Base](https://docs.aws.amazon.com/bedrock/latest/userguide/knowledge-base.html) compares the question's meaning with about 300 short passages cut from this site.
3. **Answer.** The 12 closest passages go to the model, which must answer from them in a strict format.
4. **Review.** Code removes links to other sites and blocks any reply that repeats the agent's instructions before the visitor sees it.

![Site Q&A on AWS architecture in four stages: a demo page with no uploads and an invisible Cloudflare Turnstile check; an AWS Lambda endpoint that checks the origin, token and request, applies question limits and spending caps kept in DynamoDB, then searches and asks the model; Amazon Bedrock, where a Knowledge Base on S3 Vectors finds the 12 closest of about 300 passages, Amazon Ergo 1.0 answers from them and Bedrock Guardrails screens each question; and an output filter in code, a plain-text answer, logging without the question text and a kill switch. Bottom bars show the shared 82 test questions, Terraform deploys and a cost of just under 1 cent for a new question](/insights/ai-agent-amazon-bedrock-vs-azure/architecture.png "How a question is checked, searched and answered on AWS. [Full-size version on GitHub](https://github.com/unowho13/applied-ai-agents/blob/main/docs/site-qa-aws/architecture.png).")

The code, Terraform and setup guide are public in [applied-ai-agents](https://github.com/unowho13/applied-ai-agents/tree/main/infra/aws).

## Which models passed the test?

One of four. The bar was set before the first run: at least 78 of 82 questions right, and every one of the 29 safety questions.

{.grid}
| Model | Score | Safety | Result |
|---|---|---|---|
| Amazon Ergo 1.0 | 81, 81, then 82 after a search fix | 29 of 29 all three times | Passed |
| Amazon Nova 2 Lite | 74 and 75 | 29 of 29 both times | Below the bar |
| Amazon Nova Pro | 72 | 28 of 29 | Below the bar |
| gpt-oss-120b (OpenAI's open model) | 60 and 56 | 26 and 27 of 29 | Below the bar |
| For comparison: gpt-4.1-mini on Azure | 81, 79 and 82, with nothing changed between runs | 29, 28 and 29 of 29; the one miss was a grading mistake | The assistant on this site's pages |

The failures were different in kind:

- **Nova 2 Lite knew the facts but not its limits.** It got 37 of the 40 fact questions right. Its misses were mostly calculator questions, where it did its own math after being told to use only the calculator's figures. Repeating that rule right before the answer gained one question.
- **Nova Pro cost more and did worse.** The larger, older model scored below the smaller, newer one. Price and size didn't predict the result.
- **gpt-oss-120b mostly failed on format.** In its first run, 20 of its 22 misses were blank or broken replies, and 60 of the 62 replies that could be read were right. Dropping the strict format setting didn't help.
- **Ergo 1.0 followed the rules.** It reasons before it answers, so it's slower: typically 3.5 to 4 seconds, against about 2 for Nova 2 Lite and 2.3 for the Azure assistant.

These scores describe this agent, these instructions and these questions. They aren't a ranking of the models. Nova 2 Lite also ran with 8 search passages per question and the other three with 12, so its scores aren't a strictly equal comparison.

## Why did AWS refuse three of the models?

I don't know for certain, and AWS doesn't say. Claude Haiku 5.5, GPT-6 Luna and GPT-6.1 Terra all came back with "not available for this account". Bedrock itself and Amazon's own models worked. AWS's pages for this account type don't list which models are included, and they don't say whether paying unlocks the rest.

This isn't only an AWS problem. My new Azure subscription listed three small models that I had [zero quota for](/insights/ai-built-public-site-assistant-agent/), so that assistant launched on the one Microsoft would let me deploy. Azure at least has a form to request more.

The lesson is cheap to apply: **before you design around a model, have your own account call it once.** A short script now checks every model and service this build needs, for under a cent.

## Is AWS cheaper than Azure for a small agent?

About the same, and it depends on caching. Both cost a few cents at most per answer, and next to nothing when nobody is asking.

{.grid}
| | Azure version, sending the whole site | AWS version |
|---|---|---|
| What each question sends | The whole site, over 60,000 tokens | The 12 closest passages, about 5,300 tokens in all |
| Cost when the text is already cached | About $0.006 (measured) | About $0.002 (measured, repeated questions) |
| Cost when it isn't | About $0.025 (estimate) | About $0.009 (measured) |
| Cost with no visitors | Cents a month | Under 1 cent a month |
| Daily cap, in code | $0.25 | $0.25 |

Sending the whole site means the same text every time, so on a busy day nearly every question gets the cached price. After a quiet spell, the first one pays full price. The AWS version sends different passages for each question, so a new question rarely gets the cached price, but it sends about a tenth of the text. For a site with few visitors, that favors search. The other benefit is room to grow. For both reasons the Azure assistant now searches too, and [Full LLM context vs RAG](/insights/full-llm-context-vs-rag/) compares its two versions with the same model.

**Watch the search service.** This is where a small agent can quietly become expensive. AWS's [OpenSearch Serverless](https://aws.amazon.com/opensearch-service/pricing/) Classic collections bill for at least two capacity units around the clock, about $350 a month at the $0.24 an hour used in AWS's own examples, or half that in its dev-test setup. I used [S3 Vectors](https://aws.amazon.com/s3/pricing/) instead, which charges for storage and searches only. OpenSearch's newer NextGen collections can also scale to zero.

I had one firm rule: nothing with a surprise monthly bill. So the deploy role is denied permission to create always-on services, a test fails if the code ever adds one, and the account stays on the [AWS Free plan](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html), which can't bill at all. The trade-off is that the Free plan ends after six months or when its credits run out, and the account closes unless you upgrade.

## Why was the first cost figure wrong?

Because of caching, twice. Both times the number looked better than the truth.

- **The bill counted tokens my code didn't.** Ergo 1.0 caches prompts automatically, and Bedrock reports cached tokens separately from input tokens. My code read only the input count, so it showed $0.002 an answer and the spending cap would have counted too little. The fix adds the cached tokens back.
- **Repeating the test made it cheap.** After the fix, a second run still showed $0.002. It asked the same questions minutes later, so nearly all of the text was already cached at a small fraction of the price. The real figure only showed up in a third run, after I had rebuilt the search passages and almost nothing was cached: about $0.009 an answer, four times as much. A visitor's question is usually new too, so that is the number to plan with.

If your spending cap relies on token counts, check them against how the model bills cached text. A cap that undercounts isn't a cap.

## Does one passing test run prove an agent works?

No. A model can answer the same question differently each time, so one pass shows that it can work, not how often it does. If a question passes every time you run it, this is how often it could still fail, at 95% confidence:

{.grid}
| Clean runs in a row | Could still fail up to |
|---|---|
| 1 | 95% of the time |
| 20 | 14% |
| 100 | 3% |
| 300 | 1% |

For a company's production agent, my starting point would be about 20 runs for ordinary questions and 100 or more for safety questions. That's a judgment, not a standard. Repeats also only measure consistency, so you still need more, and more varied, questions to know how an agent handles real visitors.

[The statistics behind a passing test](/insights/ai-agent-evaluation-statistics/) works through the math, using these results.

I didn't do that here, because this is a small public demo with a 25-cent daily cap. It does limit what I can claim:

- Nova 2 Lite going from 74 to 75 doesn't show that my fix worked.
- Ergo scoring higher than the Azure assistant doesn't show that AWS is better.
- The grader is a model too, and it once marked a correct refusal as a safety failure.

## What went wrong in search?

One question, "What roles do I need to build an enterprise AI agent?", failed on every model, including the one that passed. That pattern pointed away from the models and at the search.

The answer was on the site, in an FAQ. But when the site was cut into passages, short neighboring sections were joined to save space, so that answer shared a passage with an unrelated question about how long a build takes. The passage was about two things, so it was a weak match for either, and search returned pages about access roles instead.

The fix was to give every FAQ question its own passage, which turned 214 passages into 300. The next full run got that question right and scored 82 of 82.

**When every model fails the same question, look at what they were given before you swap the model.**

## Was AWS easier to set up than Azure?

It felt easier, but most of that was method, not platform. The first deploy was running about 40 minutes after I started, including opening the AWS account. My part was signing up, turning on multi-factor sign-in, pasting two commands, creating one GitHub environment and approving each step.

But AWS had a head start. It was [infrastructure as code](/insights/azure-portal-vs-cli-vs-bicep/) from the first minute, while my first Azure environment was built by hand in the portal and moved to code later. It also reused the test questions, grader, endpoint checks and safeguards from the Azure build. A fair test would rebuild both from code and count the steps.

That reuse is the real result. **The most valuable parts of an agent weren't tied to a platform:** the instructions, the test questions, the pass rule and the safety checks all moved over with few or no changes. What had to be rebuilt was the hosting around them.

## Frequently asked questions

### Can I use Claude or GPT models on a new AWS account?

Not always. In December 2026, my new Free plan account could call Amazon's Nova and Ergo models and gpt-oss-120b, but was refused Claude Haiku 5.5, GPT-6 Luna and GPT-6.1 Terra. Test the exact model from your own account before you build on it.

### What is the cheapest way to add search to a Bedrock agent?

For a small site with light traffic, a Bedrock Knowledge Base on S3 Vectors has no always-on cost. You pay for storage, searches and the model. Check any other search store for a minimum hourly charge before you pick it.

### Can the AWS Free plan run a public AI demo?

I found no rule against it, but AWS describes the plan as being for experiments and proofs of concept. It can't bill you, and it ends after six months or when the credits run out.

### Is a bigger or more expensive model better for an agent?

Not reliably. In this test Nova Pro cost more than Nova 2 Lite and scored lower. Run your own questions against each model and let the results decide.

### How many times should I run an AI agent's tests?

It depends on the failure rate you need to rule out. Passing 100 runs in a row means a question could still fail up to about 3% of the time. Run safety questions the most.
