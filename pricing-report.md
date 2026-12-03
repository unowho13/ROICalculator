# Price check 2026-12-03

Applied: 0 · Unchanged: 7 · Confirmed by second source: 12 · Needs review: 1 · Could not check: 2 · New models found: 2

## Needs a person
- **Gemini 3.1 Flash Image**: LiteLLM (gemini/gemini-3.1-flash-image) shows {"perImage":0.045} but the site uses {"perImage":0.067}. Check the vendor page and update by hand.

## Could not check
- imagen4: price not shown on https://ai.google.dev/gemini-api/docs/pricing
- glive31: price not shown on https://ai.google.dev/gemini-api/docs/pricing

## New models found (not added; add to site/pricing.json if wanted)
- **gpt-realtime-2.1**: $4 in / $24 out per 1M (https://developers.openai.com/api/docs/pricing; "Text $4.00 $24.00 $0.40")
- **gpt-realtime-2.1-mini**: $0.6 in / $2.4 out per 1M (https://developers.openai.com/api/docs/pricing; "Text $0.60 $2.40 $0.06")

## Confirmed by second source (LiteLLM)
- GPT-5.6 Sol (github_copilot/gpt-5.6-sol)
- GPT-5.6 Terra (github_copilot/gpt-5.6-terra)
- GPT-5.4 mini (github_copilot/gpt-5.4-mini)
- Gemini 3.1 Pro (gemini/gemini-3.1-pro-preview)
- Gemini 3.5 Flash (gemini/gemini-3.5-flash)
- Gemini 3.1 Flash-Lite (gemini/gemini-3.1-flash-lite)
- GPT-6.1 Terra (gpt-6.1-terra)
- GPT-6 Luna (gpt-6-luna)
- Amazon Nova 2 Lite (amazon.nova-2-lite-v1:0)
- Amazon Nova Pro (amazon.nova-pro-v1:0)
- Amazon Nova Micro (amazon.nova-micro-v1:0)
- Llama 4 Maverick (meta.llama4-maverick-17b-instruct-v1:0)

## Checked by hand (not automated)
- GPT Image 2.6: Per-image figure is converted from image-token prices.
- GPT Realtime 2.1: Per-minute figure is converted from audio-token prices.
- GPT Realtime 2.1 mini: Per-minute figure is converted from audio-token prices.

To stop a new model being reported again, add it to the site or leave it in seenModels: merging this pull request records them.

