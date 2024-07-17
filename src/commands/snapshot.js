/**
 * schema-drift snapshot command
 */
import chalk from "chalk";
import ora   from "ora";
import { snapshotMysql }  from "../core/mysql.js";
import { snapshotMongo }  from "../core/mongo.js";
import { saveSnapshot }   from "../core/store.js";
import { readConfig, resolveConnectionConfig, validateConnectionConfig } from "../utils/config.js";

export async function snapshotCommand(opts) {
  const fileConfig = await readConfig();
  const label      = opts.label || fileConfig.label || "default";
  const doMysql    = !opts.db || opts.db === "mysql";
  const doMongo    = !opts.db || opts.db === "mongodb";

  if (doMysql) {
    const cfg    = resolveConnectionConfig("mysql", fileConfig, {
      host: opts.mysqlHost, port: opts.mysqlPort ? Number(opts.mysqlPort) : undefined,
      user: opts.mysqlUser, password: opts.mysqlPassword, database: opts.mysqlDatabase,
    });
    const errors = validateConnectionConfig("mysql", cfg);
    if (errors.length) {
      console.error(chalk.red("\n  MySQL config errors:"));
      errors.forEach((e) => console.error(chalk.dim(`    • ${e}`)));
      if (!doMongo) process.exit(1);
    } else {
      const spinner = ora({ text: chalk.dim("Snapshotting MySQL…"), color: "blue" }).start();
      try {
        const snapshot = await snapshotMysql(cfg);
        const filepath = saveSnapshot(snapshot, label);
        spinner.succeed(chalk.green("MySQL snapshot saved") + chalk.dim(` — ${snapshot.tableCount} tables\n  ${filepath}`));
      } catch (err) {
        spinner.fail(chalk.red(`MySQL snapshot failed: ${err.message}`));
        if (!doMongo) process.exit(1);
      }
    }
  }

  if (doMongo) {
    const cfg    = resolveConnectionConfig("mongodb", fileConfig, {
      uri: opts.mongoUri, host: opts.mongoHost, port: opts.mongoPort ? Number(opts.mongoPort) : undefined,
      user: opts.mongoUser, password: opts.mongoPassword, database: opts.mongoDatabase,
      sampleSize: opts.sampleSize ? Number(opts.sampleSize) : fileConfig.sampleSize,
    });
    const errors = validateConnectionConfig("mongodb", cfg);
    if (errors.length) {
      console.error(chalk.red("\n  MongoDB config errors:"));
      errors.forEach((e) => console.error(chalk.dim(`    • ${e}`)));
      process.exit(1);
    }
    const spinner = ora({ text: chalk.dim("Snapshotting MongoDB…"), color: "blue" }).start();
    try {
      const snapshot = await snapshotMongo(cfg);
      const filepath = saveSnapshot(snapshot, label);
      spinner.succeed(chalk.green("MongoDB snapshot saved") + chalk.dim(` — ${snapshot.collectionCount} collections\n  ${filepath}`));
    } catch (err) {
      spinner.fail(chalk.red(`MongoDB snapshot failed: ${err.message}`));
      process.exit(1);
    }
  }

  console.log(chalk.dim("\n  Run ") + chalk.cyan("schema-drift diff") + chalk.dim(" to compare with the previous snapshot.\n"));
}
