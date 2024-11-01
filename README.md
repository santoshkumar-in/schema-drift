# schema-drift

> Database schema drift detector for polyglot Node.js stacks — snapshots and diffs MySQL and MongoDB schemas over time.

## Why schema-drift?

Your database silently changes over time. A developer runs `ALTER TABLE` directly on production.
A new code path starts inserting MongoDB documents with a different field structure.
Someone renames a field but doesn't migrate existing documents.

`schema-drift` catches all of this by snapshotting your actual database state and diffing it over time —
across both MySQL and MongoDB simultaneously.

## Install

```bash
npm install -g schema-drift
```

## Quick start

```bash
schema-drift snapshot         # capture baseline
schema-drift snapshot         # capture again after changes
schema-drift diff             # see what changed
```

## Commands

| Command | Description |
|---------|-------------|
| `snapshot` | Capture current schema state |
| `diff` | Compare two snapshots, show drift |
| `status` | Quick health summary |
| `list` | List all saved snapshots |

## Configuration

Create `.schemadriftrc` in your project root:

```json
{
  "label": "production",
  "sampleSize": 500,
  "connections": {
    "mysql": { "host": "localhost", "user": "root", "password": "pass", "database": "myapp" },
    "mongodb": { "uri": "mongodb://localhost:27017", "database": "myapp" }
  }
}
```

## How MongoDB sampling works

MongoDB is schemaless — there is no `information_schema`. Instead, schema-drift samples
up to `sampleSize` documents per collection and builds a statistical field profile:
which fields exist, how frequently, and what types they contain.

Drift is reported when type distributions shift significantly between snapshots.

## License

MIT © Santosh Kumar
