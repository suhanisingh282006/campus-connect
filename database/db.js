// ==========================================================
// database/db.js — Unified Database Layer (Supabase Postgres + Local SQLite)
// - When DATABASE_URL is set (Vercel / Supabase production): uses PostgreSQL via `pg`
// - When running on Vercel WITHOUT DATABASE_URL: never tries to open SQLite
//   (Vercel's filesystem is read-only), and returns a clear 503 error on API calls
// - When running locally WITHOUT DATABASE_URL: uses SQLite via `better-sqlite3`
// ==========================================================

const path = require('path');

const USE_POSTGRES = Boolean(process.env.DATABASE_URL);
const ON_VERCEL = Boolean(process.env.VERCEL);

// Helper: Convert SQLite `?` placeholders into Postgres `$1, $2, ...`
function toPgParams(sql) {
  let index = 0;
  return sql.replace(/\?/g, () => `$${++index}`);
}

let pgPool = null;
let sqliteDb = null;
let mode = 'unconfigured';

if (USE_POSTGRES) {
  const { Pool } = require('pg');
  pgPool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DATABASE_URL.includes('localhost')
      ? false
      : { rejectUnauthorized: false },
    max: 5 // serverless-friendly pool size for Vercel + Supabase Pooler
  });
  mode = 'supabase-postgres';
  console.log('Database mode: Supabase PostgreSQL (DATABASE_URL detected)');
} else if (ON_VERCEL) {
  mode = 'missing-database-url';
  console.warn(
    'WARNING: Running on Vercel without DATABASE_URL. Set DATABASE_URL in Vercel Environment Variables to connect Supabase PostgreSQL.'
  );
} else {
  const Database = require('better-sqlite3');
  const dbPath = path.join(__dirname, '..', 'campus_connect.db');
  sqliteDb = new Database(dbPath);
  sqliteDb.pragma('journal_mode = WAL');
  sqliteDb.pragma('foreign_keys = ON');

  sqliteDb.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      branch TEXT DEFAULT '',
      year TEXT DEFAULT '',
      role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
      interests TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS clubs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      tagline TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL CHECK (category IN ('Technical', 'Cultural', 'Sports', 'Social Service')),
      description TEXT NOT NULL DEFAULT '',
      interest_tags TEXT NOT NULL DEFAULT '',
      faculty_coordinator TEXT NOT NULL DEFAULT 'TBD (Update via Admin)',
      student_head TEXT NOT NULL DEFAULT 'TBD (Update via Admin)',
      core_team_json TEXT NOT NULL DEFAULT '[]',
      contact_email TEXT NOT NULL DEFAULT '',
      website_url TEXT NOT NULL DEFAULT '',
      instagram_url TEXT NOT NULL DEFAULT '',
      linkedin_url TEXT NOT NULL DEFAULT '',
      other_platforms_json TEXT NOT NULL DEFAULT '[]',
      recruitment_info TEXT NOT NULL DEFAULT '',
      achievements_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS club_memberships (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      club_id INTEGER NOT NULL,
      joined_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, club_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (club_id) REFERENCES clubs(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      club_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      event_date TEXT NOT NULL,
      venue TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL CHECK (category IN ('Technical', 'Cultural', 'Sports', 'Social Service')),
      status TEXT NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'previous')),
      prize_pool TEXT NOT NULL DEFAULT '',
      registration_link TEXT NOT NULL DEFAULT '',
      winners_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (club_id) REFERENCES clubs(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS event_registrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      event_id INTEGER NOT NULL,
      ticket_code TEXT UNIQUE NOT NULL,
      qr_data_url TEXT NOT NULL,
      registered_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, event_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
    );
  `);
  mode = 'local-sqlite';
  console.log('Database mode: Local SQLite (campus_connect.db)');
}

function makeMissingDbError() {
  const err = new Error(
    'Supabase DATABASE_URL is missing in Vercel Environment Variables. Add DATABASE_URL and redeploy.'
  );
  err.status = 503;
  return err;
}

// Fetch a single row
async function get(sql, params = []) {
  if (USE_POSTGRES) {
    const res = await pgPool.query(toPgParams(sql), params);
    return res.rows[0];
  }
  if (!sqliteDb) throw makeMissingDbError();
  return sqliteDb.prepare(sql).get(...params);
}

// Fetch multiple rows
async function all(sql, params = []) {
  if (USE_POSTGRES) {
    const res = await pgPool.query(toPgParams(sql), params);
    return res.rows;
  }
  if (!sqliteDb) throw makeMissingDbError();
  return sqliteDb.prepare(sql).all(...params);
}

// Execute INSERT / UPDATE / DELETE
async function run(sql, params = []) {
  if (USE_POSTGRES) {
    let pgSql = toPgParams(sql).trim();
    const isInsert = /^insert\s+/i.test(pgSql);
    const hasReturning = /\breturning\b/i.test(pgSql);
    if (isInsert && !hasReturning) {
      pgSql = `${pgSql.replace(/;$/, '')} RETURNING id`;
    }
    const res = await pgPool.query(pgSql, params);
    return {
      lastInsertRowid: res.rows && res.rows[0] ? res.rows[0].id : null,
      changes: res.rowCount || 0
    };
  }
  if (!sqliteDb) throw makeMissingDbError();
  const info = sqliteDb.prepare(sql).run(...params);
  return {
    lastInsertRowid: info.lastInsertRowid,
    changes: info.changes
  };
}

// Run raw multi-statement schema SQL
async function exec(sql) {
  if (USE_POSTGRES) {
    await pgPool.query(sql);
    return;
  }
  if (!sqliteDb) throw makeMissingDbError();
  sqliteDb.exec(sql);
}

// Cross-DB duplicate unique constraint check
function isUniqueError(err) {
  return Boolean(err && (err.code === 'SQLITE_CONSTRAINT_UNIQUE' || err.code === '23505'));
}

async function close() {
  if (pgPool) await pgPool.end();
  if (sqliteDb) sqliteDb.close();
}

module.exports = {
  get,
  all,
  run,
  exec,
  close,
  isUniqueError,
  isPostgres: USE_POSTGRES,
  mode
};
