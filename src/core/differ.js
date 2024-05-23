/**
 * Differ — compares two snapshots and produces a structured drift report.
 */

const FREQUENCY_CHANGE_THRESHOLD = 10;
const TYPE_SHIFT_THRESHOLD       = 10;

export function diffSnapshots(previous, current) {
  if (previous.type !== current.type)
    throw new Error(`Cannot diff snapshots of different types: ${previous.type} vs ${current.type}`);
  const changes  = previous.type === "mysql" ? diffMysql(previous, current) : diffMongo(previous, current);
  const severity = computeSeverity(changes);
  return { type: previous.type, database: current.database,
    previousDate: previous.capturedAt, currentDate: current.capturedAt,
    severity, totalChanges: changes.length, changes };
}

function diffMysql(previous, current) {
  const changes    = [];
  const prevTables = new Set(Object.keys(previous.schema));
  const currTables = new Set(Object.keys(current.schema));

  for (const table of currTables) {
    if (!prevTables.has(table)) changes.push({
      category: "table_added", severity: "info", table,
      message: `Table \`${table}\` was added`,
      detail:  `${current.schema[table].columns.length} columns`,
    });
  }
  for (const table of prevTables) {
    if (!currTables.has(table)) changes.push({
      category: "table_removed", severity: "warning", table,
      message: `Table \`${table}\` was removed`,
      detail:  `Had ${previous.schema[table].columns.length} columns`,
    });
  }

  for (const table of currTables) {
    if (!prevTables.has(table)) continue;
    const prevCols = new Map(previous.schema[table].columns.map((c) => [c.name, c]));
    const currCols = new Map(current.schema[table].columns.map((c) => [c.name, c]));

    for (const [name, col] of currCols) {
      if (!prevCols.has(name)) changes.push({
        category: "column_added", severity: "info", table, column: name,
        message: `Column \`${table}.${name}\` was added`,
        detail:  `${col.type}${col.nullable ? ", nullable" : ", NOT NULL"}`, current: col,
      });
    }
    for (const [name, col] of prevCols) {
      if (!currCols.has(name)) changes.push({
        category: "column_removed", severity: "warning", table, column: name,
        message: `Column \`${table}.${name}\` was removed`,
        detail:  `Was ${col.type}`, previous: col,
      });
    }
    for (const [name, curr] of currCols) {
      const prev = prevCols.get(name);
      if (!prev) continue;
      if (prev.type !== curr.type) changes.push({
        category: "column_type_changed", severity: "error", table, column: name,
        message:  `Column \`${table}.${name}\` type changed`,
        detail:   `${prev.type} → ${curr.type}`, previous: prev.type, current: curr.type,
      });
      if (prev.nullable !== curr.nullable) changes.push({
        category: "column_nullable_changed", severity: curr.nullable ? "info" : "warning",
        table, column: name,
        message: `Column \`${table}.${name}\` nullability changed`,
        detail:  `${prev.nullable ? "nullable" : "NOT NULL"} → ${curr.nullable ? "nullable" : "NOT NULL"}`,
        previous: prev.nullable, current: curr.nullable,
      });
    }

    const prevIdxNames = new Set(previous.schema[table].indexes.map((i) => i.name));
    const currIdxNames = new Set(current.schema[table].indexes.map((i) => i.name));
    for (const idx of current.schema[table].indexes) {
      if (!prevIdxNames.has(idx.name)) changes.push({
        category: "index_added", severity: "info", table, index: idx.name,
        message: `Index \`${idx.name}\` added on \`${table}\``,
        detail:  `(${idx.columns.join(", ")})${idx.unique ? " UNIQUE" : ""}`, current: idx,
      });
    }
    for (const idx of previous.schema[table].indexes) {
      if (!currIdxNames.has(idx.name)) changes.push({
        category: "index_removed", severity: "warning", table, index: idx.name,
        message: `Index \`${idx.name}\` removed from \`${table}\``,
        detail:  `Was on (${idx.columns.join(", ")})`, previous: idx,
      });
    }
  }
  return changes;
}

function computeSeverity(changes) {
  if (changes.some((c) => c.severity === "error"))   return "error";
  if (changes.some((c) => c.severity === "warning")) return "warning";
  if (changes.length > 0)                            return "info";
  return "none";
}
