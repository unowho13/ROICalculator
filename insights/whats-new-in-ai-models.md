---
title: What's New in AI Models as of December 28, 2026
slug: whats-new-in-ai-models
topic: AI model updates
order: 1
tldr: No new general-purpose models, price changes or platform changes this week. One new specialty model: GPT-6.2 Cyber (cybersecurity).
description: Weekly update on new AI models, price changes, capability scores and which agent platforms (Copilot Studio, GitHub Copilot, Microsoft Foundry, AWS Bedrock, Vertex AI, Claude and OpenAI APIs) can use each one. As of December 28, 2026.
dateModified: 2026-12-28
timeSpent: About 15 minutes of automated checks each week, plus a few minutes of human review
timeBasis: estimate
platforms: Model updates
techStack: GitHub Actions, Claude API with web search, LiteLLM model price list, Epoch AI Capabilities Index, LMArena, Node.js, Python
runningCost: Under $1 a week in Claude API calls (estimate)
skillLevel: Beginner to read; intermediate to build the weekly automation
takeawayPrompt: Build me a weekly job that tells my team what changed in the AI models we use for [our agents or apps]. Each week, compare the vendors' list prices, a public capability benchmark and a second price source with last week's snapshot, and list new models, price changes, score changes and which of our platforms added or retired each model. For each new model, search the web for independent reviews and summarize the early consensus with a confidence level and links. Only change our own model list when two sources agree, and send everything else to a person for review. Publish the result as one page with the newest week on top.
---

## What's new as of December 28, 2026?

### New models

No new general-purpose models from the tracked vendors this week.

### New specialty models

Models tuned for one field, or for something other than general text such as voice or images.

| Model | Vendor | Specialty | Price per 1M tokens (in / out) | Where you can use it | In the calculator? |
|---|---|---|---|---|---|
| GPT-6.2 Cyber | OpenAI | cybersecurity | $40 / $200 | AWS Bedrock, OpenAI API | Yes, added January 2, 2027 |

### Also added to the calculator

Models that were already on the market and went into the calculator after this edition, for example once an independent benchmark score appeared.

| Model | Vendor | Price per 1M tokens (in / out) | Added |
|---|---|---|---|
| Muse Ember 1.1 | Meta | $0.07 / $0.35 | January 2, 2027 |
| Gemini 3.8 Flash | Google | $1.50 / $7.50 | January 2, 2027 |
| Muse Spark 1.3 | Meta | $1.25 / $4.25 | January 2, 2027 |
| GPT-5.4 Nano | OpenAI | $0.20 / $1.25 | January 2, 2027 |
| GPT-5.5 Pro | OpenAI | $30 / $180 | January 2, 2027 |
| MAI Cyber 1 Flash | Microsoft | $0.60 / $3.50 | January 2, 2027 (specialty: cybersecurity) |
| GPT-6 Luna Healthcare | OpenAI | $0.10 / $0.50 | January 2, 2027 (specialty: healthcare) |
| GPT-6.1 Terra Healthcare | OpenAI | $1 / $5 | January 2, 2027 (specialty: healthcare) |
| GPT-6.2 Sol Healthcare | OpenAI | $2 / $10 | January 2, 2027 (specialty: healthcare) |
| GPT-6.3 Astra Healthcare | OpenAI | $8 / $40 | January 2, 2027 (specialty: healthcare) |
| GPT-6.3 Astra Law | OpenAI | $8 / $40 | January 2, 2027 (specialty: legal) |

### Price changes

No list price changes on the models the calculator uses.

### Capability score changes

- **GPT-6.3 Astra**: first score 174.8.

| Top models by capability score | Score | Price per 1M tokens (in / out) |
|---|---|---|
| GPT-6.3 Astra | 174.8 | $8 / $40 |
| Claude Fable 5.2 | 172.1 | $8 / $40 |
| GPT-6.2 Astra | 171.1 | $8 / $40 |
| Gemini 4 Neon | 170.9 | $3 / $15 |
| Gemini 4 Carbon | 169.6 | $4 / $20 |

### Platform availability changes

No platform added or retired a model the calculator lists.

## Which AI models and capabilities are too specialized for the ROI calculator?

These are worth knowing about, but they are **not in the [AI Agent ROI Calculator](/)**. Joel Hill, who runs this site, decided they are too specialized for a tool meant for most companies. If you'd like one added, [contact Joel](/contact.html).

### GPT-6 Rosalind (OpenAI, life sciences research)

- **What it is:** A reasoning model for biology, drug discovery and translational medicine (turning lab findings into treatments). OpenAI says it uses the same underlying model as GPT-6 Astra, but it refuses fewer legitimate biology questions. Released October 30, 2026.
- **How it can be used:** Synthesizing evidence from papers and biology data, analyzing DNA sequencing data, choosing drug targets, comparing candidate molecules, and planning lab experiments.
- **Who can use it:** Approved organizations only. OpenAI reviews each applicant's use, security and governance first.
- **In the ROI calculator?** No, Joel considers it too specialized.
- **Sources:** [GPT-Rosalind-6 system card addendum (OpenAI)](https://deploymentsafety.openai.com/gpt-rosalind-6), [GPT-Rosalind overview (OpenAI)](https://openai.com/gpt-rosalind/)

## How is this update put together?

Every Monday, the site's automated checks read each vendor's public pricing page, a second, open-source price list ([LiteLLM's model price list](https://github.com/BerriAI/litellm/blob/main/model_prices_and_context_window.json)) and two public benchmarks: the [Epoch AI Capabilities Index](https://epoch.ai/benchmarks/eci) and [LMArena](https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset). The second price list catches new models and platform changes that a vendor page doesn't show in a form a script can read. A model is added to a platform in the [AI Agent ROI Calculator](/) only when that platform's list price matches; anything else goes to a person. Claude then searches the web for independent reviews of each new model, and a person reads the draft before it is published. The same checks keep the calculator's prices current, as described in [Building a website with Claude](/insights/building-a-website-with-claude/).

> Prices are public list prices in US dollars per million tokens, before discounts, batch pricing, enterprise agreements, government or nonprofit rates, and taxes. Consensus notes are early and can change quickly; each one carries a confidence level.

## What changed in earlier weeks?

### As of December 23, 2026

5 new models from the vendors this site tracks: MAI Code 1.1 Flash, Gemini Helium, Muse Ember 1.1, Claude Opus 5.6, Claude Sonnet 5.6.

**New models**

| Model | Vendor | Price per 1M tokens (in / out) | Where you can use it | In the calculator? |
|---|---|---|---|---|
| MAI Code 1.1 Flash | Microsoft | $0.20 / $1.20 | Microsoft Foundry | No: GitHub Copilot retired it on December 18, and Microsoft Foundry retires it on February 9, 2027 |
| Gemini Helium | Google | $1.50 / $7.50 | GitHub Copilot, Gemini API / Vertex AI | Yes, added December 23, 2026 |
| Muse Ember 1.1 | Meta | $0.07 / $0.35 | Gemini API / Vertex AI | Yes, added January 2, 2027 |
| Claude Opus 5.6 | Anthropic | $4 / $20 | Microsoft Foundry, GitHub Copilot, Claude API, AWS Bedrock, Gemini API / Vertex AI | Yes, added December 23, 2026 |
| Claude Sonnet 5.6 | Anthropic | $2 / $10 | Microsoft Foundry, GitHub Copilot, Claude API, AWS Bedrock, Gemini API / Vertex AI | Yes, added December 23, 2026 |

**MAI Code 1.1 Flash.** A cheap, fast coding model for everyday developer work, including code generation, refactoring, and agentic tool use. Released August 2026 (sources say August 11 or 12). Early consensus (confidence: Low): Most coverage repeats Microsoft's own benchmarks. Independent input is thin. One user said they would still review everything carefully. [GitHub Copilot retired it on December 18](https://github.blog/changelog/2026-11-17-upcoming-deprecation-of-mai-code-1-1-flash-in-december) in favor of MAI Code 2 Flash.

**Gemini Helium.** High-volume coding, document analysis, mixed-length video processing, and parallel subagent workflows. Released December 18, 2026. Early consensus (confidence: Medium): Reviews are mixed. Every and DataCamp see a capable, practical budget upgrade. A Bilibili tester found it regresses on several tasks versus Gemini Hydrogen.

**Muse Ember 1.1.** An efficient multilingual reasoning model for high-volume agent tasks like tool calls, routing, extraction, and long documents. Released December 8, 2026. Early consensus (confidence: Low): Most coverage repeats Meta's figures. Kodus ranked Ember third of 16 models for code review, citing low cost but 56.3% precision. That test may not be version 1.1.

**Claude Opus 5.6.** Built for long-running agentic coding and knowledge work. Released December 21, 2026. Early consensus (confidence: Medium): Testers find it very capable but sometimes frustrating, citing hallucinations, slow replies, and permission requests. CodeRabbit found it caught 73.0% of known issues at Low.

**Claude Sonnet 5.6.** Built for well-scoped coding, agent, and enterprise workloads. Released December 21, 2026. Early consensus (confidence: Low): There are almost no Sonnet-focused reviews. CodeRabbit recommends it at Low or Medium as the default for code generation.

Claude Opus 5.6, Claude Sonnet 5.6 and Gemini Helium are now in the calculator, along with GPT-6.3 Astra from the previous edition.

**Also added to the calculator**

Models that were already on the market and went into the calculator after this edition, for example once an independent benchmark score appeared.

| Model | Vendor | Price per 1M tokens (in / out) | Added |
|---|---|---|---|
| GPT-6.3 Astra | OpenAI | $8 / $40 | December 23, 2026 |

**Price changes**

No list price changes on the models the calculator uses.

**Capability score changes**

- **GPT-6 Astra**: 168.5 → 169.4.
- **Gemini 4 Carbon**: 168.4 → 169.6.
- **GPT-6.2 Sol**: 167.6 → 169.4.
- **GPT-6.1 Terra**: 166.8 → 167.5.
- **Amazon Ergo 1.0**: 157.8 → 157.2.

| Top models by capability score | Score | Price per 1M tokens (in / out) |
|---|---|---|
| Claude Fable 5.2 | 172.1 | $8 / $40 |
| GPT-6.2 Astra | 171.1 | $8 / $40 |
| Gemini 4 Neon | 170.9 | $3 / $15 |
| Gemini 4 Carbon | 169.6 | $4 / $20 |
| GPT-6 Astra | 169.4 | $10 / $50 |

**Platform availability changes**

No platform added or retired a model the calculator lists.

### As of December 15, 2026

1 new model from the vendors this site tracks: GPT-6.3 Astra.

**New models**

| Model | Vendor | Price per 1M tokens (in / out) | Where you can use it | In the calculator? |
|---|---|---|---|---|
| GPT-6.3 Astra | OpenAI | $8 / $40 | AWS Bedrock, OpenAI API | Yes, added December 23, 2026 |

**GPT-6.3 Astra.** Reasoning model for complex coding, visual design, and research. It is the first in its line to take sound and video input directly. Released 2026-12-11. Early consensus (confidence: Medium): Reviewers see a solid step up from GPT-6.2 Astra. It is a more diligent coder and better value, but not a leap in raw intelligence. Claude Fable still leads on the hardest work. Critics say it is a poor product strategist and its persistent mode can overwork simple requests.

GPT-6.3 Astra was added to the calculator on December 23.

**Price changes**

No list price changes on the models the calculator uses.

**Capability score changes**

- **Claude Fable 5.2**: 172.9 → 172.3.
- **Gemini 4 Neon**: first score 170.8.
- **Gemini 4 Hydrogen**: first score 166.1.
- **Gemini 4 Carbon**: first score 168.4.
- **GPT-6.2 Astra**: 171.4 → 170.8.
- **GPT-6.2 Sol**: 168.1 → 167.6.
- **Amazon Ergo 1.0**: first score 157.8.

| Top models by capability score | Score | Price per 1M tokens (in / out) |
|---|---|---|
| Claude Fable 5.2 | 172.3 | $8 / $40 |
| GPT-6.2 Astra | 170.8 | $8 / $40 |
| Gemini 4 Neon | 170.8 | $3 / $15 |
| GPT-6 Astra | 168.5 | $10 / $50 |
| Gemini 4 Carbon | 168.4 | $4 / $20 |

**Platform availability changes**

No platform added or retired a model the calculator lists.

**Copilot Studio.** No model additions or retirements were confirmed this week; GPT Chat Latest (Oct 2026) is scheduled to retire on December 23, 2026, with no extension available.

### As of December 9, 2026

First weekly edition. Google's Gemini 4 family (Neon, Hydrogen and Carbon) and Amazon's open-weight Ergo 1.0 are now in the calculator, and Google doubled Gemini 4 Carbon and Argon to $4 / $20 per million tokens on December 1. A platform audit found 25 places where a model the calculator lists was already offered on another tracked platform: Claude Fable 5.2 and OpenAI's GPT-6 family are now on Microsoft Foundry, AWS Bedrock and GitHub Copilot, and three older models have left GitHub Copilot.

**New models**

This first edition catches up on models released since the calculator's model list was set that were missing from it.

| Model | Vendor | Released | Price per 1M tokens (in / out) | Where you can use it | In the calculator |
|---|---|---|---|---|---|
| Gemini 4 Neon | Google | Nov 18 | $3 / $15 | Gemini API (paid tier only), Vertex AI (verified enterprise customers), GitHub Copilot | Added |
| Gemini 4 Hydrogen | Google | Nov 12 | $1.50 / $7.50 | Gemini API (also free tier), Vertex AI, GitHub Copilot | Added |
| Gemini 4 Carbon | Google | Fall 2026 | $4 / $20 | Gemini API, Vertex AI, GitHub Copilot | Added |
| Amazon Ergo 1.0 | Amazon | Dec 1 | $1 / $3 | AWS Bedrock (cross-region only; open weights on Hugging Face) | Added |
| Gemini 4 Live | Google | Dec 2 | $0.75 / $4.50 for text; audio billed per minute | Gemini API | Not yet: voice prices are checked by hand, and this one hasn't been |

**Gemini 4 Neon.** Google's frontier-class model for complex coding and knowledge work at a mid-tier price, with a 1 million token context window. Google reports it ahead of Claude Opus 5.5 and GPT-6.2 Sol on the Artificial Analysis Intelligence Index, but [Digital Trends notes](https://digitaltrends.com/computing/google-says-gemini-4-neon-can-hang-with-claude-opus-5-5-and-gpt-6-2-sol-for-less) those are Google's own numbers. Early consensus (confidence: Medium): in [Bito's coding tests](https://bito.ai/blog/gemini-4-neon-vs-carbon-hydrogen/) it matched Gemini 4 Carbon's accuracy at under half the cost and time, but trailed Claude Opus 5.5. [AI for Mortals](https://www.aiformortals.co/blog/best-gemini-model-neon-hydrogen-carbon) found it the most accurate Gemini 4 model on spreadsheets and figures, and also the slowest and most expensive of the three.

**Gemini 4 Hydrogen.** Google's volume model for everyday coding and agent work, and the only Gemini 4 model with a free tier. Early consensus (confidence: Medium): reviewers call it the fastest of the family by a wide margin and close to Neon on everyday tasks at medium or high thinking, with occasional numeric slips at low thinking. It scored about 2 points below Neon in Bito's coding tests at about 60% of the cost.

**Gemini 4 Carbon.** Google's top-tier model for long, hard, multi-step coding and research. Its introductory $2 / $10 price ended on November 30. Early consensus (confidence: Medium): it scored highest of the three in Bito's tests, but at more than twice Neon's cost and slower than Claude Opus 5.5. In AI for Mortals' office tests it missed totals on a spreadsheet task. For most work, reviewers point to Neon instead.

**Amazon Ergo 1.0.** Amazon's open-weight coding and agent model, a mixture-of-experts model with 1.1 trillion parameters (55 billion active) and a 1 million token context window. On Bedrock it runs only through cross-region routing; US-only routing costs 10% more. Early consensus (confidence: Medium): [reviewers](https://www.eesel.ai/blog/amazon-ergo-review) like the speed, the price, the usable commercial license and Bedrock's zero data retention. They note it is text-only and always reasons, so it uses more output tokens per task than most models, and that its best scores come from Amazon's own tests: [Kimi K3.1 Pro wins three of the four public coding benchmarks](https://letsdatascience.com/blog/amazon-ergo-wins-own-coding-tests-kimi-wins-public-ones).

Also released, but outside the vendors and platforms this site tracks: MiniMax M4 and Qwen4 35B A3B (December 3 and 4). Meta listed Muse Ember 1.1 on December 8 with no price yet.

**Price changes**

- **Gemini 4 Argon**: input $2 → $4, output $10 → $20 per 1M tokens on December 1 ([Tech Times](https://www.techtimes.com/articles/331799/20261130/google-gemini-api-price-increase-tuesday-puts-gemini-4-argon-carbons-4-20-neon-costs-25-less.htm)). Argon is being retired: Gemini API requests route to Gemini 4 Carbon from December 15, and GitHub Copilot drops it on December 14. Not in the calculator.
- **Gemini 4 Carbon**: the introductory $2 / $10 price ended on November 30; it is now $4 / $20. Added to the calculator at the new price.
- **Coming up**: Gemini 3.8 Flash is set to rise from $0.75 / $3.75 to $1.50 / $7.50 on January 1, 2027, per one report (confidence: Medium). GitHub Copilot retires it on December 14.
- No price changed on models the calculator already listed. The December 8 check confirmed all of them.

**Capability score changes**

No meaningful changes in the [Epoch Capabilities Index](https://epoch.ai/benchmarks/eci) since the previous check, and LMArena ratings moved by less than 1%. LMArena now scores Amazon Nova Pro and Nova Micro on its text board. Scores for the Gemini 4 models and Ergo appear in the calculator's comparison chart after the next benchmark refresh; until then the calculator ranks them with the vendor's own tier.

| Top models by capability score | Score | Price per 1M tokens (in / out) |
|---|---|---|
| Claude Fable 5.2 | 172.9 | $8 / $40 |
| GPT-6.2 Astra | 171.4 | $8 / $40 |
| GPT-6 Astra | 168.9 | $10 / $50 |
| Claude Opus 5.5 | 168.3 | $4 / $20 |
| GPT-6.2 Sol | 168.1 | $2 / $10 |

GPT-6.2 Sol scores within a point of Claude Opus 5.5 at half the price, and GPT-6.1 Terra (167.1, $1 / $5) is close behind.

**Platform availability changes**

The calculator showed several models on fewer platforms than actually offer them. Each change below was confirmed in the [GitHub Copilot supported models list](https://docs.github.com/en/copilot/reference/ai-models/supported-models) or the vendor model catalogs, and the platform's list price matches the calculator's.

| Model | Now available on | Retired from |
|---|---|---|
| Claude Fable 5.2 | Microsoft Foundry, GitHub Copilot, AWS Bedrock, Vertex AI | None |
| Claude Opus 5.5 | Vertex AI | None |
| Claude Sonnet 5.5 | Vertex AI | None |
| Claude Haiku 5.5 | GitHub Copilot, Vertex AI | None |
| GPT-6.2 Astra | Microsoft Foundry, GitHub Copilot, AWS Bedrock | None |
| GPT-6.2 Sol | Microsoft Foundry, GitHub Copilot, AWS Bedrock | None |
| GPT-6.1 Terra | Microsoft Foundry, GitHub Copilot, AWS Bedrock | None |
| GPT-6 Luna | Microsoft Foundry, GitHub Copilot, AWS Bedrock | None |
| GPT-6 Astra | AWS Bedrock, OpenAI API | None |
| GPT-5.6 Terra | AWS Bedrock, OpenAI API | GitHub Copilot (Nov 16) |
| GPT-5.4 mini | OpenAI API | GitHub Copilot (Oct 19) |
| Gemini 3.5 Flash | None | GitHub Copilot (Oct 2) |

GPT-5.6 Sol is also on OpenAI's API and AWS Bedrock, but at $5 / $30 rather than the $4 / $20 that GitHub Copilot and Azure charge, so the calculator keeps it on GitHub Copilot and Microsoft Foundry only.

**Copilot Studio.** Copilot Studio bills in credits, so the model doesn't change the calculator's estimate. Its [model list](https://learn.microsoft.com/microsoft-copilot-studio/authoring-select-agent-model) now offers GPT-6 Luna (quick response and think deeper) as generally available, and GPT Chat Latest (November 2026) is the default. Claude Opus 4.8 is the newest Claude model there. Claude Sonnet 4.6 retires on January 15, 2027, with GPT-6 Luna Think deeper as its replacement.

## Frequently asked questions

### How often is this page updated?

Every week, after the Monday price and benchmark checks. The newest week is at the top and earlier weeks are below it.

### Which platforms does the update cover?

Microsoft Copilot Studio, GitHub Copilot, Microsoft Foundry, AWS Bedrock, Google's Gemini API and Vertex AI, the Claude API and the OpenAI API: the same platforms as the [AI Agent ROI Calculator](/).

### Why isn't every new model added to the calculator?

Some models are previews, have no independent benchmark score yet, or aren't priced on the platforms the calculator covers. Others are too specialized for most companies; those are listed above with what they do and where to read more. If you'd like one added, [contact Joel](/contact.html).

### Where do the capability scores come from?

From the Epoch AI Capabilities Index, a public benchmark published under CC BY 4.0. Scores are updated weekly and help the calculator recommend the cheapest model that is capable enough, whatever the vendor calls its tiers.

### Are the consensus summaries reliable?

They are an early read of independent reviews, not a verdict. Each carries a confidence level, and Low means only vendor claims or very few independent tests were available. Test a model on your own tasks before switching.
