
// db.mysql.js
// CommonJS MySQL helper with auto-init for all required tables.
const mysql = require('mysql2/promise');

const {
  MYSQL_HOST = '127.0.0.1',
  MYSQL_PORT = 3306,
  MYSQL_USER,
  MYSQL_PASSWORD,
  MYSQL_DATABASE,
  MYSQL_CONN_LIMIT = 10,
} = process.env;

if (!MYSQL_HOST || !MYSQL_USER || !MYSQL_DATABASE) {
  throw new Error('Missing MySQL env vars: MYSQL_HOST, MYSQL_USER, MYSQL_DATABASE');
}

const pool = mysql.createPool({
  host: MYSQL_HOST,
  port: Number(MYSQL_PORT),
  user: MYSQL_USER,
  password: MYSQL_PASSWORD,
  database: MYSQL_DATABASE,
  waitForConnections: true,
  connectionLimit: Number(MYSQL_CONN_LIMIT),
  timezone: 'Z',
});

async function init() {
  const conn = await pool.getConnection();
  try {
    // notes (supports edits + timestamps)
    await conn.query(`
      CREATE TABLE IF NOT EXISTS notes (
        id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        title      VARCHAR(200)    NOT NULL,
        course     VARCHAR(50)     NOT NULL,
        content    MEDIUMTEXT      NOT NULL,
        createdAt  DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        updatedAt  DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        edits      INT UNSIGNED    NOT NULL DEFAULT 0,
        PRIMARY KEY (id),
        KEY idx_course (course),
        KEY idx_created (createdAt)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // users (.edu auth)
    await conn.query(`
      CREATE TABLE IF NOT EXISTS User (
        UserNameID   VARCHAR(16)  NOT NULL PRIMARY KEY,
        email        VARCHAR(255) NOT NULL UNIQUE,
        passwordhash VARCHAR(255) NOT NULL,
        createdAt    DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // raw file storage
    await conn.query(`
      CREATE TABLE IF NOT EXISTS image_store (
        id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        image_name  VARCHAR(255)    NOT NULL,
        image_data  LONGBLOB        NOT NULL,
        PRIMARY KEY (id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // file metadata / owner / class relation
    await conn.query(`
      CREATE TABLE IF NOT EXISTS Note_Files (
        id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        ownerID     VARCHAR(16)     NOT NULL,
        fileID      VARCHAR(32)     NOT NULL,
        fileType    VARCHAR(16),
        size        VARCHAR(16),
        LastUpdated DATETIME(3)     NOT NULL,
        classId     VARCHAR(32)     NULL,
        PRIMARY KEY (id),
        KEY idx_owner (ownerID),
        KEY idx_file (fileID)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // bookmarks
    await conn.query(`
      CREATE TABLE IF NOT EXISTS bookmarks (
        id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        userId     VARCHAR(16)     NOT NULL,
        fileId     VARCHAR(32)     NOT NULL,
        createdAt  DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        PRIMARY KEY (id),
        UNIQUE KEY uniq_user_file (userId, fileId)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // classes (fields referenced by queries)
    await conn.query(`
      CREATE TABLE IF NOT EXISTS classes (
        id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        Subject1    VARCHAR(16)     NOT NULL,
        Catalog1    VARCHAR(32)     NOT NULL,
        Long_Title  VARCHAR(255)    NOT NULL,
        CS_Number   VARCHAR(32)     NULL,
        Min_Units   DECIMAL(4,1)    NULL,
        Max_Units   DECIMAL(4,1)    NULL,
        Comp_Units  DECIMAL(4,1)    NULL,
        PRIMARY KEY (id),
        KEY idx_subject_catalog (Subject1, Catalog1),
        KEY idx_title (Long_Title)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
  } finally {
    conn.release();
  }
}
init().catch(err => {
  console.error('MySQL init error:', err);
  process.exit(1);
});

async function all(sql, params = []) {
  const [rows] = await pool.query(sql, params);
  return rows;
}

async function run(sql, params = []) {
  const [res] = await pool.query(sql, params);
  return {
    lastInsertRowid: res.insertId ?? null,
    insertId: res.insertId ?? null,
    affectedRows: res.affectedRows ?? 0,
    changes: res.affectedRows ?? 0,
    raw: res,
  };
}

module.exports = { all, run, pool };
