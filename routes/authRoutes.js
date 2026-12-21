// ==========================================================
// routes/authRoutes.js — Signup, Login & Current User
// Passwords bcrypt (10 rounds) se hash hote hain aur login/signup
// par 7-day JWT token issue hota hai.
// ==========================================================

const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../database/db');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();
const SALT_ROUNDS = 10;

// Helper: Clean user object return karo (never expose password_hash!)
function formatUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    branch: user.branch || '',
    year: user.year || '',
    role: user.role,
    interests: user.interests
      ? user.interests
          .split(',')
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean)
      : [],
    created_at: user.created_at
  };
}

// Helper: 7-day JWT token banana
function signToken(user) {
  return jwt.sign(
    { userId: user.id, role: user.role, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
}

// POST /api/auth/signup — New student account registration
router.post('/signup', async (req, res) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const branch = String(req.body.branch || '').trim();
    const year = String(req.body.year || '').trim();

    // Interests array ya comma-separated string dono support karo
    let interestsList = [];
    if (Array.isArray(req.body.interests)) {
      interestsList = req.body.interests
        .map((i) => String(i).trim().toLowerCase())
        .filter(Boolean);
    } else if (typeof req.body.interests === 'string') {
      interestsList = req.body.interests
        .split(',')
        .map((i) => i.trim().toLowerCase())
        .filter(Boolean);
    }
    const interestsStr = [...new Set(interestsList)].join(',');

    // Basic validation
    if (!name || !email || !password || !branch || !year) {
      return res.status(400).json({
        error: 'Name, email, password, branch, and year are required.'
      });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }

    // Check if email already exists
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      return res.status(409).json({
        error: 'An account with this email already exists. Please log in instead.'
      });
    }

    // Hash password with bcrypt (10 salt rounds)
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    // Role hamesha 'student' set hoga public signup se (security best practice)
    const result = db
      .prepare(
        `INSERT INTO users (name, email, password_hash, branch, year, role, interests)
         VALUES (?, ?, ?, ?, ?, 'student', ?)`
      )
      .run(name, email, passwordHash, branch, year, interestsStr);

    const newUser = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
    const token = signToken(newUser);

    return res.status(201).json({
      message: 'Account created successfully! Welcome to Campus Connect.',
      token,
      user: formatUser(newUser)
    });
  } catch (err) {
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }
    console.error('Signup error:', err);
    return res.status(500).json({ error: 'Could not create account. Please try again.' });
  }
});

// POST /api/auth/login — Student or Admin login
router.post('/login', async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = signToken(user);

    return res.json({
      message: `Welcome back, ${user.name}!`,
      token,
      user: formatUser(user)
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Could not log in. Please try again.' });
  }
});

// GET /api/auth/me — Currently logged-in user details
router.get('/me', authenticateToken, (req, res) => {
  return res.json({ user: formatUser(req.user) });
});

// TODO (Phase 2 - 40%): Add ABESEC email verification OTP, password reset flow,
// and Google Workspace (@abes.ac.in) OAuth sign-in.

module.exports = router;
