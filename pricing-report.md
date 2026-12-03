# Price check 2026-12-03

Applied: 0 · Unchanged: 3 · Needs review: 4 · Could not check: 8 · New models found: 2

## Needs a person
- **Claude Fable 5.2**: quote not found on the page. Extracted: {"id":"fable52","found":true,"pin":8,"pout":40,"perImage":null,"inPerMin":null,"outPerMin":null,"evidence":"Fable 5.2 ... Input $8 / MTok Output $40 / MTok","confidence":"High"}
- **Claude Opus 5.5**: quote not found on the page. Extracted: {"id":"opus55","found":true,"pin":4,"pout":20,"perImage":null,"inPerMin":null,"outPerMin":null,"evidence":"Opus 5.5 ... Input $4 / MTok Output $20 / MTok","confidence":"High"}
- **Claude Sonnet 5.5**: quote not found on the page. Extracted: {"id":"sonnet55","found":true,"pin":2,"pout":10,"perImage":null,"inPerMin":null,"outPerMin":null,"evidence":"Sonnet 5.5 ... Input $2 / MTok Output $10 / MTok","confidence":"High"}
- **Claude Haiku 5.5**: quote not found on the page. Extracted: {"id":"haiku55","found":true,"pin":0.1,"pout":0.5,"perImage":null,"inPerMin":null,"outPerMin":null,"evidence":"Input Prompts ≤ 100K tokens $0.10 / MTok ... Output Prompts ≤ 100K tokens $0.50 / MTok","confidence":"High"}

## Could not check
- gpt61-terra: price not shown on https://developers.openai.com/api/docs/pricing
- gpt6-luna: price not shown on https://developers.openai.com/api/docs/pricing
- gpro31: price not shown on https://ai.google.dev/gemini-api/docs/pricing
- gflash35: price not shown on https://ai.google.dev/gemini-api/docs/pricing
- gflashlite31: price not shown on https://ai.google.dev/gemini-api/docs/pricing
- gimg31: price not shown on https://ai.google.dev/gemini-api/docs/pricing
- imagen4: price not shown on https://ai.google.dev/gemini-api/docs/pricing
- glive31: price not shown on https://ai.google.dev/gemini-api/docs/pricing

## New models found (not added; add to site/pricing.json if wanted)
- **gpt-realtime-2.1**: $4 in / $24 out per 1M (https://developers.openai.com/api/docs/pricing; "Text $4.00 $24.00 $0.40")
- **gpt-realtime-2.1-mini**: $0.6 in / $2.4 out per 1M (https://developers.openai.com/api/docs/pricing; "Text $0.60 $2.40 $0.06")

## Checked by hand (not automated)
- GPT-5.6 Sol: GitHub-only model; price from GitHub's model table, which isn't machine-readable.
- GPT-5.6 Terra: GitHub-only model; price from GitHub's model table, which isn't machine-readable.
- GPT-5.4 mini: GitHub-only model; price from GitHub's model table, which isn't machine-readable.
- Amazon Nova 2 Lite: AWS loads this price with JavaScript, so the weekly check can't read it.
- Amazon Nova Pro: AWS loads this price with JavaScript, so the weekly check can't read it.
- Amazon Nova Micro: AWS loads this price with JavaScript, so the weekly check can't read it.
- Llama 4 Maverick: AWS loads this price with JavaScript, so the weekly check can't read it.
- GPT Image 2.6: Per-image figure is converted from image-token prices.
- GPT Realtime 2.1: Per-minute figure is converted from audio-token prices.
- GPT Realtime 2.1 mini: Per-minute figure is converted from audio-token prices.

To stop a new model being reported again, add it to the site or leave it in seenModels: merging this pull request records them.

