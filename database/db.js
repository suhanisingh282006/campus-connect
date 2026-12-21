// ==========================================================
// database/db.js — SQLite Connection + Schema Setup
// Ye file better-sqlite3 se database connect karti hai aur
// saare required tables automatically create kar deti hai.
// ==========================================================

const path = require('path');
const Database = require('better-sqlite3');

// Database file project root mein store hogi (campus_connect.db)
const dbPath = path.join(__dirname, '..', 'campus_connect.db');
const db = new Database(dbPath);

// WAL mode speed aur concurrency improve karta hai
db.pragma('journal_mode = WAL');
// Foreign keys enable karna zaroori hai taaki cascade delete aur relations kaam karein
db.pragma('foreign_keys = ON');

// ==================== Schema Creation ====================
db.exec(`
  -- 1. Users table: Students aur Admin accounts dono yahan store honge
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

  -- 2. Clubs table: Saare ABESEC clubs, chapters, socials aur core team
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

  -- 3. Club Memberships: Kaunsa student kis club ka member hai
  -- UNIQUE(user_id, club_id) ensures duplicate join nahi ho sakta
  CREATE TABLE IF NOT EXISTS club_memberships (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    club_id INTEGER NOT NULL,
    joined_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(user_id, club_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (club_id) REFERENCES clubs(id) ON DELETE CASCADE
  );

  -- 4. Events table: Upcoming aur Previous dono events + Winners JSON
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

  -- 5. Event Registrations: Unique ticket code + base64 QR PNG per student per event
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

// TODO (Phase 2 - 40%): Add tables for event attendance check-in logs,
// club announcements/notifications, and club gallery image uploads.

module.exports = db;
