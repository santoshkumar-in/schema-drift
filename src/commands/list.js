import chalk from "chalk";
import fs from "fs";
import { listSnapshots, getStoreDir } from "../core/store.js";
import { renderSnapshotList }         from "../utils/render.js";
import { readConfig }                 from "../utils/config.js";

export async function listCommand(opts) {
  const fileConfig = await readConfig();
  const label      = opts.label || fileConfig.label || "default";
  if (!fs.existsSync(getStoreDir())) {
    console.log(chalk.yellow("\n  No snapshots found. Run schema-drift snapshot first.\n"));
    return;
  }
  if (!opts.db || opts.db === "mysql")   renderSnapshotList(listSnapshots(label, "mysql"),   label, "mysql");
  if (!opts.db || opts.db === "mongodb") renderSnapshotList(listSnapshots(label, "mongodb"), label, "mongodb");
}
