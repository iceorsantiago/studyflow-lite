# Changelog

Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Changed

- New look: graphite grey surfaces with a mint accent from the app icon, instead of StudyFlow's near-black purple. Errors, delete buttons and important items now have their own rose colour, and every input has a visible border.

## [0.1.0] - Unreleased

First version, based on [StudyFlow](https://github.com/iceorsantiago/studyflow) at commit `0a9240f`.

### Changed from StudyFlow

- Its own name, icon, data folders and installer, so both apps can be installed on one computer.
- The Day Journal prompt is rewritten for 3B to 4B models: the fixed instructions went from about 10,900 to 2,300 characters.
- Voice typing uses Whisper base (60 MB) or tiny (32 MB) on the processor.
- Ollama and the model load on the first AI request instead of at start, and the model is unloaded after 5 idle minutes.
- AI answers are streamed, so one that takes longer than 5 minutes no longer fails.
- A deadline is no longer moved by a day word the model made up.
- The hero animation, linking by meaning and the automatic Sunday review are off until you turn them on.

### Removed

- Gemini, Claude and OpenAI voice, with their keys, settings and the Anthropic SDK.
- Graphics-card builds of the speech engine.
