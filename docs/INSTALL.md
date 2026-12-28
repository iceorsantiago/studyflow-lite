# Install

There is no published release yet. Until there is one, build it from source or take the test build that every green [`build` run](https://github.com/iceorsantiago/studyflow-lite/actions/workflows/build.yml) keeps as an artifact (you need to be signed in to GitHub). The packages are not signed.

## Linux x64

You need Node.js 22.13 or newer.

```bash
git clone https://github.com/iceorsantiago/studyflow-lite.git
cd studyflow-lite
./install.sh        # tests, packages and installs for your user, no sudo
studyflow-lite
```

`./install.sh --uninstall` removes the app and keeps your data. `npm run make:deb` builds a `.deb` instead (needs `dpkg` and `fakeroot`). Both were tested on a clean Debian 13 virtual machine.

## Windows x64

Install Git and Node.js 22.13 or newer, then run `npm ci` and `npm run make`. The installer is `out\make\squirrel.windows\x64\StudyFlowLite-Setup.exe`. It installs for your account only and needs no administrator rights. Because it is not signed, SmartScreen shows "Windows protected your PC".

CI installs, runs and uninstalls this build on Windows Server 2022 on every push. It has not been tested by hand on Windows 10 or 11 yet.

## The AI (optional)

1. Install [Ollama](https://ollama.com/download).
2. In the app, open **Settings > Open AI setup** and download a model.

The app starts Ollama the first time it needs it and stops it on exit. It never stops an Ollama you started yourself.

## Voice typing (optional)

Press **Set up voice typing** in Settings. On Linux the app builds [whisper.cpp](https://github.com/ggml-org/whisper.cpp) once and needs `cmake` and a C++ compiler. On Windows, download `whisper-cli.exe` from the whisper.cpp releases and choose it.

## Problems

`./doctor.sh` (Linux) checks Node, the keyring, Ollama and the speech engine, and changes nothing. Logs are in the `logs` folder listed in [PRIVACY.md](PRIVACY.md).
