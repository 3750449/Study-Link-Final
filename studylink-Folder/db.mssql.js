// db.mysql.js
import mysql from 'mysql2/promise';

const {
  MYSQL_HOST = '127.0.0.1',
  MYSQL_PORT = '3306',
  MYSQL_USER,
  MYSQL_PASSWORD,
  MYSQL_DATABASE = 'dfwilliams',
  MYSQL_CONN_LIMIT = '5',
} = process.env;

if (!MYSQL_USER || !MYSQL_PASSWORD) {
  throw new Error('Missing MYSQL_USER / MYSQL_PASSWORD env');
}

export const pool = mysql.createPool({
  host: MYSQL_HOST,
  port: Number(MYSQL_PORT),
  user: MYSQL_USER,
  password: MYSQL_PASSWORD,
  database: MYSQL_DATABASE,
  connectionLimit: Number(MYSQL_CONN_LIMIT),
  timezone: 'Z',
});

// CRUD helpers the server will call
export async function listNotes({ course, limit = 25, offset = 0 }) {
  if (course) {
    const [rows] = await pool.query(
      'SELECT * FROM notes WHERE course = ? ORDER BY id DESC LIMIT ? OFFSET ?',
      [course, Number(limit), Number(offset)]
    );
    return rows;
  }
  const [rows] = await pool.query(
    'SELECT * FROM notes ORDER BY id DESC LIMIT ? OFFSET ?',
    [Number(limit), Number(offset)]
  );
  return rows;
}

export async function getNote(id) {
  const [rows] = await pool.query('SELECT * FROM notes WHERE id = ?', [id]);
  return rows[0] || null;
}

export async function createNote({ title, course, content }) {
  const now = new Date();
  const [r] = await pool.query(
    'INSERT INTO notes (title, course, content, createdAt, updatedAt, edits) VALUES (?,?,?,?,?,0)',
    [title, course, content, now, now]
  );
  return await getNote(r.insertId);
}

export async function updateNote(id, patch) {
  const sets = [];
  const vals = [];
  if (patch.title != null)  { sets.push('title=?');   vals.push(patch.title); }
  if (patch.course != null) { sets.push('course=?');  vals.push(patch.course); }
  if (patch.content != null){ sets.push('content=?'); vals.push(patch.content); }
  if (!sets.length) return await getNote(id);

  sets.push('updatedAt=NOW()', 'edits=edits+1');
  vals.push(id);

  await pool.query(`UPDATE notes SET ${sets.join(', ')} WHERE id=?`, vals);
  return await getNote(id);
}

export async function deleteNote(id) {
  const [r] = await pool.query('DELETE FROM notes WHERE id=?', [id]);
  return r.affectedRows > 0;
}

export async function health() {
  const [rows] = await pool.query('SELECT 1 AS ok');
  return { ok: !!rows?.length, db: 'mysql' };
}
