# Benchmark check 2026-12-28

## Needs a look
- LMArena Text: could not read (HTTP 500 from https://datasets-server.huggingface.co/filter?dataset=lmarena-ai/leaderboard-dataset&split=latest&where=%22category%22%3D%27overall%27&config=text_style_control&offset=0&length=100). Kept last week's scores.
- LMArena Document: could not read (HTTP 504 from https://datasets-server.huggingface.co/filter?dataset=lmarena-ai/leaderboard-dataset&split=latest&where=%22category%22%3D%27overall%27&config=document&offset=0&length=100). Kept last week's scores.
- LMArena Vision: could not read (HTTP 500 from https://datasets-server.huggingface.co/filter?dataset=lmarena-ai/leaderboard-dataset&split=latest&where=%22category%22%3D%27overall%27&config=vision&offset=0&length=100). Kept last week's scores.

## Epoch Capabilities Index
291 rows read, 24 of 27 calculator models matched.
No score: Amazon Nova 2 Lite, Amazon Nova Pro, Amazon Nova Micro.

## LMArena Agent Arena
81 rows read, 20 of 27 calculator models matched.
No score: GPT-5.4 mini, Gemini 3.5 Flash, Gemini 3.1 Flash-Lite, Amazon Nova 2 Lite, Amazon Nova Pro, Amazon Nova Micro, Llama 4 Maverick.

## LMArena WebDev
177 rows read, 22 of 27 calculator models matched.
No score: Claude Sonnet 5.6, Amazon Nova 2 Lite, Amazon Nova Pro, Amazon Nova Micro, Llama 4 Maverick.

If a model shows no score but the source lists it under another name, add that name to `aliases` in site/benchmarks.json.
