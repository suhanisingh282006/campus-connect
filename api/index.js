// ==========================================================
// api/index.js — Vercel Serverless Entry Point
// Vercel routes all /api/* requests to this exported Express app.
// Static frontend files in public/ are served directly by Vercel CDN.
// ==========================================================

const app = require('../server');

module.exports = app;
