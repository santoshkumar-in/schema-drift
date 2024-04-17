/**
 * MongoDB adapter — statistical schema inference via document sampling.
 *
 * Core algorithm: sample documents, walk each one to extract field paths,
 * compute frequency and type distributions per field.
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

export async function inferCollectionSchema(client, dbName, collectionName, sampleSize = DEFAULT_SAMPLE_SIZE) {
  const db         = client.db(dbName);
  const collection = db.collection(collectionName);
  const docs       = await collection.aggregate([{ $sample: { size: sampleSize } }]).toArray();
  const total      = docs.length;
  const fieldCounts = new Map();

  for (const doc of docs) {
    const seen = new Set();
    for (const [path, type] of walkDocument(doc)) {
      if (path === "_id" || seen.has(path)) continue;
      seen.add(path);
      if (!fieldCounts.has(path)) fieldCounts.set(path, { count: 0, types: new Map() });
      const entry = fieldCounts.get(path);
      entry.count++;
      if (type !== null) entry.types.set(type, (entry.types.get(type) || 0) + 1);
    }
  }

  const fields = {};
  for (const [path, { count, types }] of fieldCounts) {
    const typeObj = {};
    for (const [type, cnt] of types) typeObj[type] = cnt;
    fields[path] = {
      count, total,
      frequency: total > 0 ? Math.round((count / total) * 10000) / 100 : 0,
      types: typeObj,
    };
  }

  return {
    sampleSize: total,
    documentCount: await collection.estimatedDocumentCount(),
    fields,
  };
}

export async function snapshotMongo(config) {
  const dbName     = config.database;
  const sampleSize = config.sampleSize || DEFAULT_SAMPLE_SIZE;
  const client     = await createMongoClient(config);
  try {
    const collections = await getMongoCollections(client, dbName);
    const schema      = {};
    for (const col of collections) {
      schema[col] = await inferCollectionSchema(client, dbName, col, sampleSize);
    }
    return {
      type: "mongodb", database: dbName,
      capturedAt: new Date().toISOString(),
      collectionCount: collections.length, schema,
    };
  } finally {
    await client.close();
  }
}
