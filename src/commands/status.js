import chalk from "chalk";
import { listSnapshots, getSnapshotPair } from "../core/store.js";
import { diffSnapshots }  from "../core/differ.js";
import { readConfig }     from "../utils/config.js";

const COLORS = { none: chalk.green, info: chalk.cyan, warning: chalk.yellow, error: chalk.red };
const ICONS  = { none: "✓", info: "→", warning: "⚠", error: "✖" };

function formatAge(ms) {
  const min = Math.floor(ms / 60000), hr = Math.floor(ms / 3600000), day = Math.floor(ms / 86400000);
  if (min < 60) return `${min}m ago`;
  if (hr  < 24) return `${hr}h ago`;
  return `${day}d ago`;
}

export async function statusCommand(opts) {
  const fileConfig = await readConfig();
  const label      = opts.label || fileConfig.label || "default";
  console.log(chalk.bold(`\n  Schema Drift Status — label: ${label}\n`));

  for (const type of ["mysql", "mongodb"]) {
    const snapshots = listSnapshots(label, type);
    const typeLine  = chalk.bold(type.toUpperCase().padEnd(10));
    if (snapshots.length === 0) {
      console.log(`  ${typeLine}` + chalk.dim("No snapshots yet. Run schema-drift snapshot --db " + type));
      continue;
    }
    const latest    = snapshots[0];
    const ageMs     = Date.now() - latest.mtime.getTime();
    const stale     = ageMs > 7 * 24 * 60 * 60 * 1000;
    const ageLabel  = formatAge(ageMs);
    const snapInfo  = chalk.dim("Last snapshot: ") + (stale ? chalk.yellow(ageLabel) : chalk.dim(ageLabel)) + chalk.dim(` (${snapshots.length} total)`);

    if (snapshots.length < 2) {
      console.log(`  ${typeLine}${snapInfo}`);
      console.log(chalk.dim("            Need at least 2 snapshots to detect drift.\n"));
      continue;
    }
    const pair = getSnapshotPair(label, type);
    let driftLine = "";
    try {
      const report = diffSnapshots(pair.previous, pair.current);
      driftLine = chalk.dim("  Drift:    ") + COLORS[report.severity](`${ICONS[report.severity]}  ${report.severity.toUpperCase()}`) + chalk.dim(` — ${report.totalChanges} change${report.totalChanges !== 1 ? "s" : ""}`);
    } catch { driftLine = chalk.dim("  Drift:    unable to compute"); }

    console.log(`  ${typeLine}${snapInfo}`);
    console.log(driftLine + "\n");
  }
  console.log(chalk.dim("  Run ") + chalk.cyan("schema-drift diff") + chalk.dim(" to see the full report.\n"));
}
