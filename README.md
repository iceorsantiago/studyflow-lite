<img src="assets/icon.png" alt="" width="72" align="left">

# StudyFlow Lite

A study and time tracker for students whose laptop has no graphics card. You write or say what you did today, a small AI model on your own processor turns it into activities, tasks and deadlines, and you review them before anything is saved. Nothing you write leaves your computer.

[![CI](https://github.com/iceorsantiago/studyflow-lite/actions/workflows/ci.yml/badge.svg)](https://github.com/iceorsantiago/studyflow-lite/actions/workflows/ci.yml)

![Home page with weekly objectives and open tasks](docs/screenshots/home.png)

*Sample data.*

## What it does

- **Day Journal**: type or speak in English or Spanish. Every save can be undone.
- **Your Week**: classes, plans and deadlines for the next seven days.
- **Timer, tasks, grades and goals**, with reminders before a deadline. These work without the AI.
- **Class schedule import** from PDF, Word, Excel, text or `.ics` files, or a link.
- **Reflect**: a private notebook with optional replies from the local model.

![Your Week page with seven days of classes and tasks](docs/screenshots/your-week.png)

## Built for small computers

On a Ryzen 5 7235HS laptop with the graphics card switched off for the test, the default model (`qwen3:4b`, 2.5 GB) took about a minute and a half to read a day and passed 26 of 29 checks on six made-up days. It used 3.2 GB of memory.

It also ran in a virtual machine with 8 GB of memory and no graphics card (24 of 29 checks, 5.5 GB in use at the peak). **It has not been tested on a real 8 GB laptop yet**, where the processor may be slower and a desktop and browser need memory too.

The model loads when you first use it and leaves memory after 5 idle minutes. Voice typing uses a 60 MB speech model, also on the processor. Details and known mistakes are in [The local AI](docs/AI_AND_OLLAMA.md).

## Install

Version 0.1.0 has not been released yet, so there is nothing to download. You can build it from source on Linux or Windows (x64):

```bash
git clone https://github.com/iceorsantiago/studyflow-lite.git
cd studyflow-lite
./install.sh        # Linux, for your user only
```

Windows, the AI and voice typing are covered in [Install](docs/INSTALL.md).

## How it is built

Electron and plain JavaScript, [Ollama](https://ollama.com) for the AI and [whisper.cpp](https://github.com/ggml-org/whisper.cpp) for speech. On every push, CI runs the unit tests and drives the real app on Linux and Windows, then installs, runs and removes the Windows installer.

[Architecture](docs/ARCHITECTURE.md) · [Privacy, storage and network](docs/PRIVACY.md) · [Development](docs/DEVELOPMENT.md) · [Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md)

## Relation to StudyFlow

It started as a copy of [StudyFlow](https://github.com/iceorsantiago/studyflow) (commit `0a9240f`), which also supports cloud AI and graphics cards. Lite is a separate app with its own data, and [differs in these ways](docs/ARCHITECTURE.md#what-differs-from-studyflow).

## Licence

[MIT](LICENSE). Third-party licences are in [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt), and the artwork is covered in [ASSETS_LICENSE.md](ASSETS_LICENSE.md).
