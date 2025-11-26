// db.js
const Database = require('better-sqlite3');
const path = require('path');

const DB_FILE = process.env.DB_FILE || path.join(__dirname, 'studylink.db');
const db = new Database(DB_FILE, { fileMustExist: false });

// Pragmas for safety/perf
db.pragma('journal_mode = WAL');
db.pragma('synchronous = NORMAL');
db.pragma('foreign_keys = ON');

// Base table (first-time create)
db.exec(`
  CREATE TABLE IF NOT EXISTS notes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title   TEXT NOT NULL CHECK (length(title)   BETWEEN 1 AND 200),
    course  TEXT NOT NULL CHECK (length(course)  BETWEEN 1 AND 40),
    content TEXT NOT NULL CHECK (length(content) BETWEEN 1 AND 5000),
    createdAt TEXT NOT NULL,
    updatedAt TEXT NOT NULL DEFAULT (datetime('now')),
    edits INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS idx_notes_course    ON notes(course);
  CREATE INDEX IF NOT EXISTS idx_notes_createdAt ON notes(createdAt);
`);

// --- Auto-migration for old DBs that lack columns ---
function columnNames(table) {
  const rows = db.prepare(`PRAGMA table_info(${table})`).all();
  return new Set(rows.map(r => r.name));
}
(function migrateNotes() {
  const cols = columnNames('notes');

  if (!cols.has('updatedAt')) {
    db.exec(`ALTER TABLE notes ADD COLUMN updatedAt TEXT NOT NULL DEFAULT (datetime('now'));`);
  }
  if (!cols.has('edits')) {
    db.exec(`ALTER TABLE notes ADD COLUMN edits INTEGER NOT NULL DEFAULT 0;`);
  }
})();
module.exports = db;
