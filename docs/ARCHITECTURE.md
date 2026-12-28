# Architecture

An Electron app in plain JavaScript, with no framework and no build step for the page.

- **Main process** (`src/main`, Node): files, keyring, Ollama, speech engine, schedule download. Dependencies such as `fetch`, `safeStorage` and the environment are passed in, so every module is tested without Electron.
- **Page** (`src/renderer`): sandboxed, no Node access. It reaches the main process only through the `window.studyflow` bridge in `preload.cjs`, and every handler checks its input.

| Module | Job |
|---|---|
| `main/store.cjs` | the data file: atomic writes, snapshots, migrations, encryption, a write lock after any failed read |
| `main/llm/ollama.cjs` | the only AI client; loopback addresses only |
| `main/ollama-service.cjs` | starts Ollama for the first AI request and stops only the one it started |
| `main/voice.cjs` | downloads and checks the speech engine and model, transcribes |
| `main/schedule-fetch.cjs` | reads a class schedule from a link or file, with checks against private addresses |
| `renderer/core.js` | planning logic, the Day Journal prompt, schema and parsing |
| `renderer/wellbeing.js` | Reflect: prompt, answer checks, crisis word list |
| `renderer/app.js` | state, pages, timer, review dialogs |

## From a sentence to a record

1. You type or say what you did. Speech is turned into text on this computer.
2. `core.journalPrompt` builds a short prompt: a table of dates, nearby classes, open tasks and today's records.
3. The local model answers in JSON that must match a schema.
4. `core.parseJournal` checks it in code. The model says which day you meant ("on Friday") and the code works out the date. Exams, tasks and skipped classes are also read directly from your words, because small models miss some.
5. You review it. Anything uncertain always opens the full review, and every save can be undone.

## What differs from StudyFlow

This project started as a copy of [StudyFlow](https://github.com/iceorsantiago/studyflow) at commit `0a9240f` and is developed separately.

| | StudyFlow | Lite |
|---|---|---|
| AI | local, or Gemini / Claude with your own key | local only; the cloud code is removed |
| Journal instructions | written for a 7B model | rewritten for 3B to 4B models, about 80% shorter |
| Context | 8,192 tokens | 6,144 tokens |
| Speech model | Whisper small (488 MB) or large-v3-turbo | Whisper base (60 MB) or tiny (32 MB), processor only |
| When a model loads | at start | the first time you use the AI; unloaded after 5 idle minutes |
| Off unless you turn it on | | hero animation, linking by meaning, the automatic Sunday review |

## Security

Context isolation, sandbox and a strict Content Security Policy; navigation is limited to the app's own page. Files can be read only inside the materials folder you chose. Electron fuses turn off running the app as Node and require the packaged `app.asar`.
