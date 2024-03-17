/**
 * MySQL adapter — introspects table structure via information_schema.
 * Never reads actual row data.
 */
import mysql from "mysql2/promise";

export async function createMysqlConnection(config) {
  return mysql.createConnection({
    host:     config.host     || "localhost",
    port:     config.port     || 3306,
    user:     config.user     || config.username,
    password: config.password || "",
    database: config.database,
    ssl:      config.ssl,
    connectTimeout: config.connectTimeout || 10000,
  });
}

export async function getMysqlTables(connection) {
  const [rows] = await connection.execute(
    `SELECT TABLE_NAME FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE'
     ORDER BY TABLE_NAME`
  );
  return rows.map((r) => r.TABLE_NAME);
}

export async function getMysqlColumns(connection, tableName) {
  const [rows] = await connection.execute(
    `SELECT COLUMN_NAME AS name, COLUMN_TYPE AS type,
            IS_NULLABLE AS nullable, COLUMN_DEFAULT AS defaultValue,
            EXTRA AS extra, COLUMN_KEY AS \`key\`, ORDINAL_POSITION AS position
     FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?
     ORDER BY ORDINAL_POSITION`,
    [tableName]
  );
  return rows.map((r) => ({
    name: r.name, type: r.type, nullable: r.nullable === "YES",
    defaultValue: r.defaultValue, extra: r.extra || null,
    key: r.key || null, position: r.position,
  }));
}

export async function getMysqlIndexes(connection, tableName) {
  const [rows] = await connection.execute(
    `SELECT INDEX_NAME AS indexName, COLUMN_NAME AS columnName,
            NON_UNIQUE AS nonUnique, SEQ_IN_INDEX AS seq
     FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?
     ORDER BY INDEX_NAME, SEQ_IN_INDEX`,
    [tableName]
  );
  const indexMap = new Map();
  for (const row of rows) {
    if (!indexMap.has(row.indexName)) {
      indexMap.set(row.indexName, {
        name: row.indexName, columns: [],
        unique: row.nonUnique === 0, primary: row.indexName === "PRIMARY",
      });
    }
    indexMap.get(row.indexName).columns.push(row.columnName);
  }
  return [...indexMap.values()];
}

export async function getMysqlRowCounts(connection) {
  const [rows] = await connection.execute(
    `SELECT TABLE_NAME AS tableName, TABLE_ROWS AS rowCount
     FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE'`
  );
  const counts = {};
  for (const r of rows) counts[r.tableName] = r.rowCount || 0;
  return counts;
}

export async function snapshotMysql(config) {
  const connection = await createMysqlConnection(config);
  try {
    const tables    = await getMysqlTables(connection);
    const rowCounts = await getMysqlRowCounts(connection);
    const schema    = {};
    for (const table of tables) {
      const [columns, indexes] = await Promise.all([
        getMysqlColumns(connection, table),
        getMysqlIndexes(connection, table),
      ]);
      schema[table] = { columns, indexes, rowCount: rowCounts[table] || 0 };
    }
    return {
      type: "mysql", database: config.database,
      capturedAt: new Date().toISOString(),
      tableCount: tables.length, schema,
    };
  } finally {
    await connection.end();
  }
}
