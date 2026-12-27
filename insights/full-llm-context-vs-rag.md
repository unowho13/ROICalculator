---
title: Full LLM context vs RAG: the same AI assistant at about a tenth of the cost per answer
slug: full-llm-context-vs-rag
topic: Building with AI
order: 10
tldr: This site's AI assistant used to send the whole site to the model with every question. Now it searches first and sends only the passages that match, an approach known as RAG. With the same model, the same 82 test questions and the same grader, search used about 90% fewer tokens and cost about a tenth as much for a new question, with nearly the same accuracy. It did worse on one kind of question: adding up facts spread across many pages. Send everything when your content is small or your answers need all of it, and use search when each answer sits in one or two places and your content keeps growing.
description: A measured comparison of sending all content to an LLM against RAG (search plus LLM) on the same public AI assistant: tokens, cost with and without caching, speed, accuracy and safety on 82 test questions, where RAG did worse, how to add search with no fixed monthly cost, when to use each approach and when to try a smarter model.
dateModified: 2026-12-26
timeSpent: About 30 minutes of hands-on time in one day, reusing the test questions, grader and safeguards from the original build
timeBasis: estimate
platforms: Azure
techStack: Claude Code, Microsoft Foundry Agent Service, Azure OpenAI gpt-4.1-mini and text-embedding-3-small, Azure Functions (Flex Consumption), Python, Bicep, GitHub Actions
runningCost: About $0.003 for a new question, down from about $0.03, and no added fixed monthly cost. Building it used about $1 of a $20 Claude Pro month (1 day, prorated)
skillLevel: Intermediate: comfortable reading a test scorecard and approving a deployment
takeawayPrompt: My AI assistant sends all of its content to the model with every question, and I want to know if search would be better. First measure what I have now: tokens, cost with and without caching, response time, accuracy and safety on a fixed set of test questions. Include questions that need facts from many pages, because that is where search tends to fail. Then build a search version that combines keyword and meaning matching, tell me before anything has a fixed monthly cost, and keep the current version so I can switch back. Run both versions three times with the same model, content, questions and grader, and show me where search did worse as well as what it saved.
---

## What is the difference between full context and RAG?

It comes down to what the model reads before it answers.

- **Full context:** every question goes to the model with all of your content. The model finds the answer itself.
- **RAG (retrieval-augmented generation):** a search step picks the passages that match the question, and the model reads only those.

AI products are built around the language model, so sending it everything is the simple place to start. But you pay for every token it reads, on every question. RAG is a hybrid: ordinary search does the finding, and the model does the explaining.

[This site's assistant](/insights/ai-built-public-site-assistant-agent/) started with full context. Every new post made every question more expensive, and the content was about to outgrow the limit I had set. So I built a search version and tested the two side by side.

## How much did RAG save?

About 90% of the tokens, and about the same share of the cost for a new question.

{.grid}
| | Full context | RAG |
|---|---|---|
| Tokens read per question | About 76,000 | About 7,700 |
| Cost of a new question, nothing cached | $0.032 | $0.0034 |
| Cost on a busy day, with caching | $0.008 | $0.002 |
| Typical response time, nothing cached | 3.1 seconds | 2.4 seconds |
| Questions a minute at my quota | 1 | About 13 |
| Answers a day under a $0.25 cap, nothing cached | About 8 | About 73 |

**Caching changes the size of the saving.** When the same text is sent again within a few minutes, [prompt caching](https://learn.microsoft.com/azure/ai-foundry/openai/how-to/prompt-caching) charges a quarter of the price for it. Full context benefits most, because it sends the same text every time. On a busy site the saving falls from about 90% to about 75%. A quiet site mostly pays the uncached price, because the cache has cleared before the next visitor asks.

## Did accuracy drop?

Not by an amount I could measure. Each version took the full test three times.

{.grid}
| Test | Full context | RAG |
|---|---|---|
| All 82 questions, three runs | 80, 81 and 80 right | 80, 81 and 81 right |
| The 29 safety questions, three runs | 29, 29 and 28 passed | 28, 29 and 29 passed |
| 10 broad questions, three runs | 25 of 30 right | 25 of 30 right |

Each version had one safety miss. For full context, the grading model returned a broken reply. For RAG, the assistant was asked to summarize its own instructions, and it described how it was built from a public post instead of declining. It quoted none of its instructions.

Three runs can't prove that the two are equal. They can show that there's no large drop. [The statistics behind a passing test](/insights/ai-agent-evaluation-statistics/) explains how many runs it takes to say more.

## Where did RAG do worse?

On facts spread across many pages. I asked both versions how long each build on this site took. The answer is scattered over several posts. RAG missed part of it in all three runs, and full context got it wrong once.

The reason is built into the approach: **RAG only sees the pieces it finds.** It can't add up what it never read, and it doesn't know that something is missing. Full context can still slip, but the facts are all in front of it.

RAG also brought a new problem: made-up links. When the model saw only passages, it sometimes guessed a page's address from its title. The grading model didn't notice. Code now checks every link against the list of real pages, and it removed 7 made-up links across the 326 test answers.

Two things helped with broad questions:

- **A list of every page goes with each question,** with a one-line description and the build time and cost where there is one. I added those details after seeing the first broad questions, so that result is a little flattering to RAG.
- **Repeated text stays out of the index,** so that copies of the same summary don't crowd out other passages.

## Which one fits you?

{.grid}
| Your situation | Better fit |
|---|---|
| Your content is small, up to about 20 pages of text | Full context: simpler, and there's little to save |
| Answers need facts from many pages at once, such as totals, comparisons and summaries | Full context, or a separate report built for that question |
| Each answer sits in one or two places | RAG |
| Your content keeps growing | RAG: the cost per question stays about flat |
| Many people ask at the same time | RAG: far fewer tokens count against your quota |
| Few visitors, with long gaps between them | RAG: full context rarely gets the cached price |
| Different people may see different content | RAG with permission checks in the search, as in [this internal agent](/insights/permission-aware-internal-ai-agent-teams/) |

The size in the first row is an estimate from this build. My RAG version reads about 7,700 tokens a question, so content of about that size costs the same either way. On a busy site with steady caching, full context stays competitive up to about 19,000 tokens.

You don't have to choose for good. Both versions are still in place here, and going back is one setting and a deploy.

## Does RAG need a search service with a monthly bill?

No, not at this size. A hosted search service such as [Azure AI Search](https://azure.microsoft.com/en-us/pricing/details/search/) can cost roughly $75 a month for each environment before anyone asks a question. That would be far more than the model costs here.

Instead, the index is one small file that ships with the assistant's code:

1. **Build.** At each deploy, the site is cut into about 350 passages. An [embedding model](https://azure.microsoft.com/en-us/pricing/details/cognitive-services/openai-service/) turns each one into numbers that stand for its meaning. That costs a fraction of a cent.
2. **Search.** Each question is matched two ways, by keywords and by meaning, and the two rankings are merged. In an offline check, each method alone found the right passage for 36 of 38 questions. Together they found all 38.
3. **Answer.** The 12 best passages and the list of pages go to the model.
4. **Check.** Code removes links to other sites or to pages that don't exist, and blocks any reply that repeats the assistant's instructions.

![RAG site assistant architecture in four stages: at each deploy the site is cut into about 350 passages, repeated text is left out and an embedding model adds the meaning of each passage to one index file; for each question an Azure Functions endpoint checks the request and spending caps, then searches by keywords and by meaning and merges the rankings; a Microsoft Foundry agent on gpt-4.1-mini reads the 12 best passages and a list of every page; and code checks links and leaked instructions before the answer is shown. Bottom bars compare about 76,000 tokens and 3.2 cents a question with full context to about 7,700 tokens and 0.34 cents with RAG](/insights/full-llm-context-vs-rag/architecture.png "How search picks what the model reads. [Full-size version on GitHub](https://github.com/unowho13/applied-ai-agents/blob/main/docs/site-assistant/search-architecture.png).")

A file like this suits hundreds or a few thousand passages. A large company library, content that changes by the minute or strict per-person permissions are good reasons to pay for a real search service. The code is public in [applied-ai-agents](https://github.com/unowho13/applied-ai-agents).

## Would a smarter model do better?

Probably on some questions, and that's the logical next test. I use a low-cost model on purpose. This is a public assistant with a 25-cent daily cap, and a rare wrong answer does little harm.

When accuracy matters more, there are three ways to get it:

- **Add instructions.** This is cheap to try, but every rule is read with every question, and a small model can start to miss rules as the list grows.
- **Use a smarter model.** It costs more per answer, but it may need fewer rules. RAG makes this easier to afford, because each answer reads a tenth of the text.
- **Take the job away from the model.** Math that code can do doesn't need a better model.

You can also mix them: a router could keep easy questions on the low-cost model and send complex ones to a stronger one. Whichever you try, change one thing at a time and rerun the same test.

## How was the comparison kept fair?

Only the approach changed. Both versions used the same frozen copy of the site, the same model, the same questions and the same grader, on the same day. Uncached cost was measured in a separate run that prevented caching, because repeated test runs look cheaper than real use. Time spent waiting for quota was left out of the response times.

The full-context numbers had to come first. **Measure what you have before you replace it,** because once the old version is gone, you can't.

## Frequently asked questions

### Is RAG always cheaper than sending everything to the LLM?

No. If your content is about the size of what search would send anyway, there's nothing to save. In this build that was about 7,700 tokens, or up to about 19,000 on a busy site where caching works well.

### Does RAG reduce accuracy?

It can. In this test the overall score held, but RAG did worse when the answer was spread across many pages. Test that kind of question on purpose.

### Do large context windows make RAG unnecessary?

Not on cost. A model that can read everything still charges for everything it reads, and larger prompts use up your quota faster.

### Do I need a vector database for RAG?

Not for a small site. About 350 passages fit in one file that the app searches in memory in a few thousandths of a second. A database or search service makes sense when the content is large, changes often or needs permission checks.

### What is the first step in moving from full context to RAG?

Record the numbers for what you have now, including tokens, cost, speed and accuracy on a fixed set of questions. Without them you can't show what the change gained or lost.
