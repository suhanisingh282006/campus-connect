-- ==========================================================
-- supabase/schema.sql — Campus Connect (ABESEC) PostgreSQL Schema
-- Paste and run this once inside Supabase Dashboard -> SQL Editor.
--
-- Common User Profile Architecture:
--   Every student & admin logs in via the single `users` table.
--   All 27 clubs share that same `users.id` via `club_memberships`
--   and `event_registrations`, so a student maintains ONE common
--   profile across every club and event.
-- ==========================================================

-- 1. Common Users table (Students + Admins)
CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  branch TEXT NOT NULL DEFAULT '',
  year TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
  interests TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Clubs table (All 27 ABESEC clubs, chapters & societies)
CREATE TABLE IF NOT EXISTS clubs (
  id SERIAL PRIMARY KEY,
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
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Club Memberships (links common user profile to any joined clubs)
CREATE TABLE IF NOT EXISTS club_memberships (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  club_id INTEGER NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, club_id)
);

-- 4. Events table (Upcoming & Previous events + editable Winners JSON)
CREATE TABLE IF NOT EXISTS events (
  id SERIAL PRIMARY KEY,
  club_id INTEGER NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  event_date TEXT NOT NULL,
  venue TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL CHECK (category IN ('Technical', 'Cultural', 'Sports', 'Social Service')),
  status TEXT NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'previous')),
  prize_pool TEXT NOT NULL DEFAULT '',
  registration_link TEXT NOT NULL DEFAULT '',
  winners_json TEXT NOT NULL DEFAULT '[]',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Event Registrations (links common user profile to events + unique QR pass)
CREATE TABLE IF NOT EXISTS event_registrations (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  ticket_code TEXT UNIQUE NOT NULL,
  qr_data_url TEXT NOT NULL,
  registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, event_id)
);

-- Helpful indexes for fast filtering on Vercel + Supabase
CREATE INDEX IF NOT EXISTS idx_clubs_category ON clubs(category);
CREATE INDEX IF NOT EXISTS idx_events_status_date ON events(status, event_date);
CREATE INDEX IF NOT EXISTS idx_events_club_id ON events(club_id);
CREATE INDEX IF NOT EXISTS idx_memberships_user_id ON club_memberships(user_id);
CREATE INDEX IF NOT EXISTS idx_registrations_user_id ON event_registrations(user_id);
CREATE INDEX IF NOT EXISTS idx_registrations_event_id ON event_registrations(event_id);

-- Security note:
--   Because this app uses our own Express backend (bcrypt + JWT) with DATABASE_URL,
--   enable RLS with no anon policies so Supabase's public anon API cannot read users!
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE clubs ENABLE ROW LEVEL SECURITY;
ALTER TABLE club_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_registrations ENABLE ROW LEVEL SECURITY;
