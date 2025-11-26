// server.js
const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const {
  PORT = 8199,
  MYSQL_HOST,
  MYSQL_PORT = 3306,
  MYSQL_USER,
  MYSQL_PASSWORD,
  MYSQL_DATABASE,
} = process.env;

if (!MYSQL_HOST || !MYSQL_USER || !MYSQL_PASSWORD || !MYSQL_DATABASE) {
  console.error('❌ Missing MySQL env: MYSQL_HOST / MYSQL_USER / MYSQL_PASSWORD / MYSQL_DATABASE');
  process.exit(1);
}

const mysql = require('mysql2/promise');

let pool;
async function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      host: MYSQL_HOST,
      port: Number(MYSQL_PORT),
      user: MYSQL_USER,
      password: MYSQL_PASSWORD,
      database: MYSQL_DATABASE,
      connectionLimit: 10,
      namedPlaceholders: true,
      dateStrings: false,
    });
    // Ensure tables exist (idempotent)
    await initSchema();
  }
  return pool;
}

async function initSchema() {
  const p = await pool.getConnection();
  try {
    // notes table (matches your frontend/Node API)
    await p.query(`
      CREATE TABLE IF NOT EXISTS notes (
        id        BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        title     VARCHAR(120)    NOT NULL,
        course    VARCHAR(32)     NOT NULL,
        content   TEXT            NOT NULL,
        createdAt DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        updatedAt DATETIME(3)     NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        edits     INT UNSIGNED    NOT NULL DEFAULT 0,
        PRIMARY KEY (id),
        KEY idx_course (course)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);

    // classes table (8 columns exactly as you provided)
    await p.query(`
      CREATE TABLE IF NOT EXISTS classes (
        id          BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        Subject1    VARCHAR(16)     NOT NULL,
        Catalog1    VARCHAR(32)     NOT NULL,
        Long_Title  VARCHAR(255)    NOT NULL,
        Column4     VARCHAR(255)    NULL,
        Min_Units   DECIMAL(4,1)    NULL,
        Max_Units   DECIMAL(4,1)    NULL,
        CS_Number   VARCHAR(32)     NULL,
        Comp_Units  DECIMAL(4,1)    NULL,
        PRIMARY KEY (id),
        KEY idx_subject_catalog (Subject1, Catalog1),
        KEY idx_title (Long_Title)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    `);
  } finally {
    p.release();
  }
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

const LIMITS = {
  titleMax: 120,
  courseMax: 32,
  contentMax: 5000,
  listMax: 100,
  maxEditsPerNote: 5,
};
const COURSE_RE = /^[A-Z0-9][A-Z0-9_-]{0,31}$/i;

const safe = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const trimTo = (s, n) => String(s ?? '').trim().slice(0, n);

function validateNewNote(payload) {
  const errors = [];
  const title = trimTo(payload.title, LIMITS.titleMax);
  const course = trimTo(payload.course, LIMITS.courseMax);
  const content = trimTo(payload.content, LIMITS.contentMax);

  if (!title) errors.push('title required');
  if (!course) errors.push('course required');
  if (!content) errors.push('content required');

  if (title.length > LIMITS.titleMax) errors.push('title too long');
  if (course.length > LIMITS.courseMax) errors.push('course too long');
  if (content.length > LIMITS.contentMax) errors.push('content too long');

  if (course && !COURSE_RE.test(course)) {
    errors.push('course must be alphanumeric with "-" or "_"');
  }
  return { errors, title, course, content };
}

function validateEditNote(payload) {
  const updates = {};
  const errors = [];
  if ('title' in payload) {
    updates.title = trimTo(payload.title, LIMITS.titleMax);
    if (!updates.title) errors.push('title cannot be empty');
  }
  if ('course' in payload) {
    updates.course = trimTo(payload.course, LIMITS.courseMax);
    if (!updates.course) errors.push('course cannot be empty');
    else if (!COURSE_RE.test(updates.course)) errors.push('course must be alphanumeric with "-" or "_"');
  }
  if ('content' in payload) {
    updates.content = trimTo(payload.content, LIMITS.contentMax);
    if (!updates.content) errors.push('content cannot be empty');
  }
  return { errors, updates };
}

// ---------- Health ----------
app.get('/api/health', safe(async (_req, res) => {
  const pool = await getPool();
  const [rows] = await pool.query('SELECT VERSION() AS version');
  res.json({
    ok: true,
    service: 'studylink-api',
    db: 'mysql',
    version: rows[0]?.version || null,
    timestamp: new Date().toISOString(),
  });
}));

// ---------- Notes ----------
app.get('/api/notes', safe(async (req, res) => {
  const pool = await getPool();
  const course = (req.query.course ?? '').toString().trim();
  let limit = Number(req.query.limit ?? 25);
  let offset = Number(req.query.offset ?? 0);
  if (!Number.isFinite(limit) || limit <= 0) limit = 25;
  if (limit > LIMITS.listMax) limit = LIMITS.listMax;
  if (!Number.isFinite(offset) || offset < 0) offset = 0;

  let sql, params;
  if (course) {
    sql = `SELECT id, title, course, content, createdAt, updatedAt, edits
           FROM notes WHERE course = ? ORDER BY id DESC LIMIT ? OFFSET ?`;
    params = [course, limit, offset];
  } else {
    sql = `SELECT id, title, course, content, createdAt, updatedAt, edits
           FROM notes ORDER BY id DESC LIMIT ? OFFSET ?`;
    params = [limit, offset];
  }
  const [rows] = await pool.query(sql, params);
  res.json(rows);
}));

app.post('/api/notes', safe(async (req, res) => {
  const { errors, title, course, content } = validateNewNote(req.body || {});
  if (errors.length) return res.status(400).json({ error: 'validation_failed', details: errors });

  const pool = await getPool();
  const now = new Date();
  const [result] = await pool.query(
    `INSERT INTO notes (title, course, content, createdAt, updatedAt, edits)
     VALUES (?, ?, ?, ?, ?, 0)`,
    [title, course, content, now, now]
  );
  const id = result.insertId;
  const [rows] = await pool.query(`SELECT * FROM notes WHERE id = ?`, [id]);
  res.status(201).json(rows[0]);
}));

const updateNoteHandler = safe(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'invalid_id' });

  const pool = await getPool();
  const [[current]] = await pool.query(`SELECT * FROM notes WHERE id = ?`, [id]);
  if (!current) return res.status(404).json({ error: 'not_found' });
  if (current.edits >= LIMITS.maxEditsPerNote) {
    return res.status(409).json({ error: 'edit_limit_reached', message: `Max edits ${LIMITS.maxEditsPerNote}` });
  }

  const { errors, updates } = validateEditNote(req.body || {});
  if (errors.length) return res.status(400).json({ error: 'validation_failed', details: errors });
  if (!Object.keys(updates).length) return res.status(400).json({ error: 'no_updates_provided' });

  const fields = [];
  const params = [];
  if (updates.title != null) { fields.push('title = ?'); params.push(updates.title); }
  if (updates.course != null) { fields.push('course = ?'); params.push(updates.course); }
  if (updates.content != null) { fields.push('content = ?'); params.push(updates.content); }
  fields.push('updatedAt = ?'); params.push(new Date());
  params.push(id);

  await pool.query(`UPDATE notes SET ${fields.join(', ')}, edits = edits + 1 WHERE id = ?`, params);
  const [[after]] = await pool.query(`SELECT * FROM notes WHERE id = ?`, [id]);
  res.json(after);
});

app.put('/api/notes/:id', updateNoteHandler);
app.patch('/api/notes/:id', updateNoteHandler);

app.delete('/api/notes/:id', safe(async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'invalid_id' });
  const pool = await getPool();
  const [result] = await pool.query(`DELETE FROM notes WHERE id = ?`, [id]);
  if (result.affectedRows === 0) return res.status(404).json({ error: 'not_found' });
  res.status(204).end();
}));

// ---------- Classes (8-column schema) ----------

// GET /api/classes?subject=AMCS&catalog=125&q=biology&limit=25&offset=0
app.get('/api/classes', safe(async (req, res) => {
  const pool = await getPool();
  let { subject, catalog, q } = req.query;
  let limit = Number(req.query.limit ?? 25);
  let offset = Number(req.query.offset ?? 0);
  if (!Number.isFinite(limit) || limit <= 0) limit = 25;
  if (limit > 200) limit = 200;
  if (!Number.isFinite(offset) || offset < 0) offset = 0;

  const where = [];
  const params = [];
  if (subject) { where.push('Subject1 = ?'); params.push(String(subject)); }
  if (catalog) { where.push('Catalog1 = ?'); params.push(String(catalog)); }
  if (q) { where.push('(Long_Title LIKE ? OR Subject1 LIKE ? OR Catalog1 LIKE ?)'); params.push(`%${q}%`, `%${q}%`, `%${q}%`); }

  const sql = `
    SELECT id, Subject1, Catalog1, Long_Title, Column4, Min_Units, Max_Units, CS_Number, Comp_Units
    FROM classes
    ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
    ORDER BY Subject1, Catalog1
    LIMIT ? OFFSET ?`;
  params.push(limit, offset);

  const [rows] = await pool.query(sql, params);
  res.json(rows);
}));

// Optional: bulk insert your existing 8-value rows
// POST /api/classes/bulk  body: { rows: [ ["AMCS","125","Title","",3,3,"4",3], ... ] }
app.post('/api/classes/bulk', safe(async (req, res) => {
  const rows = Array.isArray(req.body?.rows) ? req.body.rows : null;
  if (!rows || !rows.length) return res.status(400).json({ error: 'no_rows' });

  const pool = await getPool();
  const sql = `
    INSERT INTO classes
      (Subject1, Catalog1, Long_Title, Column4, Min_Units, Max_Units, CS_Number, Comp_Units)
    VALUES ?`;
  // mysql2 format for bulk
  const values = rows.map(r => [
    String(r[0] ?? ''), String(r[1] ?? ''), String(r[2] ?? ''),
    r[3] == null ? null : String(r[3]),
    r[4] == null ? null : Number(r[4]),
    r[5] == null ? null : Number(r[5]),
    r[6] == null ? null : String(r[6]),
    r[7] == null ? null : Number(r[7]),
  ]);

  const [result] = await pool.query(sql, [values]);
  res.status(201).json({ inserted: result.affectedRows });
}));

// ---------- Serve built frontend ----------
const distDir = path.join(__dirname, 'studylink-Folder', 'studylink-frontend', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => res.sendFile(path.join(distDir, 'index.html')));
} else {
  console.warn('⚠️  Frontend dist not found at:', distDir);
}

// ---------- Errors ----------
app.use((err, _req, res, _next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'internal_error' });
});

// ---------- Start ----------
app.listen(Number(PORT), '0.0.0.0', async () => {
  await getPool();
  console.log(`✅ API listening on http://0.0.0.0:${PORT} (DB=mysql)`);
});
