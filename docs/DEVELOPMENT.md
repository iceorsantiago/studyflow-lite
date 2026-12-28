# Development

Node.js 22.13 or newer; CI uses 24.

```bash
npm ci
./run.sh                 # start from the checkout
npm run lint
npm test                 # unit tests, no Electron and no network
./test.sh e2e            # drives the real app in a temporary home with a mock Ollama
```

To keep your own data out of it: `SF_DATA_DIR=/tmp/lite/data SF_PROFILE_DIR=/tmp/lite/profile ./run.sh`.

`node test/live/benchmark.mjs` scores a real model with the app's Quick test (see [AI_AND_OLLAMA.md](AI_AND_OLLAMA.md)). Run it after any change to a prompt, because the mocks cannot show what a model does.

## CI

| Workflow | What it does |
|---|---|
| `ci.yml` | lint, unit tests and the end-to-end test on Ubuntu and Windows, licence check |
| `build.yml` | builds the packages on both; installs, runs and uninstalls the Windows installer |
| `security.yml` | `npm audit` and a secret scan |
| `release.yml` | on a version tag: tests, packages, SBOM and checksums into a draft release |

Do not run `test/e2e/windows-install.mjs` on your own Windows account: it installs and removes the app for real.

## Releasing

Set the version in `package.json`, date its section in `CHANGELOG.md`, merge, then push a `vX.Y.Z` tag. The workflow stops if the tag and version differ or the section has no date. It only makes a draft, which is published by hand.
