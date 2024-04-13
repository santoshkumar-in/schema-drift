/**
 * MongoDB adapter — statistical schema inference via document sampling.
 */
import { MongoClient } from "mongodb";

const DEFAULT_SAMPLE_SIZE = 500;

export async function createMongoClient(config) {
  const uri = config.uri || buildMongoUri(config);
  const client = new MongoClient(uri, {
    serverSelectionTimeoutMS: config.connectTimeout || 10000,
    connectTimeoutMS: config.connectTimeout || 10000,
  });
  await client.connect();
  return client;
}

function buildMongoUri(config) {
  const host = config.host || "localhost";
  const port = config.port || 27017;
  const user = config.user || config.username;
  const pass = config.password || "";
  if (user) return `mongodb://${encodeURIComponent(user)}:${encodeURIComponent(pass)}@${host}:${port}`;
  return `mongodb://${host}:${port}`;
}

export async function getMongoCollections(client, dbName) {
  const db   = client.db(dbName);
  const list = await db.listCollections().toArray();
  return list.filter((c) => c.type === "collection").map((c) => c.name).sort();
}

function isSpecialMongoType(value) {
  return value?._bsontype !== undefined || value instanceof Date;
}

function getMongoType(value) {
  if (value === null)             return "null";
  if (value instanceof Date)      return "date";
  if (value?._bsontype === "ObjectId")  return "objectId";
  if (value?._bsontype === "Decimal128") return "decimal";
  if (value?._bsontype === "Long")       return "long";
  switch (typeof value) {
    case "string":  return "string";
    case "number":  return Number.isInteger(value) ? "integer" : "double";
    case "boolean": return "boolean";
    default:        return typeof value;
  }
}

export function* walkDocument(obj, prefix = "") {
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value === null || value === undefined) {
      yield [path, null];
    } else if (Array.isArray(value)) {
      yield [path, "array"];
      if (value.length > 0 && typeof value[0] === "object" && value[0] !== null && !Array.isArray(value[0])) {
        yield* walkDocument(value[0], `${path}[]`);
      }
    } else if (typeof value === "object" && !(value instanceof Date) && !isSpecialMongoType(value)) {
      yield [path, "object"];
      yield* walkDocument(value, path);
    } else {
      yield [path, getMongoType(value)];
    }
  }
}
