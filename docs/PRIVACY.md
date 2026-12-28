# Privacy, storage and network

StudyFlow Lite has no cloud AI, no account, no telemetry, no crash reporter and no automatic updater. What you write, say and record stays on your computer.

## What is stored, and where

| What | Linux | Windows |
|---|---|---|
| Your records (`studyflow-data.json`), its `.bak`, 7 daily snapshots, the encryption key, the voice engine, `calendar.ics` | `~/.local/share/studyflow-lite` | `%LOCALAPPDATA%\studyflow-lite-data\data` |
| Logs (errors, model names and timings, file names; no journal text), `bar.json` | `~/.local/state/studyflow-lite` | `%LOCALAPPDATA%\studyflow-lite-data\state` |
| Browser-engine profile, text size and folder choices (`ui.json`), optional `.env` | `~/.config/studyflow-lite` | `%APPDATA%\studyflow-lite` |

These folders are separate from the ones StudyFlow uses, so both apps can be installed at the same time. On Linux the files are readable only by your account (`0600`/`0700`). AI models belong to Ollama and live in its own folder.

A voice recording is written to a temporary file, turned into text by `whisper-cli` and deleted straight after.

## When the network is used

Starting the app and using it makes no request to the internet. The end-to-end test records the network log of a first run and fails if any host other than this computer is contacted. A unit test fails if a new module starts using the network or if a cloud AI host appears in the source.

| You do this | What is contacted | What is sent |
|---|---|---|
| Use the AI | Ollama on this computer. Only `localhost`, `127.0.0.1` and `::1` are accepted | Your text, to your own computer |
| Press **Download** on a model | Ollama downloads it from its registry | The model name |
| Set up voice typing | `github.com` (engine source, Linux) and `huggingface.co` (speech model). Both are pinned by size and SHA-256 | Nothing personal |
| Fetch a class schedule from a link | The address you paste, after you confirm the host. Private and local addresses are refused | One plain request, no cookies |
| Click an external link | Your browser opens it | Nothing from the app |

Ollama is a separate program. The app starts it for local use only, but what an Ollama you set up yourself contacts is up to its own settings. Do not choose one of Ollama's hosted "cloud" models if you want your text to stay here.

## Encryption

Off by default. **Settings > Encrypt the data file** seals the data file, its backup and the snapshots with AES-256-GCM. The key is random and kept by the system keyring (Secret Service on Linux, DPAPI on Windows). If the key cannot be opened, the app refuses to save instead of writing over the encrypted file.

It does not protect against a program running as you while the keyring is unlocked. Backups you export, `calendar.ics`, `bar.json` and the logs are not encrypted. An encrypted file opens only on the same computer and account, so use **Backup now** to move your data.

## Backups and recovery

Saves are atomic, and a damaged or newer data file is never overwritten: the app stops and offers a snapshot, a backup file or an empty start (the old file is renamed, not deleted). **Settings > Backup now** exports everything as one JSON file.

A backup from StudyFlow can be restored here. Its cloud and graphics-card settings are dropped when it loads.

## Deleting your data

**Settings > Delete all my data** removes the records, backups, snapshots, key, voice engine and logs. Uninstalling the app keeps them. It is not a secure wipe: the disk may keep the old blocks until they are reused.

## Well-being

Reflect is a private notebook with optional replies from the local model. It is not therapy, medical advice or a diagnosis. A word list in English and Spanish, checked before any AI, opens a support panel. It can miss things.
