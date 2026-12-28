# The local AI

The AI is optional. Without it you can still use the timer, planner, tasks, grades and goals; only the parts that read free text need a model.

## Which model

Measured with the app's own **Quick test** (Settings): six made-up days in English and Spanish, 29 checks.

| Model | Checks passed | Readable answers | Average per day | Memory in use | Download |
|---|---|---|---|---|---|
| `qwen3:4b` (default) | 26 of 29 | 6 of 6 | 88 s (52 s to about 2 min) | 3.2 GB | 2.5 GB |
| `llama3.2:3b` | 18 of 29 | 5 of 6 | 82 s (26 s to about 3 min) | 2.6 GB | 2.0 GB |

`llama3.2:3b` started repeating itself on one day and was stopped, which cost 6 checks. `qwen3:4b` scored 22 before two parser fixes that this same test led to, so its score is a little flattering.

The computer was a laptop with a Ryzen 5 7235HS (4 cores, 8 threads) and 16 GB of memory, on 2026-12-27, with the graphics card hidden from Ollama and nothing else running. Expect slower answers on an older processor. Six days are a small sample, so treat the scores as a comparison, not as an accuracy figure.

### With 8 GB of memory

On 2026-12-28 the same test ran in a virtual machine on that laptop: Debian 13, 4 processor threads, 8 GB of memory, no swap and no graphics card. `qwen3:4b` passed 24 of 29 checks at 83 s per day. The whole machine, with the app and the model loaded, used 5.5 GB at the peak and never ran out of memory. It had no desktop or browser running, so a real laptop has less to spare. **No real 8 GB laptop has been tested yet.**

Repeat it on your computer with **Settings > Quick test this AI**, or:

```bash
CUDA_VISIBLE_DEVICES=-1 OLLAMA_HOST=127.0.0.1:11435 ollama serve
SF_OLLAMA_URL=http://127.0.0.1:11435 SF_OLLAMA_MODEL=qwen3:4b node test/live/benchmark.mjs
```

## What goes wrong

Small models make mistakes. In this test they put a finished evening with friends under future plans, wrote a wrong time for a study session, and added a day word nobody said. That is why you review what the AI understood, and why the app works out dates in code and checks times and invented words itself.

## How it is set up

- Context of 6,144 tokens, temperature 0, at most 2,048 tokens per answer, and a limit of 10 minutes.
- "Thinking" is switched off for models that support it.
- The model loads on the first request and leaves memory after 5 idle minutes.
- Any model installed in Ollama can be typed in Settings. Only these two have been tested.

Each model has its own licence: `qwen3` is Apache 2.0 and `llama3.2` uses the Llama 3.2 Community License.
