# Contributing

Small fixes can go straight to a pull request. Please open an issue before a large change.

1. `npm run lint` and `npm test` pass, with tests for new logic.
2. Use made-up data only: no real names, schools, email addresses or schedules in code, tests or screenshots.
3. Nothing may send data off the computer. A new network call needs a line in [docs/PRIVACY.md](docs/PRIVACY.md) and in `test/unit/lifecycle-offline.test.cjs`.
4. If you change a prompt, say which model you ran the benchmark with and the score before and after.
5. Commits follow [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/). User-visible changes get a line in [CHANGELOG.md](CHANGELOG.md).

Features that need a cloud service or a graphics card belong in [StudyFlow](https://github.com/iceorsantiago/studyflow).

Setup and tests are described in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md). This project follows the [Code of Conduct](CODE_OF_CONDUCT.md).
