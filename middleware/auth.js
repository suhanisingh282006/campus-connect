// ==========================================================
// middleware/auth.js — JWT Verification & Role Guards
// Protected API routes se pehle ye middleware token check karta hai
// aur admin-only routes par student ko block kar deta hai.
// ==========================================================

const jwt = require('jsonwebtoken');
const db = require('../database/db');

// Helper: Request header se Bearer token nikaalna
function extractToken(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

// Helper: Token verify karke fresh user record DB se lao (without password_hash)
function getUserFromToken(token) {
  const decoded = jwt.verify(token, process.env.JWT_SECRET);
  return db
    .prepare(
      'SELECT id, name, email, branch, year, role, interests, created_at FROM users WHERE id = ?'
    )
    .get(decoded.userId);
}

// Required Auth: Agar valid token nahi hai toh 401 return karega
function authenticateToken(req, res, next) {
  const token = extractToken(req);

  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Please log in first.' });
  }

  try {
    const user = getUserFromToken(token);
    if (!user) {
      return res.status(401).json({ error: 'User account not found. Please log in again.' });
    }
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired session. Please log in again.' });
  }
}

// Optional Auth: Agar token hai toh req.user attach karo, warna guest ki tarah continue karo
// (Public club/event detail pages par is_joined / is_registered dikhane ke liye useful)
function optionalAuth(req, res, next) {
  const token = extractToken(req);
  if (!token) {
    req.user = null;
    return next();
  }

  try {
    req.user = getUserFromToken(token) || null;
  } catch (err) {
    req.user = null;
  }
  next();
}

// Admin Role Guard: Sirf role === 'admin' wale users aage ja sakte hain
function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied. Admin privileges required.' });
  }
  next();
}

module.exports = {
  authenticateToken,
  optionalAuth,
  requireAdmin
};
