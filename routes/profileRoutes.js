// ==========================================================
// routes/profileRoutes.js — Common Student Profile, Registrations
// & Rule-Based Club Recommendation Engine (Shared across all 27 clubs)
// ==========================================================

const express = require('express');
const db = require('../database/db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

function parseTags(str) {
  if (!str) return [];
  return [...new Set(str.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean))];
}

// GET /api/profile — Common user profile + joined clubs + registered events
router.get('/', authenticateToken, async (req, res, next) => {
  try {
    const user = req.user;
    const interests = parseTags(user.interests);

    const joinedClubs = await db.all(
      `SELECT c.id, c.name, c.slug, c.tagline, c.category, c.student_head, cm.joined_at
       FROM club_memberships cm
       JOIN clubs c ON c.id = cm.club_id
       WHERE cm.user_id = ?
       ORDER BY cm.joined_at DESC`,
      [user.id]
    );

    const registrations = await db.all(
      `SELECT er.id, er.ticket_code, er.qr_data_url, er.registered_at,
              e.id AS event_id, e.title, e.event_date, e.venue, e.category, e.status,
              c.name AS club_name, c.slug AS club_slug
       FROM event_registrations er
       JOIN events e ON e.id = er.event_id
       JOIN clubs c ON c.id = e.club_id
       WHERE er.user_id = ?
       ORDER BY e.event_date ASC`,
      [user.id]
    );

    res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        branch: user.branch,
        year: user.year,
        role: user.role,
        interests,
        created_at: user.created_at
      },
      joinedClubs,
      registrations
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/profile/interests — Update student interests & basic profile
router.put('/interests', authenticateToken, async (req, res, next) => {
  try {
    let tags = [];
    if (Array.isArray(req.body.interests)) {
      tags = req.body.interests.map((t) => String(t).trim().toLowerCase()).filter(Boolean);
    } else if (typeof req.body.interests === 'string') {
      tags = req.body.interests.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean);
    }
    const uniqueTags = [...new Set(tags)];
    const interestsStr = uniqueTags.join(',');

    const name = req.body.name ? String(req.body.name).trim() : req.user.name;
    const branch = req.body.branch !== undefined ? String(req.body.branch).trim() : req.user.branch;
    const year = req.body.year !== undefined ? String(req.body.year).trim() : req.user.year;

    if (!name) {
      return res.status(400).json({ error: 'Name cannot be empty.' });
    }

    await db.run(
      'UPDATE users SET name = ?, branch = ?, year = ?, interests = ? WHERE id = ?',
      [name, branch, year, interestsStr, req.user.id]
    );

    res.json({
      message: 'Profile & interests updated successfully! Recommendations refreshed.',
      user: {
        ...req.user,
        name,
        branch,
        year,
        interests: uniqueTags
      }
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/profile/registrations — All QR tickets for current student
router.get('/registrations', authenticateToken, async (req, res, next) => {
  try {
    const registrations = await db.all(
      `SELECT er.id, er.ticket_code, er.qr_data_url, er.registered_at,
              e.id AS event_id, e.title, e.description, e.event_date, e.venue,
              e.category, e.status, e.prize_pool,
              c.id AS club_id, c.name AS club_name, c.slug AS club_slug
       FROM event_registrations er
       JOIN events e ON e.id = er.event_id
       JOIN clubs c ON c.id = e.club_id
       WHERE er.user_id = ?
       ORDER BY er.registered_at DESC`,
      [req.user.id]
    );

    res.json({ registrations });
  } catch (err) {
    next(err);
  }
});

// GET /api/profile/recommendations — Pure JS Rule-Based Club Recommendation Engine
router.get('/recommendations', authenticateToken, async (req, res, next) => {
  try {
    const studentInterests = parseTags(req.user.interests);

    if (studentInterests.length === 0) {
      return res.json({
        studentInterests: [],
        recommendations: [],
        message: 'Select at least one interest on your Profile page to get personalized club matches!'
      });
    }

    const clubs = await db.all(
      `SELECT c.id, c.name, c.slug, c.tagline, c.category, c.interest_tags, c.student_head,
              (SELECT COUNT(*) FROM club_memberships cm WHERE cm.club_id = c.id) AS member_count
       FROM clubs c`
    );

    const joinedRows = await db.all(
      'SELECT club_id FROM club_memberships WHERE user_id = ?',
      [req.user.id]
    );
    const joinedIds = new Set(joinedRows.map((row) => row.club_id));

    const scoredClubs = clubs
      .map((club) => {
        const clubTags = parseTags(club.interest_tags);
        const matchedTags = studentInterests.filter((tag) => clubTags.includes(tag));

        if (matchedTags.length === 0) return null;

        const matchPercentage = Math.min(
          100,
          Math.round((matchedTags.length / studentInterests.length) * 100)
        );
        const clubCoverage = clubTags.length > 0 ? matchedTags.length / clubTags.length : 0;

        return {
          id: club.id,
          name: club.name,
          slug: club.slug,
          tagline: club.tagline,
          category: club.category,
          student_head: club.student_head,
          member_count: Number(club.member_count || 0),
          interest_tags: clubTags,
          matched_tags: matchedTags,
          match_percentage: matchPercentage,
          club_coverage: clubCoverage,
          is_joined: joinedIds.has(club.id)
        };
      })
      .filter(Boolean)
      .sort((a, b) => {
        if (b.match_percentage !== a.match_percentage) {
          return b.match_percentage - a.match_percentage;
        }
        if (b.club_coverage !== a.club_coverage) {
          return b.club_coverage - a.club_coverage;
        }
        return Number(a.is_joined) - Number(b.is_joined);
      })
      .slice(0, 8)
      .map(({ club_coverage, ...cleanClub }) => cleanClub);

    res.json({
      studentInterests,
      recommendations: scoredClubs,
      message:
        scoredClubs.length > 0
          ? `Found ${scoredClubs.length} club matches based on your interests.`
          : 'No clubs matched your current interests yet. Try selecting more tags!'
    });
  } catch (err) {
    next(err);
  }
});

// TODO (Phase 2 - 40%): Upgrade recommendations with event-attendance history weighting
// and add student avatar/profile photo upload.

module.exports = router;
