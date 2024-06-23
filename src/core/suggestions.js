/**
 * Migration suggestion generator — produces actionable fix scripts from drift.
 */

export function generateSuggestions(report) {
  return report.type === "mysql"
    ? generateMysqlSuggestions(report.changes)
    : generateMongoSuggestions(report.changes);
}

function generateMysqlSuggestions(changes) {
  const suggestions = [];
  for (const change of changes) {
    if (change.category === "column_added") {
      suggestions.push({
        title: `Document new column \`${change.table}.${change.column}\``,
        code: `ALTER TABLE \`${change.table}\`\n  ADD COLUMN \`${change.column}\` ${change.current?.type || "VARCHAR(255)"};`,
      });
    } else if (change.category === "column_removed") {
      suggestions.push({
        title: `Restore or drop \`${change.table}.${change.column}\``,
        code: `ALTER TABLE \`${change.table}\` DROP COLUMN \`${change.column}\`;`,
      });
    } else if (change.category === "column_type_changed") {
      suggestions.push({
        title: `Fix type change on \`${change.table}.${change.column}\``,
        code: `ALTER TABLE \`${change.table}\`\n  MODIFY COLUMN \`${change.column}\` ${change.current};`,
      });
    }
  }
  return suggestions;
}

function generateMongoSuggestions(changes) {
  const suggestions = [];
  for (const change of changes) {
    if (change.category === "field_possible_rename") {
      suggestions.push({
        title: `Resolve rename: \`${change.collection}.${change.previous}\` → \`${change.current}\``,
        code: `db.getCollection('${change.collection}').updateMany(\n  { ${change.previous}: { $exists: true } },\n  { $rename: { '${change.previous}': '${change.current}' } }\n);`,
      });
    } else if (change.category === "field_type_changed") {
      suggestions.push({
        title: `Investigate type drift on \`${change.collection}.${change.field}\``,
        code: `db.getCollection('${change.collection}').aggregate([\n  { $group: { _id: { $type: '$${change.field}' }, count: { $sum: 1 } } },\n  { $sort: { count: -1 } }\n]);`,
      });
    }
  }
  return suggestions;
}
