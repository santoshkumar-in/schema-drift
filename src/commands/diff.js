import chalk from "chalk";
import { getSnapshotPair, loadSnapshot } from "../core/store.js";
import { diffSnapshots }             from "../core/differ.js";
import { generateSuggestions }       from "../core/suggestions.js";
import { renderDriftReport, renderMigrationSuggestions } from "../utils/render.js";
import { readConfig }                from "../utils/config.js";

export async function diffCommand(opts) {
  const fileConfig = await readConfig();
  const label      = opts.label || fileConfig.label || "default";
  const doMysql    = !opts.db || opts.db === "mysql";
  const doMongo    = !opts.db || opts.db === "mongodb";

  if (opts.from && opts.to) {
    runDiff(loadSnapshot(opts.from), loadSnapshot(opts.to), opts);
    return;
  }

  let didAnything = false;
  for (const [type, should] of [["mysql", doMysql], ["mongodb", doMongo]]) {
    if (!should) continue;
    const pair = getSnapshotPair(label, type);
    if (!pair) {
      console.log(chalk.yellow(`\n  No ${type} snapshot pair found for label "${label}". Run snapshot at least twice.\n`));
    } else {
      runDiff(pair.previous, pair.current, opts);
      didAnything = true;
    }
  }
  if (!didAnything) console.log(chalk.dim("\n  Run schema-drift snapshot first.\n"));
}

function runDiff(previous, current, opts) {
  const report = diffSnapshots(previous, current);
  renderDriftReport(report);
  if (!opts.noSuggestions && report.totalChanges > 0) {
    const suggestions = generateSuggestions(report);
    if (suggestions.length > 0) renderMigrationSuggestions(suggestions);
  }
  if (opts.ci && report.severity === "error") process.exit(1);
}
