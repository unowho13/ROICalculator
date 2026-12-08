# AI agents

One folder per agent. Each agent is defined by files in this repo, so every change (model, instructions, data sources, limits) goes through a pull request, is tested in dev, and reaches prod only after an approval.

| File | What it is |
|---|---|
| `agent.json` | Model (dev and prod), knowledge sources and budget, cost limits, output format |
| `instructions.md` | The system prompt. `{{KNOWLEDGE}}` is replaced with the knowledge pack at build time. |
| `evals/questions.jsonl` | Test questions with pass rules. They define what "correct" means, so change them deliberately. |
| `build/` | Generated, not committed: the knowledge pack, filled-in instructions, size report and scorecard |

## Knowledge pack

`scripts/build_knowledge.py <agent>` pulls text from the site itself: both calculator pages (with their FAQs), every post in `insights/`, `site/llms.txt` and the model prices in `site/pricing.json`, with the date they were last checked. A new Insight or a weekly price change is picked up on the next build with no extra step.

The build fails if instructions plus pack go over `knowledge.budgetTokens`. That is deliberate: it is the signal to move the agent from "whole site in the prompt" to search over documents.

## From change to production

| Stage | What happens | Who |
|---|---|---|
| 1. Pull request | Change `agent.json`, the instructions, the questions or site content. CI builds the pack and checks the budget. | Anyone |
| 2. Dev | CI publishes a new agent version to the dev Foundry project, runs the test questions and posts a scorecard (pass rate, cost per answer, response time) compared with prod. | Automatic |
| 3. Hands-on test | The PR's preview site talks to the dev agent (own Turnstile widget, own daily cost cap). | Joel |
| 4. Prod | After merge, the same version is published to prod, gated by the GitHub environment approval. | Joel approves |
| 5. Rollback | Agent versions are immutable: point prod back at the previous version. | Joel |

Status: stage 1 is live (with a mock scorecard that proves the pipeline). Stages 2 to 5 are added as the Azure resources are created, each with Joel's approval.

## Run locally

```
python3 scripts/build_knowledge.py site-assistant --summary
python3 scripts/scorecard.py site-assistant --answers test/fixtures/agents/mock-answers.json --price-id haiku55
python3 -m unittest discover -s test -p 'test_agents.py'
```
