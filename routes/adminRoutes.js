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
router.get('/stats', async (req, res, next) => {
  try {
    const clubRow = await db.get('SELECT COUNT(*) AS count FROM clubs');
    const upcomingRow = await db.get(
      "SELECT COUNT(*) AS count FROM events WHERE status = 'upcoming'"
    );
    const previousRow = await db.get(
      "SELECT COUNT(*) AS count FROM events WHERE status = 'previous'"
    );
    const studentRow = await db.get("SELECT COUNT(*) AS count FROM users WHERE role = 'student'");
    const membershipRow = await db.get('SELECT COUNT(*) AS count FROM club_memberships');
    const regRow = await db.get('SELECT COUNT(*) AS count FROM event_registrations');

    const upcomingEventCount = Number(upcomingRow.count);
    const previousEventCount = Number(previousRow.count);

    res.json({
      clubCount: Number(clubRow.count),
      eventCount: upcomingEventCount + previousEventCount,
      upcomingEventCount,
      previousEventCount,
      studentCount: Number(studentRow.count),
      membershipCount: Number(membershipRow.count),
      registrationCount: Number(regRow.count)
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/events/:id/registrations — Registered students table for one event
router.get('/events/:id/registrations', async (req, res, next) => {
  try {
    const eventId = Number(req.params.id);
    const event = await db.get(
      `SELECT e.id, e.title, e.event_date, e.venue, e.status, c.name AS club_name
       FROM events e
       JOIN clubs c ON c.id = e.club_id
       WHERE e.id = ?`,
      [eventId]
    );

    if (!event) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    const registrants = await db.all(
      `SELECT er.id AS registration_id, er.ticket_code, er.registered_at,
              u.id AS user_id, u.name, u.email, u.branch, u.year
       FROM event_registrations er
       JOIN users u ON u.id = er.user_id
       WHERE er.event_id = ?
       ORDER BY er.registered_at DESC`,
      [eventId]
    );

    res.json({
      event,
      total: registrants.length,
      registrants
    });
  } catch (err) {
    next(err);
  }
});

// TODO (Phase 2 - 40%): Add CSV export for registrants, attendance scan report,
// and analytics charts endpoint (registrations by branch/year/club).

module.exports = router;
