// server.js
const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const db = require('./db'); // better-sqlite3 instance

const app = express();
const PORT = process.env.PORT || 8199;

// ---------- Middleware ----------
app.use(cors());
app.use(express.json({ limit: '1mb' }));

// Small sync-safe wrapper
const safe = (fn) => (req, res, next) => {
  try { fn(req, res, next); } catch (err) { next(err); }
};

// ---------- Validation / Limits ----------
const LIMITS = {
  titleMax: 120,
  courseMax: 32,
  contentMax: 5000,
  maxEditsPerNote: 5,
  listMax: 100,
};

const COURSE_RE = /^[A-Z0-9][A-Z0-9_-]{0,31}$/i;

function trimTo(s, n) {
  return String(s ?? '').trim().slice(0, n);
}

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
    else if (!COURSE_RE.test(updates.course)) {
      errors.push('course must be alphanumeric with "-" or "_"');
    }
  }
  if ('content' in payload) {
    updates.content = trimTo(payload.content, LIMITS.contentMax);
    if (!updates.content) errors.push('content cannot be empty');
  }

  return { errors, updates };
}

// ---------- Prepared statements ----------
const stmtListAll = db.prepare(
  'SELECT * FROM notes ORDER BY id DESC LIMIT ? OFFSET ?'
);
const stmtListByCourse = db.prepare(
  'SELECT * FROM notes WHERE course = ? ORDER BY id DESC LIMIT ? OFFSET ?'
);
const stmtInsert = db.prepare(`
  INSERT INTO notes (title, course, content, createdAt, updatedAt, edits)
  VALUES (?, ?, ?, ?, ?, 0)
`);
const stmtGetById = db.prepare('SELECT * FROM notes WHERE id = ?');
const stmtDeleteById = db.prepare('DELETE FROM notes WHERE id = ?');
const stmtUpdate = db.prepare(`
  UPDATE notes
     SET title    = COALESCE(@title, title),
         course   = COALESCE(@course, course),
         content  = COALESCE(@content, content),
         updatedAt= @updatedAt,
         edits    = edits + 1
   WHERE id = @id
`);

// ---------- Routes ----------

// Health
app.get('/api/health', safe((_req, res) => {
  res.json({ ok: true, service: 'studylink-api', timestamp: new Date().toISOString() });
}));

// List notes (supports ?course=, ?limit=, ?offset=)
app.get('/api/notes', safe((req, res) => {
  const course = (req.query.course ?? '').toString().trim();
  let limit = Number(req.query.limit ?? 25);
  let offset = Number(req.query.offset ?? 0);

  if (!Number.isFinite(limit) || limit <= 0) limit = 25;
  if (limit > LIMITS.listMax) limit = LIMITS.listMax;
  if (!Number.isFinite(offset) || offset < 0) offset = 0;

  const rows = course
    ? stmtListByCourse.all(course, limit, offset)
    : stmtListAll.all(limit, offset);

  res.json(rows);
}));

// Create note
app.post('/api/notes', safe((req, res) => {
  const { errors, title, course, content } = validateNewNote(req.body || {});
  if (errors.length) {
    return res.status(400).json({ error: 'validation_failed', details: errors });
  }

  const now = new Date().toISOString();
  const info = stmtInsert.run(title, course, content, now, now);
  const created = stmtGetById.get(info.lastInsertRowid);
  res.status(201).json(created);
}));

// Update note (PUT replaces selected fields; PATCH is same behavior here)
// Enforces edit limit (edits < LIMITS.maxEditsPerNote)
const updateHandler = safe((req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'invalid_id' });
  }

  const current = stmtGetById.get(id);
  if (!current) return res.status(404).json({ error: 'not_found' });

  if (current.edits >= LIMITS.maxEditsPerNote) {
    return res.status(409).json({
      error: 'edit_limit_reached',
      message: `This note has reached the maximum of ${LIMITS.maxEditsPerNote} edits.`,
    });
  }

  const { errors, updates } = validateEditNote(req.body || {});
  if (errors.length) {
    return res.status(400).json({ error: 'validation_failed', details: errors });
  }
  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ error: 'no_updates_provided' });
  }

  const updatedAt = new Date().toISOString();
  stmtUpdate.run({ id, updatedAt, ...updates });
  const after = stmtGetById.get(id);
  res.json(after);
});

app.put('/api/notes/:id', updateHandler);
app.patch('/api/notes/:id', updateHandler);

// Delete note
app.delete('/api/notes/:id', safe((req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: 'invalid_id' });
  }
  const info = stmtDeleteById.run(id);
  if (info.changes === 0) return res.status(404).json({ error: 'not_found' });
  res.status(204).end();
}));

// -------- Server-side import: upload/seed notes from ./data/notes.json --------
app.post('/api/notes/import', safe((req, res) => {
  const filePath = path.join(__dirname, 'data', 'notes.json');
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'file_not_found', path: filePath });
  }

  let list;
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    list = JSON.parse(raw);
    if (!Array.isArray(list)) throw new Error('JSON must be an array');
  } catch (e) {
    return res.status(400).json({ error: 'import_failed', message: e.message });
  }

  const ids = [];
  const now = new Date().toISOString();

  const insert = db.prepare(`
    INSERT INTO notes (title, course, content, createdAt, updatedAt, edits)
    VALUES (?, ?, ?, ?, ?, 0)
  `);
  const runBatch = db.transaction((items) => {
    for (const item of items) {
      const { errors, title, course, content } = validateNewNote(item);
      if (errors.length) continue; // skip bad rows
      const info = insert.run(title, course, content, now, now);
      ids.push(info.lastInsertRowid);
    }
  });

  runBatch(list);

  const rows = ids.map((id) => stmtGetById.get(id));
  res.status(201).json({ imported: rows.length, notes: rows });
}));

// ---------- Error handler ----------
app.use((err, _req, res, _next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'internal_error' });
});

// ---------- Start ----------
app.listen(PORT, '0.0.0.0', () => {
  console.log(`✅ API listening on http://0.0.0.0:${PORT}`);
});
