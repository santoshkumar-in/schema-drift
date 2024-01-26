#!/usr/bin/env node
import { Command } from "commander";
import chalk from "chalk";

const program = new Command();
program
  .name("schema-drift")
  .description("Database schema drift detector for polyglot Node.js stacks")
  .version("0.1.0");

program.addHelpText("after", `\n${chalk.dim("More commands coming soon.")}\n`);
program.parse();
