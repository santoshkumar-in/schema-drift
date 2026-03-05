/**
 * `schema-drift snapshot` command.
 *
 * Connects to MySQL and/or MongoDB, captures the current schema state,
 * and saves it as a timestamped snapshot file in .schema-drift/.
 */

import chalk from "chalk";
import ora   from "ora";
import { snapshotMysql }    from "../core/mysql.js";
import { snapshotMongo }    from "../core/mongo.js";
import { saveSnapshot }     from "../core/store.js";
import { readConfig, resolveConnectionConfig, validateConnectionConfig } from "../utils/config.js";

export async function snapshotCommand(opts) {
  const fileConfig = await readConfig();
  const label      = opts.label || fileConfig.label || "default";
  const db         = opts.db;   // "mysql" | "mongodb" | undefined (both)

  const doMysql   = !db || db === "mysql";
  const doMongo   = !db || db === "mongodb";

  const results = [];

  // ── MySQL ──────────────────────────────────────────────────────────────────
  if (doMysql) {
    const mysqlCliOpts = {};
    if (opts.mysqlHost)     mysqlCliOpts.host     = opts.mysqlHost;
    if (opts.mysqlPort)     mysqlCliOpts.port     = Number(opts.mysqlPort);
    if (opts.mysqlUser)     mysqlCliOpts.user     = opts.mysqlUser;
    if (opts.mysqlPassword) mysqlCliOpts.password = opts.mysqlPassword;
    if (opts.mysqlDatabase) mysqlCliOpts.database = opts.mysqlDatabase;
    const mysqlConfig = resolveConnectionConfig("mysql", fileConfig, mysqlCliOpts);

    const errors = validateConnectionConfig("mysql", mysqlConfig);
    if (errors.length) {
      console.error(chalk.red("\n  MySQL config errors:"));
      errors.forEach((e) => console.error(chalk.dim(`    • ${e}`)));
      if (!doMongo) process.exit(1);
    } else {
      const spinner = ora({ text: chalk.dim("Connecting to MySQL…"), color: "blue" }).start();
      try {
        spinner.text = chalk.dim("Snapshotting MySQL schema…");
        const snapshot = await snapshotMysql(mysqlConfig);
        const filepath = saveSnapshot(snapshot, label);

        spinner.succeed(
          chalk.green("MySQL snapshot saved") +
          chalk.dim(` — ${snapshot.tableCount} tables`) +
          "\n  " + chalk.dim(filepath)
        );
        results.push({ type: "mysql", snapshot, filepath });
      } catch (err) {
        spinner.fail(chalk.red(`MySQL snapshot failed: ${err.message}`));
        if (!doMongo) process.exit(1);
      }
    }
  }

  // ── MongoDB ────────────────────────────────────────────────────────────────
  if (doMongo) {
    const mongoCliOpts = {};
    if (opts.mongoUri)      mongoCliOpts.uri        = opts.mongoUri;
    if (opts.mongoHost)     mongoCliOpts.host       = opts.mongoHost;
    if (opts.mongoPort)     mongoCliOpts.port       = Number(opts.mongoPort);
    if (opts.mongoUser)     mongoCliOpts.user       = opts.mongoUser;
    if (opts.mongoPassword) mongoCliOpts.password   = opts.mongoPassword;
    if (opts.mongoDatabase) mongoCliOpts.database   = opts.mongoDatabase;
    if (opts.sampleSize)    mongoCliOpts.sampleSize = Number(opts.sampleSize);
    const mongoConfig = resolveConnectionConfig("mongodb", fileConfig, mongoCliOpts);

    const errors = validateConnectionConfig("mongodb", mongoConfig);
    if (errors.length) {
      console.error(chalk.red("\n  MongoDB config errors:"));
      errors.forEach((e) => console.error(chalk.dim(`    • ${e}`)));
      process.exit(1);
    }

    const spinner = ora({ text: chalk.dim("Connecting to MongoDB…"), color: "blue" }).start();
    try {
      spinner.text = chalk.dim(`Sampling MongoDB collections (${mongoConfig.sampleSize || 500} docs each)…`);
      const snapshot = await snapshotMongo(mongoConfig);
      const filepath = saveSnapshot(snapshot, label);

      spinner.succeed(
        chalk.green("MongoDB snapshot saved") +
        chalk.dim(` — ${snapshot.collectionCount} collections`) +
        "\n  " + chalk.dim(filepath)
      );
      results.push({ type: "mongodb", snapshot, filepath });
    } catch (err) {
      spinner.fail(chalk.red(`MongoDB snapshot failed: ${err.message}`));
      process.exit(1);
    }
  }

  if (results.length > 0) {
    console.log(
      chalk.dim("\n  Run ") +
      chalk.cyan("schema-drift diff") +
      chalk.dim(" to compare with the previous snapshot.\n")
    );
  }
}