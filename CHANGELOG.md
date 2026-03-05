# Changelog

All notable changes to this project will be documented in this file. See [standard-version](https://github.com/conventional-changelog/standard-version) for commit guidelines.

### [1.1.3](https://github.com/santoshkumar-in/schema-drift/compare/v1.1.2...v1.1.3) (2026-03-05)

### [1.1.2](https://github.com/santoshkumar-in/schema-drift/compare/v1.1.1...v1.1.2) (2026-03-05)


### Bug Fixes

* add files in package.json ([8d40299](https://github.com/santoshkumar-in/schema-drift/commit/8d402994f8043459bffc26a6411d8c676a418f0e))

### [1.1.1](https://github.com/santoshkumar-in/schema-drift/compare/v1.1.0...v1.1.1) (2026-03-05)

## 1.1.0 (2026-03-05)


### Features

* implement github action to publish on npm ([d02b2f1](https://github.com/santoshkumar-in/schema-drift/commit/d02b2f19561c6701fe5a73b67727702d97d33528))


### Bug Fixes

* snapshot command ([34b342d](https://github.com/santoshkumar-in/schema-drift/commit/34b342ddc09e544f2770f33416fd145ff0824c51))

## [1.0.0] — 2024-12-25

### Added
- MySQL schema introspection via `information_schema`
- MongoDB statistical schema inference via document sampling
- `snapshot` command — captures schema state to `.schema-drift/`
- `diff` command — compares snapshots and produces drift report
- `status` command — quick health summary per database
- `list` command — lists all saved snapshots
- Migration code suggestions for common drift patterns
- CI integration via `--ci` flag (exit code 1 on errors)
- Environment variable support for all connection settings
- `.schemadriftrc` configuration file support
- GitHub Actions workflow example
