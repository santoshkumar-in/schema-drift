# schema-drift

> Database schema drift detector for polyglot Node.js stacks.

Snapshots and diffs MySQL and MongoDB schemas over time.
Detects column type changes, field renames, and type distribution shifts
in MongoDB documents — before they cause production bugs.

## Install

```bash
npm install -g schema-drift
```

## Quick start

```bash
schema-drift snapshot         # capture baseline
# ... time passes, code changes, someone runs ALTER TABLE ...
schema-drift snapshot         # capture current state
schema-drift diff             # see what changed
```

## Commands

- `snapshot` — capture schema state
- `diff`     — compare two snapshots
- `status`   — quick health summary
- `list`     — list saved snapshots

See full documentation in README.md (complete version coming soon).
