/**
 * Config reader for schema-drift.
 * Reads .schemadriftrc or schemadrift key in package.json.
 */
import { cosmiconfig } from "cosmiconfig";

const explorer = cosmiconfig("schemadrift");

export const DEFAULTS = { sampleSize: 500, label: "default" };

export async function readConfig() {
  try {
    const result = await explorer.search();
    if (result && result.config) return { ...DEFAULTS, ...result.config };
  } catch {}
  return { ...DEFAULTS };
}

export function validateConnectionConfig(type, config) {
  const errors = [];
  if (!config) {
    errors.push(`No ${type} connection config found`);
    return errors;
  }
  if (!config.database) errors.push(`connections.${type}.database is required`);
  if (type === "mysql" && !config.user && !config.username) {
    errors.push("connections.mysql.user is required");
  }
  if (type === "mongodb" && !config.uri && !config.host) {
    errors.push("connections.mongodb.uri or connections.mongodb.host is required");
  }
  return errors;
}

export function resolveConnectionConfig(type, fileConfig, cliOpts = {}) {
  const envPrefix = type === "mysql" ? "MYSQL" : "MONGODB";
  const fromEnv   = {};
  if (process.env[`${envPrefix}_HOST`])     fromEnv.host     = process.env[`${envPrefix}_HOST`];
  if (process.env[`${envPrefix}_PORT`])     fromEnv.port     = Number(process.env[`${envPrefix}_PORT`]);
  if (process.env[`${envPrefix}_USER`])     fromEnv.user     = process.env[`${envPrefix}_USER`];
  if (process.env[`${envPrefix}_PASSWORD`]) fromEnv.password = process.env[`${envPrefix}_PASSWORD`];
  if (process.env[`${envPrefix}_DATABASE`]) fromEnv.database = process.env[`${envPrefix}_DATABASE`];
  if (type === "mongodb" && process.env.MONGODB_URI) fromEnv.uri = process.env.MONGODB_URI;
  return { ...fromEnv, ...(fileConfig?.connections?.[type] || {}), ...cliOpts };
}
