// ==========================================================
// routes/eventRoutes.js — Events Hub, QR Registration, Winners & Admin CRUD
// ==========================================================

const crypto = require('crypto');
const express = require('express');
const QRCode = require('qrcode');
const db = require('../database/db');
const { authenticateToken, optionalAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

const VALID_CATEGORIES = ['Technical', 'Cultural', 'Sports', 'Social Service'];
const VALID_STATUSES = ['upcoming', 'previous'];

function safeParseJson(value, fallback = []) {
  if (Array.isArray(value)) return value;
  if (!value) return fallback;
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function formatEvent(row, extra = {}) {
  return {
    id: row.id,
    club_id: row.club_id,
    club_name: row.club_name || '',
    club_slug: row.club_slug || '',
    title: row.title,
    description: row.description,
    event_date: row.event_date,
    venue: row.venue,
    category: row.category,
    status: row.status,
    prize_pool: row.prize_pool || '',
    registration_link: row.registration_link || '',
    winners: safeParseJson(row.winners_json, []),
    registration_count: Number(row.registration_count || 0),
    created_at: row.created_at,
    ...extra
  };
}

// GET /api/events — List & filter events (status, category, club_id, search)
router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const status = String(req.query.status || '').trim();
    const category = String(req.query.category || '').trim();
    const clubId = req.query.club_id ? Number(req.query.club_id) : null;
    const search = String(req.query.search || '').trim();
    const likeOp = db.isPostgres ? 'ILIKE' : 'LIKE';

    let sql = `
      SELECT e.*,
        c.name AS club_name,
        c.slug AS club_slug,
        (SELECT COUNT(*) FROM event_registrations er WHERE er.event_id = e.id) AS registration_count
      FROM events e
      JOIN clubs c ON c.id = e.club_id
      WHERE 1 = 1
    `;
    const params = [];

    if (status && VALID_STATUSES.includes(status)) {
      sql += ' AND e.status = ?';
      params.push(status);
    }
    if (category && category !== 'All') {
      sql += ' AND e.category = ?';
      params.push(category);
    }
    if (clubId && !Number.isNaN(clubId)) {
      sql += ' AND e.club_id = ?';
      params.push(clubId);
    }
    if (search) {
      sql += ` AND (e.title ${likeOp} ? OR e.description ${likeOp} ? OR e.venue ${likeOp} ? OR c.name ${likeOp} ?)`;
      const pattern = `%${search}%`;
      params.push(pattern, pattern, pattern, pattern);
    }

    sql += status === 'previous' ? ' ORDER BY e.event_date DESC' : ' ORDER BY e.event_date ASC';

    const rows = await db.all(sql, params);

    let registeredEventIds = new Set();
    if (req.user) {
      const regs = await db.all(
        'SELECT event_id FROM event_registrations WHERE user_id = ?',
        [req.user.id]
      );
      registeredEventIds = new Set(regs.map((r) => r.event_id));
    }

    const events = rows.map((row) =>
      formatEvent(row, { is_registered: registeredEventIds.has(row.id) })
    );

    res.json({ events });
  } catch (err) {
    next(err);
  }
});

// GET /api/events/:id — Single event detail + registration status + ticket (if registered)
router.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    const eventId = Number(req.params.id);
    if (Number.isNaN(eventId)) {
      return res.status(400).json({ error: 'Invalid event ID.' });
    }

    const row = await db.get(
      `SELECT e.*,
        c.name AS club_name,
        c.slug AS club_slug,
        c.contact_email AS club_email,
        (SELECT COUNT(*) FROM event_registrations er WHERE er.event_id = e.id) AS registration_count
       FROM events e
       JOIN clubs c ON c.id = e.club_id
       WHERE e.id = ?`,
      [eventId]
    );

    if (!row) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    let isRegistered = false;
    let ticket = null;
    if (req.user) {
      const reg = await db.get(
        'SELECT ticket_code, qr_data_url, registered_at FROM event_registrations WHERE user_id = ? AND event_id = ?',
        [req.user.id, eventId]
      );
      if (reg) {
        isRegistered = true;
        ticket = reg;
      }
    }

    res.json({
      event: formatEvent(row, {
        club_email: row.club_email || '',
        is_registered: isRegistered,
        ticket
      })
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/events/:id/register — Student registers & receives unique QR Ticket
router.post('/:id/register', authenticateToken, async (req, res) => {
  try {
    const eventId = Number(req.params.id);
    const event = await db.get(
      `SELECT e.*, c.name AS club_name
       FROM events e
       JOIN clubs c ON c.id = e.club_id
       WHERE e.id = ?`,
      [eventId]
    );

    if (!event) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    if (event.status !== 'upcoming') {
      return res.status(400).json({
        error: 'Registration is closed because this event has already ended.'
      });
    }

    const existing = await db.get(
      'SELECT id, ticket_code FROM event_registrations WHERE user_id = ? AND event_id = ?',
      [req.user.id, eventId]
    );

    if (existing) {
      return res.status(409).json({
        error: `You are already registered for "${event.title}" (Ticket: ${existing.ticket_code}).`
      });
    }

    const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
    const ticketCode = `CC-ABES-${event.id}-${req.user.id}-${randomPart}`;

    const qrPayload = {
      ticketCode,
      studentName: req.user.name,
      email: req.user.email,
      branch: req.user.branch,
      eventTitle: event.title,
      eventDate: event.event_date
    };

    const qrDataUrl = await QRCode.toDataURL(JSON.stringify(qrPayload), {
      width: 300,
      margin: 2,
      color: { dark: '#111827', light: '#FFFFFF' }
    });

    await db.run(
      `INSERT INTO event_registrations (user_id, event_id, ticket_code, qr_data_url)
       VALUES (?, ?, ?, ?)`,
      [req.user.id, eventId, ticketCode, qrDataUrl]
    );

    return res.status(201).json({
      message: `Successfully registered for ${event.title}! Your QR pass is ready.`,
      ticket: {
        ticket_code: ticketCode,
        qr_data_url: qrDataUrl,
        event_id: event.id,
        event_title: event.title,
        club_name: event.club_name,
        event_date: event.event_date,
        venue: event.venue
      }
    });
  } catch (err) {
    if (db.isUniqueError(err)) {
      return res.status(409).json({
        error: 'You are already registered for this event.'
      });
    }
    console.error('Event registration error:', err);
    return res.status(500).json({ error: 'Could not complete registration. Please try again.' });
  }
});

// POST /api/events — Admin creates a new event
router.post('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const clubId = Number(req.body.club_id);
    const title = String(req.body.title || '').trim();
    const eventDate = String(req.body.event_date || '').trim();
    const category = String(req.body.category || '').trim();
    const status = String(req.body.status || 'upcoming').trim();

    if (!clubId || !title || !eventDate) {
      return res.status(400).json({ error: 'Hosting club, title, and event date are required.' });
    }
    if (!VALID_CATEGORIES.includes(category)) {
      return res
        .status(400)
        .json({ error: `Category must be one of: ${VALID_CATEGORIES.join(', ')}` });
    }
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Status must be "upcoming" or "previous".' });
    }

    const club = await db.get('SELECT id FROM clubs WHERE id = ?', [clubId]);
    if (!club) {
      return res.status(400).json({ error: 'Selected hosting club does not exist.' });
    }

    const winnersJson = JSON.stringify(safeParseJson(req.body.winners, []));

    const result = await db.run(
      `INSERT INTO events (
        club_id, title, description, event_date, venue, category, status,
        prize_pool, registration_link, winners_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        clubId,
        title,
        String(req.body.description || '').trim(),
        eventDate,
        String(req.body.venue || '').trim(),
        category,
        status,
        String(req.body.prize_pool || '').trim(),
        String(req.body.registration_link || '').trim(),
        winnersJson
      ]
    );

    const created = await db.get(
      `SELECT e.*, c.name AS club_name, c.slug AS club_slug
       FROM events e JOIN clubs c ON c.id = e.club_id WHERE e.id = ?`,
      [result.lastInsertRowid]
    );

    return res.status(201).json({
      message: 'Event created successfully.',
      event: formatEvent(created)
    });
  } catch (err) {
    console.error('Create event error:', err);
    return res.status(500).json({ error: 'Failed to create event.' });
  }
});

// PUT /api/events/:id — Admin updates event details (including winners_json)
router.put('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const eventId = Number(req.params.id);
    const existing = await db.get('SELECT * FROM events WHERE id = ?', [eventId]);
    if (!existing) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    const clubId = req.body.club_id !== undefined ? Number(req.body.club_id) : existing.club_id;
    const category = String(req.body.category ?? existing.category).trim();
    const status = String(req.body.status ?? existing.status).trim();

    if (!VALID_CATEGORIES.includes(category)) {
      return res.status(400).json({ error: 'Invalid category.' });
    }
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Status must be "upcoming" or "previous".' });
    }

    const winnersJson =
      req.body.winners !== undefined
        ? JSON.stringify(safeParseJson(req.body.winners, []))
        : existing.winners_json;

    await db.run(
      `UPDATE events SET
        club_id = ?, title = ?, description = ?, event_date = ?, venue = ?,
        category = ?, status = ?, prize_pool = ?, registration_link = ?, winners_json = ?
       WHERE id = ?`,
      [
        clubId,
        String(req.body.title ?? existing.title).trim(),
        String(req.body.description ?? existing.description).trim(),
        String(req.body.event_date ?? existing.event_date).trim(),
        String(req.body.venue ?? existing.venue).trim(),
        category,
        status,
        String(req.body.prize_pool ?? existing.prize_pool).trim(),
        String(req.body.registration_link ?? existing.registration_link).trim(),
        winnersJson,
        eventId
      ]
    );

    const updated = await db.get(
      `SELECT e.*, c.name AS club_name, c.slug AS club_slug
       FROM events e JOIN clubs c ON c.id = e.club_id WHERE e.id = ?`,
      [eventId]
    );

    return res.json({
      message: 'Event updated successfully.',
      event: formatEvent(updated)
    });
  } catch (err) {
    console.error('Update event error:', err);
    return res.status(500).json({ error: 'Failed to update event.' });
  }
});

// PUT /api/events/:id/winners — Admin quick-update for event winners podium
router.put('/:id/winners', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const eventId = Number(req.params.id);
    const existing = await db.get('SELECT id, title FROM events WHERE id = ?', [eventId]);
    if (!existing) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    const winners = safeParseJson(req.body.winners, []);
    await db.run('UPDATE events SET winners_json = ? WHERE id = ?', [
      JSON.stringify(winners),
      eventId
    ]);

    return res.json({
      message: `Winners updated for "${existing.title}".`,
      winners
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/events/:id — Admin deletes an event
router.delete('/:id', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const eventId = Number(req.params.id);
    const existing = await db.get('SELECT id, title FROM events WHERE id = ?', [eventId]);
    if (!existing) {
      return res.status(404).json({ error: 'Event not found.' });
    }

    await db.run('DELETE FROM events WHERE id = ?', [eventId]);
    return res.json({ message: `Deleted event "${existing.title}" successfully.` });
  } catch (err) {
    next(err);
  }
});

// TODO (Phase 2 - 40%): Add QR check-in scanner endpoint (POST /api/events/:id/checkin)
// and automated PDF/email certificate generation for verified attendees.

module.exports = router;
