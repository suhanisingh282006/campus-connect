// ==========================================================
// routes/adminRoutes.js — Admin Dashboard Counts & Event Registrants
// Saare routes authenticateToken + requireAdmin middleware se protected hain.
// ==========================================================

const express = require('express');
const db = require('../database/db');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// Har route par auth + admin role guard lagao
router.use(authenticateToken, requireAdmin);

// GET /api/admin/stats — Admin dashboard overview counters
router.get('/stats', (req, res) => {
  const clubCount = db.prepare('SELECT COUNT(*) AS count FROM clubs').get().count;
  const upcomingEventCount = db
    .prepare("SELECT COUNT(*) AS count FROM events WHERE status = 'upcoming'")
    .get().count;
  const previousEventCount = db
    .prepare("SELECT COUNT(*) AS count FROM events WHERE status = 'previous'")
    .get().count;
  const studentCount = db
    .prepare("SELECT COUNT(*) AS count FROM users WHERE role = 'student'")
    .get().count;
  const membershipCount = db
    .prepare('SELECT COUNT(*) AS count FROM club_memberships')
    .get().count;
  const registrationCount = db
    .prepare('SELECT COUNT(*) AS count FROM event_registrations')
    .get().count;

  res.json({
    clubCount,
    eventCount: upcomingEventCount + previousEventCount,
    upcomingEventCount,
    previousEventCount,
    studentCount,
    membershipCount,
    registrationCount
  });
});

// GET /api/admin/events/:id/registrations — Registered students table for one event
router.get('/events/:id/registrations', (req, res) => {
  const eventId = Number(req.params.id);
  const event = db
    .prepare(
      `SELECT e.id, e.title, e.event_date, e.venue, e.status, c.name AS club_name
       FROM events e
       JOIN clubs c ON c.id = e.club_id
       WHERE e.id = ?`
    )
    .get(eventId);

  if (!event) {
    return res.status(404).json({ error: 'Event not found.' });
  }

  const registrants = db
    .prepare(
      `SELECT er.id AS registration_id, er.ticket_code, er.registered_at,
              u.id AS user_id, u.name, u.email, u.branch, u.year
       FROM event_registrations er
       JOIN users u ON u.id = er.user_id
       WHERE er.event_id = ?
       ORDER BY er.registered_at DESC`
    )
    .all(eventId);

  res.json({
    event,
    total: registrants.length,
    registrants
  });
});

// TODO (Phase 2 - 40%): Add CSV export for registrants, attendance scan report,
// and analytics charts endpoint (registrations by branch/year/club).

module.exports = router;
