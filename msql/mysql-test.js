// mysql-test.js (ESM)
import fs from 'node:fs';
import dotenv from 'dotenv';
import mysql from 'mysql2/promise';

// load .env.mysql explicitly
if (fs.existsSync('.env.mysql')) {
  dotenv.config({ path: '.env.mysql' });
}

const {
  MYSQL_HOST,
  MYSQL_PORT = '3306',
  MYSQL_USER,
  MYSQL_PASSWORD,
  MYSQL_DATABASE,
  MYSQL_CONN_LIMIT = '5',
} = process.env;

if (!MYSQL_USER || !MYSQL_PASSWORD || !MYSQL_DATABASE) {
  console.error('❌ Missing MYSQL_USER / MYSQL_PASSWORD / MYSQL_DATABASE in .env.mysql');
  process.exit(1);
}

async function main() {
  const pool = mysql.createPool({
    host: MYSQL_HOST || '127.0.0.1',
    port: Number(MYSQL_PORT),
    user: MYSQL_USER,
    password: MYSQL_PASSWORD,
    database: MYSQL_DATABASE,
    waitForConnections: true,
    connectionLimit: Number(MYSQL_CONN_LIMIT),
    queueLimit: 0,
  });

  // simple smoke tests
  const [ver] = await pool.query('SELECT VERSION() AS version');
  console.log('✅ Connected to MySQL, version:', ver[0].version);

  // create table if not exists
  await pool.query(`
    CREATE TABLE IF NOT EXISTS notes (
      id INT AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(120) NOT NULL,
      course VARCHAR(32) NOT NULL,
      content TEXT NOT NULL,
      createdAt DATETIME NOT NULL,
      updatedAt DATETIME NOT NULL,
      edits INT NOT NULL DEFAULT 0
    )
  `);
  console.log('✅ notes table ready');

  // insert a test row
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
  const [ins] = await pool.query(
    `INSERT INTO notes (title, course, content, createdAt, updatedAt, edits)
     VALUES (?, ?, ?, ?, ?, 0)`,
    ['MySQL Smoke Test', 'CS370', 'Inserted from mysql-test.js', now, now]
  );
  console.log('✅ inserted id:', ins.insertId);

  // read back last 3
  const [rows] = await pool.query(
    'SELECT id, title, course, createdAt FROM notes ORDER BY id DESC LIMIT 3'
  );
  console.log('📄 recent rows:', rows);

  await pool.end();
}

main().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
