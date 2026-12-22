// ==========================================================
// server.js — Campus Connect (ABESEC) Main Express Server
// Runs locally (`node server.js`) AND exports `app` for Vercel serverless (`api/index.js`).
// Supports Supabase PostgreSQL (via DATABASE_URL) or local SQLite fallback.
// ==========================================================

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const express = require('express');
const cors = require('cors');
const db = require('./database/db');

// Saare API route files import karo
const authRoutes = require('./routes/authRoutes');
const clubRoutes = require('./routes/clubRoutes');
const eventRoutes = require('./routes/eventRoutes');
const profileRoutes = require('./routes/profileRoutes');
const adminRoutes = require('./routes/adminRoutes');

const app = express();
const PORT = process.env.PORT || 3000;

// Safety check: JWT_SECRET must be set in .env (local) or Vercel Env Vars (production)
if (!process.env.JWT_SECRET) {
  console.error('ERROR: JWT_SECRET is missing. Set it in .env or Vercel Environment Variables.');
  if (require.main === module) {
    process.exit(1);
  }
}

// ==================== Global Middleware ====================
app.use(cors());
app.use(express.json({ limit: '2mb' }));

// Static frontend files serve karo (works both locally AND on Vercel Express runtime)
app.use(express.static(path.join(__dirname, 'public')));

// Fallback: explicitly serve index.html on root "/" in serverless environments
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ==================== API Routes ====================
app.use('/api/auth', authRoutes);
app.use('/api/clubs', clubRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/admin', adminRoutes);

// Public campus overview stats (landing page ke counters ke liye)
app.get('/api/stats', async (req, res, next) => {
  try {
    const clubRow = await db.get('SELECT COUNT(*) AS count FROM clubs');
    const upcomingRow = await db.get(
      "SELECT COUNT(*) AS count FROM events WHERE status = 'upcoming'"
    );
    const previousRow = await db.get(
      "SELECT COUNT(*) AS count FROM events WHERE status = 'previous'"
    );
    const studentRow = await db.get("SELECT COUNT(*) AS count FROM users WHERE role = 'student'");
    const regRow = await db.get('SELECT COUNT(*) AS count FROM event_registrations');
    const categoryRows = await db.all(
      'SELECT category, COUNT(*) AS count FROM clubs GROUP BY category'
    );

    const categoryCounts = {};
    categoryRows.forEach((row) => {
      categoryCounts[row.category] = Number(row.count);
    });

    const upcomingEventCount = Number(upcomingRow.count);
    const previousEventCount = Number(previousRow.count);

    res.json({
      clubCount: Number(clubRow.count),
      eventCount: upcomingEventCount + previousEventCount,
      upcomingEventCount,
      previousEventCount,
      studentCount: Number(studentRow.count),
      registrationCount: Number(regRow.count),
      categoryCounts
    });
  } catch (err) {
    next(err);
  }
});

// Health check (handy for verifying Vercel + Supabase deployment)
app.get('/api/health', async (req, res) => {
  try {
    await db.get('SELECT 1 AS ok');
    res.json({ ok: true, database: db.mode });
  } catch (err) {
    res.status(err.status || 500).json({
      ok: false,
      database: db.mode,
      error: err.status === 503 ? err.message : 'Database connection failed.'
    });
  }
});

// Unknown API routes ke liye clean 404 JSON
app.use('/api', (req, res) => {
  res.status(404).json({ error: `API endpoint not found: ${req.method} ${req.originalUrl}` });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Server error:', err.message);
  const status = err.status || 500;
  res.status(status).json({
    error: status === 503 ? err.message : 'Something went wrong on the server.'
  });
});

// Start listening ONLY when executed directly (`node server.js`), NOT when imported by Vercel
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Campus Connect (ABESEC) server is running at http://localhost:${PORT}`);
  });
}

module.exports = app;
