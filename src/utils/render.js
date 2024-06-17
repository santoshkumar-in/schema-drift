/**
 * Render utilities for schema-drift terminal output.
 */
import chalk from "chalk";
import Table from "cli-table3";

const SEVERITY_COLORS = { error: chalk.red, warning: chalk.yellow, info: chalk.cyan, none: chalk.green };
const SEVERITY_ICONS  = { error: "✖", warning: "⚠", info: "→", none: "✓" };
const CATEGORY_LABELS = {
  table_added: "TABLE ADDED", table_removed: "TABLE REMOVED",
  column_added: "COLUMN ADDED", column_removed: "COLUMN REMOVED",
  column_type_changed: "TYPE CHANGED", column_nullable_changed: "NULLABLE CHANGED",
  index_added: "INDEX ADDED", index_removed: "INDEX REMOVED",
  collection_added: "COLLECTION ADDED", collection_removed: "COLLECTION REMOVED",
  field_added: "FIELD ADDED", field_removed: "FIELD REMOVED",
  field_type_changed: "TYPE CHANGED", field_frequency_changed: "FREQUENCY CHANGED",
  field_possible_rename: "POSSIBLE RENAME",
};

export function renderDriftReport(report) {
  const { severity, totalChanges, changes, previousDate, currentDate, database, type } = report;
  console.log();
  console.log(chalk.bold(`  Schema Drift Report`) + chalk.dim(` — ${type.toUpperCase()} / ${database}`));
  console.log(chalk.dim(`  ${fmtDate(previousDate)}  →  ${fmtDate(currentDate)}\n`));

  if (totalChanges === 0) {
    console.log(chalk.green("  ✓  No schema drift detected. Your schema is clean.\n"));
    return;
  }

  const errors   = changes.filter((c) => c.severity === "error");
  const warnings = changes.filter((c) => c.severity === "warning");
  const infos    = changes.filter((c) => c.severity === "info");

  if (errors.length)   renderChangeGroup("Errors",   errors,   "error");
  if (warnings.length) renderChangeGroup("Warnings", warnings, "warning");
  if (infos.length)    renderChangeGroup("Info",     infos,    "info");
  renderSummaryBox(report);
}

function renderChangeGroup(title, changes, severity) {
  const color = SEVERITY_COLORS[severity];
  console.log(color.bold(`  ${SEVERITY_ICONS[severity]}  ${title} (${changes.length})`));
  console.log(chalk.dim("  " + "─".repeat(60)));
  for (const change of changes) {
    const label = CATEGORY_LABELS[change.category] || change.category;
    console.log("  " + color(`[${label}]`.padEnd(22)) +
      chalk.white(change.message.replace(/`([^`]+)`/g, (_, m) => chalk.bold.cyan(m))));
    if (change.detail) console.log(chalk.dim(`                         ${change.detail}`));
  }
  console.log();
}

export function renderSummaryBox(report) {
  const { severity, totalChanges, changes } = report;
  const color    = SEVERITY_COLORS[severity];
  const errors   = changes.filter((c) => c.severity === "error").length;
  const warnings = changes.filter((c) => c.severity === "warning").length;
  const infos    = changes.filter((c) => c.severity === "info").length;

  console.log(chalk.dim("  ─────────────────────────────────────────"));
  console.log("  Overall:  " + color.bold(SEVERITY_ICONS[severity] + "  " + severity.toUpperCase()));
  console.log("  Changes:  " + chalk.bold(String(totalChanges).padStart(3)) +
    chalk.dim("  (") + chalk.red(`${errors} error${errors !== 1 ? "s" : ""}`) +
    chalk.dim(", ") + chalk.yellow(`${warnings} warning${warnings !== 1 ? "s" : ""}`) +
    chalk.dim(", ") + chalk.cyan(`${infos} info`) + chalk.dim(")"));
  console.log(chalk.dim("  ─────────────────────────────────────────\n"));
}

export function renderSnapshotList(snapshots, label, type) {
  if (snapshots.length === 0) {
    console.log(chalk.yellow(`\n  No snapshots found for label "${label}" (${type}).\n`));
    return;
  }
  console.log(chalk.bold(`\n  Snapshots — ${label} (${type})\n`));
  const table = new Table({
    head: [chalk.dim("#"), chalk.dim("Captured"), chalk.dim("File")],
    colWidths: [4, 28, 55], style: { head: [], border: ["dim"] },
  });
  snapshots.forEach((snap, i) => {
    table.push([chalk.dim(String(i + 1)), fmtDate(snap.mtime.toISOString()), chalk.dim(snap.filename)]);
  });
  console.log(table.toString() + "\n");
}

export function renderMigrationSuggestions(suggestions) {
  if (!suggestions.length) return;
  console.log(chalk.bold("  Suggested Fixes\n"));
  for (const s of suggestions) {
    console.log(chalk.dim("  ┌─ ") + chalk.yellow(s.title));
    for (const line of s.code.split("\n")) console.log(chalk.dim("  │  ") + chalk.white(line));
    console.log(chalk.dim("  └─────────────────────────────────────────\n"));
  }
}

function fmtDate(iso) {
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}
