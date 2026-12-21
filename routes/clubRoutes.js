// ==========================================================
// routes/clubRoutes.js — Clubs Directory, Details, Join & Admin CRUD
// ==========================================================

const express = require('express');
const db = require('../database/db');
const { authenticateToken, optionalAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

const VALID_CATEGORIES = ['Technical', 'Cultural', 'Sports', 'Social Service'];

// Helper: Safely parse JSON strings stored in SQLite columns
function safeParseJson(str, fallback = []) {
  if (Array.isArray(str)) return str;
  if (!str) return fallback;
  try {
    const parsed = JSON.parse(str);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

// Helper: Club name se URL-friendly slug banana
function makeSlug(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

// Helper: DB row ko clean frontend-friendly JSON mein convert karna
function formatClub(row, extra = {}) {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    tagline: row.tagline,
    category: row.category,
    description: row.description,
    interest_tags: row.interest_tags
      ? row.interest_tags
          .split(',')
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean)
      : [],
    interest_tags_raw: row.interest_tags || '',
    faculty_coordinator: row.faculty_coordinator,
    student_head: row.student_head,
    core_team: safeParseJson(row.core_team_json, []),
    contact_email: row.contact_email,
    website_url: row.website_url,
    instagram_url: row.instagram_url,
    linkedin_url: row.linkedin_url,
    other_platforms: safeParseJson(row.other_platforms_json, []),
    recruitment_info: row.recruitment_info,
    achievements: safeParseJson(row.achievements_json, []),
    member_count: row.member_count || 0,
    event_count: row.event_count || 0,
    upcoming_event_count: row.upcoming_event_count || 0,
    created_at: row.created_at,
    ...extra
  };
}

// Helper: Event formatter for club detail sub-lists
function formatClubEvent(ev) {
  return {
    ...ev,
    winners: safeParseJson(ev.winners_json, [])
  };
}

// GET /api/clubs — List & filter clubs (category, search)
router.get('/', optionalAuth, (req, res) => {
  const category = String(req.query.category || '').trim();
  const search = String(req.query.search || '').trim();

  let sql = `
    SELECT c.*,
      (SELECT COUNT(*) FROM club_memberships cm WHERE cm.club_id = c.id) AS member_count,
      (SELECT COUNT(*) FROM events e WHERE e.club_id = c.id) AS event_count,
      (SELECT COUNT(*) FROM events e WHERE e.club_id = c.id AND e.status = 'upcoming') AS upcoming_event_count
    FROM clubs c
    WHERE 1 = 1
  `;
  const params = [];

  if (category && category !== 'All') {
    sql += ' AND c.category = ?';
    params.push(category);
  }

  if (search) {
    sql +=
      ' AND (c.name LIKE ? OR c.tagline LIKE ? OR c.description LIKE ? OR c.interest_tags LIKE ? OR c.student_head LIKE ?)';
    const pattern = `%${search}%`;
    params.push(pattern, pattern, pattern, pattern, pattern);
  }

  sql += ' ORDER BY c.category ASC, c.name ASC';
  const rows = db.prepare(sql).all(...params);

  // Agar user logged in hai toh uske joined club IDs nikaalo
  let joinedIds = new Set();
  if (req.user) {
    const memberships = db
      .prepare('SELECT club_id FROM club_memberships WHERE user_id = ?')
      .all(req.user.id);
    joinedIds = new Set(memberships.map((m) => m.club_id));
  }

  const clubs = rows.map((row) =>
    formatClub(row, { is_joined: joinedIds.has(row.id) })
  );

  res.json({ clubs });
});

// GET /api/clubs/:identifier — Single club details (supports numeric id OR slug)
router.get('/:identifier', optionalAuth, (req, res) => {
  const identifier = String(req.params.identifier || '').trim();
  const isNumeric = /^\d+$/.test(identifier);

  const row = db
    .prepare(
      `SELECT c.*,
        (SELECT COUNT(*) FROM club_memberships cm WHERE cm.club_id = c.id) AS member_count,
        (SELECT COUNT(*) FROM events e WHERE e.club_id = c.id) AS event_count,
        (SELECT COUNT(*) FROM events e WHERE e.club_id = c.id AND e.status = 'upcoming') AS upcoming_event_count
       FROM clubs c
       WHERE ${isNumeric ? 'c.id = ?' : 'c.slug = ?'}`
    )
    .get(isNumeric ? Number(identifier) : identifier);

  if (!row) {
    return res.status(404).json({ error: 'Club not found.' });
  }

  let isJoined = false;
  if (req.user) {
    const membership = db
      .prepare('SELECT id FROM club_memberships WHERE user_id = ? AND club_id = ?')
      .get(req.user.id, row.id);
    isJoined = Boolean(membership);
  }

  // Is club ke upcoming aur previous events alag-alag fetch karo
  const upcomingEvents = db
    .prepare(
      `SELECT e.*,
        (SELECT COUNT(*) FROM event_registrations er WHERE er.event_id = e.id) AS registration_count
       FROM events e
       WHERE e.club_id = ? AND e.status = 'upcoming'
       ORDER BY e.event_date ASC`
    )
    .all(row.id)
    .map(formatClubEvent);

  const previousEvents = db
    .prepare(
      `SELECT e.*,
        (SELECT COUNT(*) FROM event_registrations er WHERE er.event_id = e.id) AS registration_count
       FROM events e
       WHERE e.club_id = ? AND e.status = 'previous'
       ORDER BY e.event_date DESC`
    )
    .all(row.id)
    .map(formatClubEvent);

  res.json({
    club: formatClub(row, { is_joined: isJoined }),
    upcomingEvents,
    previousEvents
  });
});

// POST /api/clubs/:id/join — Toggle club membership (Join / Leave)
router.post('/:id/join', authenticateToken, (req, res) => {
  const clubId = Number(req.params.id);
  const club = db.prepare('SELECT id, name FROM clubs WHERE id = ?').get(clubId);

  if (!club) {
    return res.status(404).json({ error: 'Club not found.' });
  }

  const existing = db
    .prepare('SELECT id FROM club_memberships WHERE user_id = ? AND club_id = ?')
    .get(req.user.id, clubId);

  let joined;
  let message;

  if (existing) {
    db.prepare('DELETE FROM club_memberships WHERE id = ?').run(existing.id);
    joined = false;
    message = `You left ${club.name}.`;
  } else {
    db.prepare('INSERT INTO club_memberships (user_id, club_id) VALUES (?, ?)').run(
      req.user.id,
      clubId
    );
    joined = true;
    message = `You joined ${club.name}! Check your Profile to view all joined clubs.`;
  }

  const memberCount = db
    .prepare('SELECT COUNT(*) AS count FROM club_memberships WHERE club_id = ?')
    .get(clubId).count;

  res.json({ joined, message, member_count: memberCount });
});

// POST /api/clubs — Admin creates a new club
router.post('/', authenticateToken, requireAdmin, (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const category = String(req.body.category || '').trim();

    if (!name || !VALID_CATEGORIES.includes(category)) {
      return res.status(400).json({
        error: `Club name and a valid category (${VALID_CATEGORIES.join(', ')}) are required.`
      });
    }

    const baseSlug = makeSlug(req.body.slug || name);
    let slug = baseSlug;
    let counter = 1;
    while (db.prepare('SELECT id FROM clubs WHERE slug = ?').get(slug)) {
      slug = `${baseSlug}-${counter++}`;
    }

    const coreTeamJson = JSON.stringify(safeParseJson(req.body.core_team, []));
    const otherPlatformsJson = JSON.stringify(safeParseJson(req.body.other_platforms, []));
    const achievementsJson = JSON.stringify(safeParseJson(req.body.achievements, []));

    const interestTags = Array.isArray(req.body.interest_tags)
      ? req.body.interest_tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean).join(',')
      : String(req.body.interest_tags || '')
          .split(',')
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean)
          .join(',');

    const result = db
      .prepare(
        `INSERT INTO clubs (
          name, slug, tagline, category, description, interest_tags,
          faculty_coordinator, student_head, core_team_json, contact_email,
          website_url, instagram_url, linkedin_url, other_platforms_json,
          recruitment_info, achievements_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        name,
        slug,
        String(req.body.tagline || '').trim(),
        category,
        String(req.body.description || '').trim(),
        interestTags,
        String(req.body.faculty_coordinator || 'TBD (Update via Admin)').trim(),
        String(req.body.student_head || 'TBD (Update via Admin)').trim(),
        coreTeamJson,
        String(req.body.contact_email || '').trim(),
        String(req.body.website_url || '').trim(),
        String(req.body.instagram_url || '').trim(),
        String(req.body.linkedin_url || '').trim(),
        otherPlatformsJson,
        String(req.body.recruitment_info || '').trim(),
        achievementsJson
      );

    const created = db.prepare('SELECT * FROM clubs WHERE id = ?').get(result.lastInsertRowid);
    return res.status(201).json({
      message: 'Club created successfully.',
      club: formatClub(created)
    });
  } catch (err) {
    console.error('Create club error:', err);
    return res.status(500).json({ error: 'Failed to create club.' });
  }
});

// PUT /api/clubs/:id — Admin updates club details
router.put('/:id', authenticateToken, requireAdmin, (req, res) => {
  try {
    const clubId = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM clubs WHERE id = ?').get(clubId);
    if (!existing) {
      return res.status(404).json({ error: 'Club not found.' });
    }

    const name = String(req.body.name ?? existing.name).trim();
    const category = String(req.body.category ?? existing.category).trim();
    if (!name || !VALID_CATEGORIES.includes(category)) {
      return res.status(400).json({
        error: `Club name and valid category (${VALID_CATEGORIES.join(', ')}) are required.`
      });
    }

    const slug = req.body.slug ? makeSlug(req.body.slug) : existing.slug;
    const conflict = db.prepare('SELECT id FROM clubs WHERE slug = ? AND id != ?').get(slug, clubId);
    if (conflict) {
      return res.status(409).json({ error: 'Another club already uses this slug.' });
    }

    const interestTags =
      req.body.interest_tags !== undefined
        ? Array.isArray(req.body.interest_tags)
          ? req.body.interest_tags.map((t) => String(t).trim().toLowerCase()).filter(Boolean).join(',')
          : String(req.body.interest_tags)
              .split(',')
              .map((t) => t.trim().toLowerCase())
              .filter(Boolean)
              .join(',')
        : existing.interest_tags;

    const coreTeamJson =
      req.body.core_team !== undefined
        ? JSON.stringify(safeParseJson(req.body.core_team, []))
        : existing.core_team_json;

    const otherPlatformsJson =
      req.body.other_platforms !== undefined
        ? JSON.stringify(safeParseJson(req.body.other_platforms, []))
        : existing.other_platforms_json;

    const achievementsJson =
      req.body.achievements !== undefined
        ? JSON.stringify(safeParseJson(req.body.achievements, []))
        : existing.achievements_json;

    db.prepare(
      `UPDATE clubs SET
        name = ?, slug = ?, tagline = ?, category = ?, description = ?, interest_tags = ?,
        faculty_coordinator = ?, student_head = ?, core_team_json = ?, contact_email = ?,
        website_url = ?, instagram_url = ?, linkedin_url = ?, other_platforms_json = ?,
        recruitment_info = ?, achievements_json = ?
       WHERE id = ?`
    ).run(
      name,
      slug,
      String(req.body.tagline ?? existing.tagline).trim(),
      category,
      String(req.body.description ?? existing.description).trim(),
      interestTags,
      String(req.body.faculty_coordinator ?? existing.faculty_coordinator).trim(),
      String(req.body.student_head ?? existing.student_head).trim(),
      coreTeamJson,
      String(req.body.contact_email ?? existing.contact_email).trim(),
      String(req.body.website_url ?? existing.website_url).trim(),
      String(req.body.instagram_url ?? existing.instagram_url).trim(),
      String(req.body.linkedin_url ?? existing.linkedin_url).trim(),
      otherPlatformsJson,
      String(req.body.recruitment_info ?? existing.recruitment_info).trim(),
      achievementsJson,
      clubId
    );

    const updated = db.prepare('SELECT * FROM clubs WHERE id = ?').get(clubId);
    return res.json({
      message: 'Club updated successfully.',
      club: formatClub(updated)
    });
  } catch (err) {
    console.error('Update club error:', err);
    return res.status(500).json({ error: 'Failed to update club.' });
  }
});

// DELETE /api/clubs/:id — Admin deletes club (and its events/memberships via CASCADE)
router.delete('/:id', authenticateToken, requireAdmin, (req, res) => {
  const clubId = Number(req.params.id);
  const existing = db.prepare('SELECT id, name FROM clubs WHERE id = ?').get(clubId);
  if (!existing) {
    return res.status(404).json({ error: 'Club not found.' });
  }

  db.prepare('DELETE FROM clubs WHERE id = ?').run(clubId);
  return res.json({ message: `Deleted club "${existing.name}" successfully.` });
});

// TODO (Phase 2 - 40%): Add club logo/banner image upload endpoint and club gallery endpoint.

module.exports = router;
