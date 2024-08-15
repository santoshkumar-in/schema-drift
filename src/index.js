#!/usr/bin/env node
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import path from "path";
import { Command } from "commander";
import chalk from "chalk";
import { snapshotCommand } from "./commands/snapshot.js";
import { diffCommand }     from "./commands/diff.js";
import { statusCommand }   from "./commands/status.js";
import { listCommand }     from "./commands/list.js";
import { readConfig }      from "./utils/config.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(path.join(__dirname, "../package.json"), "utf8"));
const program = new Command();

program.name("schema-drift").description("Database schema drift detector for polyglot Node.js stacks").version(pkg.version, "-v, --version");

program.command("snapshot").alias("snap").description("Capture the current schema of MySQL and/or MongoDB")
  .option("--db <type>", "database to snapshot: mysql | mongodb (default: both)")
  .option("--label <n>", "snapshot label e.g. production, staging")
  .option("--mysql-host <host>").option("--mysql-port <port>").option("--mysql-user <user>")
  .option("--mysql-password <pass>").option("--mysql-database <db>")
  .option("--mongo-uri <uri>").option("--mongo-host <host>").option("--mongo-port <port>")
  .option("--mongo-user <user>").option("--mongo-password <pass>").option("--mongo-database <db>")
  .option("--sample-size <n>", "documents to sample per MongoDB collection")
  .action(async (opts) => { await snapshotCommand(opts); });

program.command("diff").description("Compare two snapshots and report schema drift")
  .option("--db <type>").option("--label <n>").option("--from <file>").option("--to <file>")
  .option("--no-suggestions", "skip migration suggestions").option("--ci", "exit 1 if errors found")
  .action(async (opts) => { await diffCommand(opts); });

program.command("status").description("Quick health check — last snapshot age and drift severity")
  .option("--label <n>").action(async (opts) => { await statusCommand(opts); });

program.command("list").alias("ls").description("List all saved snapshots")
  .option("--db <type>").option("--label <n>").action(async (opts) => { await listCommand(opts); });

program.addHelpText("after", `
${chalk.bold("Examples:")}
  ${chalk.cyan("schema-drift snapshot")}                  Snapshot both MySQL and MongoDB
  ${chalk.cyan("schema-drift snapshot --db mysql")}       Snapshot MySQL only
  ${chalk.cyan("schema-drift diff")}                      Diff the two most recent snapshots
  ${chalk.cyan("schema-drift diff --ci")}                 Diff and exit 1 if errors found
  ${chalk.cyan("schema-drift status")}                    Quick health summary
  ${chalk.cyan("schema-drift list")}                      List all saved snapshots

${chalk.bold("Config:")}  Place a ${chalk.yellow(".schemadriftrc")} file or ${chalk.yellow("schemadrift")} key in package.json
`);
program.parse();
