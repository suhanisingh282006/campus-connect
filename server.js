// ==========================================================
// server.js — Campus Connect (ABESEC) Main Express Server
// Ek hi server se frontend (public/) aur backend REST APIs dono chalte hain.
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

// Safety check: JWT_SECRET bina start mat karo
if (!process.env.JWT_SECRET) {
  console.error('ERROR: JWT_SECRET is missing in .env file. Copy .env.example to .env and set a secret key.');
  process.exit(1);
}

// ==================== Global Middleware ====================
app.use(cors());
app.use(express.json({ limit: '2mb' }));

// Static frontend files serve karo (public/ folder)
app.use(express.static(path.join(__dirname, 'public')));

// ==================== API Routes ====================
app.use('/api/auth', authRoutes);
app.use('/api/clubs', clubRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/admin', adminRoutes);

// Public campus overview stats (landing page ke counters ke liye)
app.get('/api/stats', (req, res) => {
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
  const registrationCount = db
    .prepare('SELECT COUNT(*) AS count FROM event_registrations')
    .get().count;

  const categoryRows = db
    .prepare('SELECT category, COUNT(*) AS count FROM clubs GROUP BY category')
    .all();

  const categoryCounts = {};
  categoryRows.forEach((row) => {
    categoryCounts[row.category] = row.count;
  });

  res.json({
    clubCount,
    eventCount: upcomingEventCount + previousEventCount,
    upcomingEventCount,
    previousEventCount,
    studentCount,
    registrationCount,
    categoryCounts
  });
});

// Unknown API routes ke liye clean 404 JSON
app.use('/api', (req, res) => {
  res.status(404).json({ error: `API endpoint not found: ${req.method} ${req.originalUrl}` });
});

// Global error handler (server crash hone se bachane ke liye)
app.use((err, req, res, next) => {
  console.error('Server error:', err.message);
  res.status(err.status || 500).json({ error: 'Something went wrong on the server.' });
});

// TODO (Phase 2 - 40%): Add WebSocket/SSE route for real-time club announcements,
// rate limiting middleware, and scheduled reminder emails for registered events.

app.listen(PORT, () => {
  console.log(`Campus Connect (ABESEC) server is running at http://localhost:${PORT}`);
});
