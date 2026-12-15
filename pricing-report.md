# Price check 2026-12-15

Applied: 0 · Unchanged: 7 · Confirmed by second source: 16 · Needs review: 0 · Could not check: 0 · New models found: 3

## New models found (not added; add to site/pricing.json if wanted)
- **gpt-6.3-astra**: $8 in / $40 out per 1M (https://developers.openai.com/api/docs/pricing; "gpt-6.3-astra $8.00 $40.00 $0.40 $10.00 $20.00")
- **gpt-audio-1.5**: $2.5 in / $10 out per 1M (https://developers.openai.com/api/docs/pricing; "Text $2.50 $10.00 -")
- **gpt-6.3-astra-healthcare**: $8 in / $40 out per 1M (https://developers.openai.com/api/docs/pricing; "gpt-6.3-astra-healthcare $8.00 $40.00 $0.40 $10.00 $20.00")

## Confirmed by second source (LiteLLM)
- GPT-6 Astra (gpt-6-astra)
- GPT-5.6 Sol (github_copilot/gpt-5.6-sol)
- GPT-5.6 Terra (gpt-5.6-terra)
- GPT-5.4 mini (gpt-5.4-mini)
- Gemini 3.1 Pro (gemini/gemini-3.1-pro-preview)
- Gemini 3.5 Flash (gemini/gemini-3.5-flash)
- Gemini 3.1 Flash-Lite (gemini/gemini-3.1-flash-lite)
- Gemini 4 Neon (gemini/gemini-4-neon)
- Gemini 4 Hydrogen (gemini/gemini-4-hydrogen)
- Gemini 4 Carbon (gemini/gemini-4-carbon)
- GPT-6.2 Astra (gpt-6.2-astra)
- Amazon Nova 2 Lite (amazon.nova-2-lite-v1:0)
- Amazon Nova Pro (amazon.nova-pro-v1:0)
- Amazon Nova Micro (amazon.nova-micro-v1:0)
- Amazon Ergo 1.0 (global.amazon.ergo-1.0)
- Llama 4 Maverick (meta.llama4-maverick-17b-instruct-v1:0)

## Checked by hand (not automated)
- Gemini 3.1 Flash Image: Google's pages differ by image size and route ($0.067 standard 1024x1024 on the Gemini API page and Vertex; LiteLLM's Gemini API entry shows $0.045). Checked by hand.
- Imagen 4 Standard: Not shown in a form the weekly check can read. Checked by hand.
- GPT Image 2.6: Per-image figure is converted from image-token prices.
- Gemini 3.1 Flash Live: Per-minute figure is converted from audio-token prices.
- GPT Realtime 2.1: Per-minute figure is converted from audio-token prices.
- GPT Realtime 2.1 mini: Per-minute figure is converted from audio-token prices.

To stop a new model being reported again, add it to the site or leave it in seenModels: merging this pull request records them.

