// ==========================================================
// routes/clubRoutes.js — Clubs Directory, Details, Join & Admin CRUD
// ==========================================================

const express = require('express');
const db = require('../database/db');
const { authenticateToken, optionalAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

const VALID_CATEGORIES = ['Technical', 'Cultural', 'Sports', 'Social Service'];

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

function makeSlug(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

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
    member_count: Number(row.member_count || 0),
    event_count: Number(row.event_count || 0),
    upcoming_event_count: Number(row.upcoming_event_count || 0),
    created_at: row.created_at,
    ...extra
  };
}

function formatClubEvent(ev) {
  return {
    ...ev,
    registration_count: Number(ev.registration_count || 0),
    winners: safeParseJson(ev.winners_json, [])
  };
}

// GET /api/clubs — List & filter clubs (category, search)
router.get('/', optionalAuth, async (req, res, next) => {
  try {
    const category = String(req.query.category || '').trim();
    const search = String(req.query.search || '').trim();
    const likeOp = db.isPostgres ? 'ILIKE' : 'LIKE';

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
      sql += ` AND (c.name ${likeOp} ? OR c.tagline ${likeOp} ? OR c.description ${likeOp} ? OR c.interest_tags ${likeOp} ? OR c.student_head ${likeOp} ?)`;
      const pattern = `%${search}%`;
      params.push(pattern, pattern, pattern, pattern, pattern);
    }

    sql += ' ORDER BY c.category ASC, c.name ASC';
    const rows = await db.all(sql, params);

    let joinedIds = new Set();
    if (req.user) {
      const memberships = await db.all(
        'SELECT club_id FROM club_memberships WHERE user_id = ?',
        [req.user.id]
      );
      joinedIds = new Set(memberships.map((m) => m.club_id));
    }

    const clubs = rows.map((row) =>
      formatClub(row, { is_joined: joinedIds.has(row.id) })
    );

    res.json({ clubs });
  } catch (err) {
    next(err);
  }
});

// GET /api/clubs/:identifier — Single club details (supports numeric id OR slug)
router.get('/:identifier', optionalAuth, async (req, res, next) => {
  try {
    const identifier = String(req.params.identifier || '').trim();
    const isNumeric = /^\d+$/.test(identifier);

    const row = await db.get(
      `SELECT c.*,
        (SELECT COUNT(*) FROM club_memberships cm WHERE cm.club_id = c.id) AS member_count,
        (SELECT COUNT(*) FROM events e WHERE e.club_id = c.id) AS event_count,
        (SELECT COUNT(*) FROM events e WHERE e.club_id = c.id AND e.status = 'upcoming') AS upcoming_event_count
       FROM clubs c
       WHERE ${isNumeric ? 'c.id = ?' : 'c.slug = ?'}`,
      [isNumeric ? Number(identifier) : identifier]
    );

    if (!row) {
      return res.status(404).json({ error: 'Club not found.' });
    }

    let isJoined = false;
    if (req.user) {
      const membership = await db.get(
        'SELECT id FROM club_memberships WHERE user_id = ? AND club_id = ?',
        [req.user.id, row.id]
      );
      isJoined = Boolean(membership);
    }

    const upcomingRows = await db.all(
      `SELECT e.*,
        (SELECT COUNT(*) FROM event_registrations er WHERE er.event_id = e.id) AS registration_count
       FROM events e
       WHERE e.club_id = ? AND e.status = 'upcoming'
       ORDER BY e.event_date ASC`,
      [row.id]
    );

    const previousRows = await db.all(
      `SELECT e.*,
        (SELECT COUNT(*) FROM event_registrations er WHERE er.event_id = e.id) AS registration_count
       FROM events e
       WHERE e.club_id = ? AND e.status = 'previous'
       ORDER BY e.event_date DESC`,
      [row.id]
    );

    res.json({
      club: formatClub(row, { is_joined: isJoined }),
      upcomingEvents: upcomingRows.map(formatClubEvent),
      previousEvents: previousRows.map(formatClubEvent)
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/clubs/:id/join — Toggle club membership (Join / Leave)
router.post('/:id/join', authenticateToken, async (req, res, next) => {
  try {
    const clubId = Number(req.params.id);
    const club = await db.get('SELECT id, name FROM clubs WHERE id = ?', [clubId]);

    if (!club) {
      return res.status(404).json({ error: 'Club not found.' });
    }

    const existing = await db.get(
      'SELECT id FROM club_memberships WHERE user_id = ? AND club_id = ?',
      [req.user.id, clubId]
    );

    let joined;
    let message;

    if (existing) {
      await db.run('DELETE FROM club_memberships WHERE id = ?', [existing.id]);
      joined = false;
      message = `You left ${club.name}.`;
    } else {
      await db.run('INSERT INTO club_memberships (user_id, club_id) VALUES (?, ?)', [
        req.user.id,
        clubId
      ]);
      joined = true;
      message = `You joined ${club.name}! Check your Profile to view all joined clubs.`;
    }

    const countRow = await db.get(
      'SELECT COUNT(*) AS count FROM club_memberships WHERE club_id = ?',
      [clubId]
    );

    res.json({ joined, message, member_count: Number(countRow.count) });
  } catch (err) {
    next(err);
  }
});

// POST /api/clubs — Admin creates a new club
router.post('/', authenticateToken, requireAdmin, async (req, res) => {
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
    while (await db.get('SELECT id FROM clubs WHERE slug = ?', [slug])) {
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

    const result = await db.run(
      `INSERT INTO clubs (
        name, slug, tagline, category, description, interest_tags,
        faculty_coordinator, student_head, core_team_json, contact_email,
        website_url, instagram_url, linkedin_url, other_platforms_json,
        recruitment_info, achievements_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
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
      ]
    );

    const created = await db.get('SELECT * FROM clubs WHERE id = ?', [result.lastInsertRowid]);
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
router.put('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const clubId = Number(req.params.id);
    const existing = await db.get('SELECT * FROM clubs WHERE id = ?', [clubId]);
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
    const conflict = await db.get('SELECT id FROM clubs WHERE slug = ? AND id != ?', [
      slug,
      clubId
    ]);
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

    await db.run(
      `UPDATE clubs SET
        name = ?, slug = ?, tagline = ?, category = ?, description = ?, interest_tags = ?,
        faculty_coordinator = ?, student_head = ?, core_team_json = ?, contact_email = ?,
        website_url = ?, instagram_url = ?, linkedin_url = ?, other_platforms_json = ?,
        recruitment_info = ?, achievements_json = ?
       WHERE id = ?`,
      [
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
      ]
    );

    const updated = await db.get('SELECT * FROM clubs WHERE id = ?', [clubId]);
    return res.json({
      message: 'Club updated successfully.',
      club: formatClub(updated)
    });
  } catch (err) {
    console.error('Update club error:', err);
    return res.status(500).json({ error: 'Failed to update club.' });
  }
});

// DELETE /api/clubs/:id — Admin deletes club
router.delete('/:id', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const clubId = Number(req.params.id);
    const existing = await db.get('SELECT id, name FROM clubs WHERE id = ?', [clubId]);
    if (!existing) {
      return res.status(404).json({ error: 'Club not found.' });
    }

    await db.run('DELETE FROM clubs WHERE id = ?', [clubId]);
    return res.json({ message: `Deleted club "${existing.name}" successfully.` });
  } catch (err) {
    next(err);
  }
});

// TODO (Phase 2 - 40%): Add club logo/banner image upload endpoint and club gallery endpoint.

module.exports = router;
