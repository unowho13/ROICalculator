# Benchmark check 2026-12-09

## Needs a look
- LMArena Text: could not read (HTTP 500 from https://datasets-server.huggingface.co/filter?dataset=lmarena-ai/leaderboard-dataset&split=latest&where=%22category%22%3D%27overall%27&config=text_style_control&offset=0&length=100). Kept last week's scores.
- LMArena Document: could not read (HTTP 500 from https://datasets-server.huggingface.co/filter?dataset=lmarena-ai/leaderboard-dataset&split=latest&where=%22category%22%3D%27overall%27&config=document&offset=0&length=100). Kept last week's scores.
- LMArena Vision: could not read (HTTP 504 from https://datasets-server.huggingface.co/filter?dataset=lmarena-ai/leaderboard-dataset&split=latest&where=%22category%22%3D%27overall%27&config=vision&offset=0&length=100). Kept last week's scores.

## Epoch Capabilities Index
264 rows read, 19 of 23 calculator models matched.
No score: Amazon Nova 2 Lite, Amazon Nova Pro, Amazon Nova Micro, Amazon Ergo 1.0.

## LMArena Agent Arena
75 rows read, 16 of 23 calculator models matched.
No score: GPT-5.4 mini, Gemini 3.5 Flash, Gemini 3.1 Flash-Lite, Amazon Nova 2 Lite, Amazon Nova Pro, Amazon Nova Micro, Llama 4 Maverick.

## LMArena WebDev
166 rows read, 19 of 23 calculator models matched.
No score: Amazon Nova 2 Lite, Amazon Nova Pro, Amazon Nova Micro, Llama 4 Maverick.

If a model shows no score but the source lists it under another name, add that name to `aliases` in site/benchmarks.json.
