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

function toSnakeCase(str) { return str.replace(/([A-Z])/g, "_$1").toLowerCase().replace(/^_/, ""); }
function toCamelCase(str) { return str.replace(/_([a-z])/g, (_, c) => c.toUpperCase()); }

function findPossibleRename(removedField, currFieldNames, prevFieldNames) {
  const base = removedField.split(".").pop();
  for (const currField of currFieldNames) {
    if (prevFieldNames.has(currField)) continue;
    const currBase = currField.split(".").pop();
    if (base.toLowerCase() === currBase.toLowerCase() ||
        toSnakeCase(base) === toSnakeCase(currBase) ||
        toCamelCase(base) === toCamelCase(currBase)) return currField;
  }
  return null;
}

function detectTypeShift(prevTypes, currTypes, prevTotal, currTotal) {
  const changes  = [];
  const allTypes = new Set([...Object.keys(prevTypes), ...Object.keys(currTypes)]);
  for (const type of allTypes) {
    const prevPct = prevTotal > 0 ? ((prevTypes[type] || 0) / prevTotal) * 100 : 0;
    const currPct = currTotal > 0 ? ((currTypes[type] || 0) / currTotal) * 100 : 0;
    if (Math.abs(currPct - prevPct) >= TYPE_SHIFT_THRESHOLD) {
      const dir = currPct > prevPct ? "increased" : "decreased";
      changes.push(`${type} ${dir} ${prevPct.toFixed(0)}% → ${currPct.toFixed(0)}%`);
    }
  }
  return changes;
}

function diffMongo(previous, current) {
  const changes  = [];
  const prevCols = new Set(Object.keys(previous.schema));
  const currCols = new Set(Object.keys(current.schema));

  for (const col of currCols) {
    if (!prevCols.has(col)) changes.push({
      category: "collection_added", severity: "info", collection: col,
      message: `Collection \`${col}\` was added`,
      detail:  `${Object.keys(current.schema[col].fields).length} fields detected`,
    });
  }
  for (const col of prevCols) {
    if (!currCols.has(col)) changes.push({
      category: "collection_removed", severity: "warning", collection: col,
      message: `Collection \`${col}\` was removed`,
      detail:  `Had ${Object.keys(previous.schema[col].fields).length} fields`,
    });
  }

  for (const col of currCols) {
    if (!prevCols.has(col)) continue;
    const prevFields     = previous.schema[col].fields;
    const currFields     = current.schema[col].fields;
    const prevFieldNames = new Set(Object.keys(prevFields));
    const currFieldNames = new Set(Object.keys(currFields));

    for (const field of currFieldNames) {
      if (!prevFieldNames.has(field)) changes.push({
        category: "field_added", severity: "info", collection: col, field,
        message: `Field \`${col}.${field}\` appeared`,
        detail:  `Present in ${currFields[field].frequency}% of sampled documents`,
        current: currFields[field],
      });
    }
    for (const field of prevFieldNames) {
      if (!currFieldNames.has(field)) {
        const f = prevFields[field];
        const possibleRename = findPossibleRename(field, currFieldNames, prevFieldNames);
        if (possibleRename) {
          changes.push({
            category: "field_possible_rename", severity: "warning", collection: col, field,
            message:  `Field \`${col}.${field}\` may have been renamed to \`${possibleRename}\``,
            detail:   `\`${field}\` dropped (was ${f.frequency}%), \`${possibleRename}\` appeared`,
            previous: field, current: possibleRename,
          });
        } else {
          changes.push({
            category: "field_removed", severity: f.frequency >= 80 ? "error" : "warning",
            collection: col, field,
            message: `Field \`${col}.${field}\` disappeared`,
            detail:  `Was present in ${f.frequency}% of sampled documents`, previous: f,
          });
        }
      }
    }
    for (const field of currFieldNames) {
      if (!prevFieldNames.has(field)) continue;
      const prev = prevFields[field];
      const curr = currFields[field];
      const freqDelta = Math.abs(curr.frequency - prev.frequency);
      if (freqDelta >= FREQUENCY_CHANGE_THRESHOLD) changes.push({
        category: "field_frequency_changed", severity: curr.frequency < prev.frequency ? "warning" : "info",
        collection: col, field,
        message: `Field \`${col}.${field}\` frequency changed`,
        detail:  `${prev.frequency}% → ${curr.frequency}%`,
        previous: prev.frequency, current: curr.frequency,
      });
      const typeChanges = detectTypeShift(prev.types, curr.types, prev.count, curr.count);
      if (typeChanges.length > 0) changes.push({
        category: "field_type_changed", severity: "error", collection: col, field,
        message:  `Field \`${col}.${field}\` type distribution changed`,
        detail:   typeChanges.join(", "), previous: prev.types, current: curr.types,
      });
    }
  }
  return changes;
}
