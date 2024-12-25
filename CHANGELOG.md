# Changelog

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
