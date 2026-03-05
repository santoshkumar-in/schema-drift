/**
 * Config reader for schema-drift.
 *
 * Reads configuration from (in priority order):
 *   1. CLI flags (handled in index.js before reaching here)
 *   2. .schemadriftrc (JSON or YAML)
 *   3. schemadrift key in package.json
 *   4. schemadrift.config.js
 *   5. Hardcoded defaults
 *
 * Connection config shape:
 * {
 *   connections: {
 *     mysql: { host, port, user, password, database },
 *     mongodb: { uri, database } or { host, port, user, password, database }
 *   },
 *   sampleSize: 500,       // MongoDB sampling size
 *   label: "default",      // snapshot label
 *   storeDir: ".schema-drift"
 * }
 */

import { cosmiconfig } from "cosmiconfig";

const explorer = cosmiconfig("schemadrift");

export const DEFAULTS = {
  sampleSize: 500,
  label:      "default",
};

/**
 * Loads config from disk and merges with defaults.
 * Returns null for connection configs — those must be provided explicitly.
 */
export async function readConfig() {
  const result = await explorer.search();
  if (result && result.config) {
    return { ...DEFAULTS, ...result.config };
  }
  return { ...DEFAULTS };
}

/**
 * Validates that a connection config has all required fields.
 * Returns an array of error strings (empty = valid).
 */
export function validateConnectionConfig(type, config) {
  const errors = [];

  if (!config) {
    errors.push(`No ${type} connection config found. Add a connections.${type} block to your .schemadriftrc`);
    return errors;
  }

  if (!config.database) {
    errors.push(`connections.${type}.database is required`);
  }

  if (type === "mysql") {
    if (!config.user && !config.username) {
      errors.push("connections.mysql.user is required");
    }
  }

  if (type === "mongodb") {
    if (!config.uri && !config.host) {
      errors.push("connections.mongodb.uri or connections.mongodb.host is required");
    }
  }

  return errors;
}

/**
 * Merges connection config from multiple sources in priority order:
 *   CLI options > config file > environment variables
 */
export function resolveConnectionConfig(type, fileConfig, cliOpts = {}) {
  const envPrefix = type === "mysql" ? "MYSQL" : "MONGODB";

  const fromEnv = {};
  if (process.env[`${envPrefix}_HOST`])     fromEnv.host     = process.env[`${envPrefix}_HOST`];
  if (process.env[`${envPrefix}_PORT`])     fromEnv.port     = Number(process.env[`${envPrefix}_PORT`]);
  if (process.env[`${envPrefix}_USER`])     fromEnv.user     = process.env[`${envPrefix}_USER`];
  if (process.env[`${envPrefix}_PASSWORD`]) fromEnv.password = process.env[`${envPrefix}_PASSWORD`];
  if (process.env[`${envPrefix}_DATABASE`]) fromEnv.database = process.env[`${envPrefix}_DATABASE`];
  if (type === "mongodb" && process.env.MONGODB_URI) fromEnv.uri = process.env.MONGODB_URI;

  // Strip undefined values from cliOpts so they don't clobber file/env config
  const cleanCli = Object.fromEntries(
    Object.entries(cliOpts).filter(([, v]) => v !== undefined)
  );
  return {
    ...fromEnv,
    ...(fileConfig?.connections?.[type] || {}),
    ...cleanCli,
  };
}