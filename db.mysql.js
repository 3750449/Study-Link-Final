// db.mysql.js
const mysql = require('mysql2/promise');

const {
  MYSQL_HOST='127.0.0.1',
  MYSQL_PORT=3306,
  MYSQL_USER,
  MYSQL_PASSWORD,
  MYSQL_DATABASE='dfwilliams', // or whatever schema you use
  MYSQL_CONN_LIMIT=5
} = process.env;

if (!MYSQL_USER || !MYSQL_PASSWORD || !MYSQL_DATABASE) {
  throw new Error('Missing MySQL env: MYSQL_USER / MYSQL_PASSWORD / MYSQL_DATABASE');
}

const pool = mysql.createPool({
  host: MYSQL_HOST,
  port: Number(MYSQL_PORT),
  user: MYSQL_USER,
  password: MYSQL_PASSWORD,
  database: MYSQL_DATABASE,
  waitForConnections: true,
  connectionLimit: Number(MYSQL_CONN_LIMIT),
});

async function init() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS notes (
      id        BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      title     VARCHAR(255)    NOT NULL,
      course    VARCHAR(64)     NOT NULL,
      content   TEXT            NOT NULL,
      createdAt DATETIME        NOT NULL,
      updatedAt DATETIME        NOT NULL,
      edits     INT             NOT NULL DEFAULT 0,
      PRIMARY KEY (id),
      INDEX idx_course (course)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);
}
init().catch(console.error);

module.exports = { pool };
