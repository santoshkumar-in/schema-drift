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
