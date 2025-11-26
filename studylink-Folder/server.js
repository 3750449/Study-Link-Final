// server.js
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

const { all, run, pool } = require('./db.mysql.js');

const app = express();

// ---------- config ----------
const PORT = process.env.PORT || 3000;
const FRONTEND_ORIGIN = (process.env.FRONTEND_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map(s => s.trim());
const COOKIE_NAME = process.env.COOKIE_NAME || 'sid';
const COOKIE_SECRET = process.env.COOKIE_SECRET || 'dev-cookie-secret';

// in-memory sessions (fine for dev)
const sessions = new Map();

// ---------- middleware ----------
app.use(cors({
  origin: FRONTEND_ORIGIN,
  credentials: true,            // <— allow cookies
}));
app.use(express.json());
app.use(cookieParser(COOKIE_SECRET));

// ---------- db: ensure users table exists ----------
async function init() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
      email VARCHAR(255) NOT NULL UNIQUE,
      name  VARCHAR(120) NULL,
      password_hash VARCHAR(255) NOT NULL,
      createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      updatedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);
}
init().catch(err => {
  console.error('DB init failed:', err);
  process.exit(1);
});

// ---------- helpers ----------
async function getUserByEmail(email) {
  const rows = await all(`SELECT id, email, name, password_hash FROM users WHERE email = ? LIMIT 1`, [email]);
  return rows[0] || null;
}
function setSessionCookie(res, userId) {
  const sid = crypto.randomBytes(24).toString('hex');
  sessions.set(sid, { userId, createdAt: Date.now() });

  res.cookie(COOKIE_NAME, sid, {
    httpOnly: true,
    sameSite: 'lax',
    secure: false,              // set true behind HTTPS
    maxAge: 1000 * 60 * 60 * 24 * 7, // 7 days
    signed: true,
    path: '/',
  });
}

function currentUser(req) {
  const sid = req.signedCookies?.[COOKIE_NAME];
  if (!sid) return null;
  const sess = sessions.get(sid);
  return sess || null;
}

// ---------- routes ----------
app.get('/api/health', (req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

app.post('/api/auth/register', async (req, res) => {
  try {
    const { email, password, name } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'email and password are required' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'password must be at least 6 characters' });
    }
    const existing = await getUserByEmail(email);
    if (existing) {
      return res.status(409).json({ error: 'email already registered' });
    }
    const hash = await bcrypt.hash(password, 10);
    const result = await run(
      `INSERT INTO users (email, name, password_hash, createdAt, updatedAt)
       VALUES (?, ?, ?, NOW(3), NOW(3))`,
      [email, name ?? null, hash]
    );
    setSessionCookie(res, result.lastInsertRowid);
    res.status(201).json({ id: result.lastInsertRowid, email, name: name ?? null });
  } catch (err) {
    console.error('register error:', err);
    res.status(500).json({ error: 'internal error' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'email and password are required' });
    }
    const user = await getUserByEmail(email);
    if (!user) {
      return res.status(401).json({ error: 'invalid credentials' });
    }
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      return res.status(401).json({ error: 'invalid credentials' });
    }
    setSessionCookie(res, user.id);
    res.json({ id: user.id, email: user.email, name: user.name });
  } catch (err) {
    console.error('login error:', err);
    res.status(500).json({ error: 'internal error' });
  }
});

app.get('/api/auth/me', async (req, res) => {
  try {
    const sess = currentUser(req);
    if (!sess) return res.status(401).json({ error: 'not authenticated' });
    const rows = await all(`SELECT id, email, name FROM users WHERE id = ? LIMIT 1`, [sess.userId]);
    if (!rows[0]) return res.status(401).json({ error: 'not authenticated' });
    res.json(rows[0]);
  } catch (err) {
    console.error('me error:', err);
    res.status(500).json({ error: 'internal error' });
  }
});

app.post('/api/auth/logout', (req, res) => {
  const sid = req.signedCookies?.[COOKIE_NAME];
  if (sid) sessions.delete(sid);
  res.clearCookie(COOKIE_NAME, { path: '/' });
  res.json({ ok: true });
});

// (optional) catch-all
app.use((req, res) => res.status(404).json({ error: 'not found' }));

app.listen(PORT, () => {
  console.log(`API listening on :${PORT}`);
  console.log('Allowed CORS origins:', FRONTEND_ORIGIN);
});
