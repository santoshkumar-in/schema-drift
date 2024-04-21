/**
 * Snapshot store — saves and retrieves schema snapshots from .schema-drift/
 */
import fs   from "fs";
import path from "path";

const STORE_DIR  = ".schema-drift";
const INDEX_FILE = "index.json";

export function getStoreDir() {
  return path.join(process.cwd(), STORE_DIR);
}

export function ensureStoreDir() {
  const dir = getStoreDir();
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function saveSnapshot(snapshot, label = "default") {
  const dir       = ensureStoreDir();
  const safeLabel = label.replace(/[^a-zA-Z0-9_-]/g, "_");
  const ts        = snapshot.capturedAt.replace(/:/g, "-").replace(/\..+$/, "");
  const filename  = `${safeLabel}-${snapshot.type}-${ts}.json`;
  const filepath  = path.join(dir, filename);
  fs.writeFileSync(filepath, JSON.stringify(snapshot, null, 2), "utf8");
  updateIndex(label, snapshot.type, filepath, snapshot.capturedAt);
  return filepath;
}

export function loadSnapshot(filepath) {
  if (!fs.existsSync(filepath)) throw new Error(`Snapshot not found: ${filepath}`);
  return JSON.parse(fs.readFileSync(filepath, "utf8"));
}

export function getLatestSnapshotPath(label, type) {
  const index = readIndex();
  return index[indexKey(label, type)]?.path || null;
}

export function listSnapshots(label, type) {
  const dir = getStoreDir();
  if (!fs.existsSync(dir)) return [];
  const safeLabel = label.replace(/[^a-zA-Z0-9_-]/g, "_");
  const prefix    = `${safeLabel}-${type}-`;
  return fs.readdirSync(dir)
    .filter((f) => f.startsWith(prefix) && f.endsWith(".json"))
    .map((f) => {
      const filepath = path.join(dir, f);
      return { filename: f, filepath, mtime: fs.statSync(filepath).mtime };
    })
    .sort((a, b) => b.mtime - a.mtime);
}

export function getSnapshotPair(label, type) {
  const snapshots = listSnapshots(label, type);
  if (snapshots.length < 2) return null;
  return {
    previous: loadSnapshot(snapshots[1].filepath),
    current:  loadSnapshot(snapshots[0].filepath),
    previousPath: snapshots[1].filepath,
    currentPath:  snapshots[0].filepath,
  };
}

function indexKey(label, type) { return `${label}::${type}`; }

function readIndex() {
  const indexPath = path.join(getStoreDir(), INDEX_FILE);
  if (!fs.existsSync(indexPath)) return {};
  try { return JSON.parse(fs.readFileSync(indexPath, "utf8")); } catch { return {}; }
}

function updateIndex(label, type, filepath, capturedAt) {
  const dir       = ensureStoreDir();
  const indexPath = path.join(dir, INDEX_FILE);
  const index     = readIndex();
  const key       = indexKey(label, type);
  if (!index[key]) {
    index[key] = { path: filepath, capturedAt, history: [] };
  } else {
    index[key].history = [
      { path: index[key].path, capturedAt: index[key].capturedAt },
      ...(index[key].history || []),
    ].slice(0, 9);
    index[key].path = filepath;
    index[key].capturedAt = capturedAt;
  }
  fs.writeFileSync(indexPath, JSON.stringify(index, null, 2), "utf8");
}
