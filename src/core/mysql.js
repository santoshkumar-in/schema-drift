/**
 * MySQL adapter — introspects table structure via information_schema.
 */
import mysql from "mysql2/promise";

export async function createMysqlConnection(config) {
  return mysql.createConnection({
    host:     config.host || "localhost",
    port:     config.port || 3306,
    user:     config.user || config.username,
    password: config.password || "",
    database: config.database,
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
