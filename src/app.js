'use strict';

const express = require('express');
const cookieParser = require('cookie-parser');
const path = require('path');

const authRoutes = require('./routes/auth.routes');
const fileRoutes = require('./routes/file.routes');
const folderRoutes = require('./routes/folder.routes');
const uploadRoutes = require('./routes/upload.routes');

const app = express();

// Behind a single reverse proxy (Traefik): trust the first hop so the real
// client IP is read from X-Forwarded-For (required by express-rate-limit).
app.set('trust proxy', 1);

// ─── Global middleware ──────────────────────────────────────────────────────
app.use(express.json());
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

// ─── API routes ─────────────────────────────────────────────────────────────
app.use('/api', authRoutes);
app.use('/api', fileRoutes);
app.use('/api', folderRoutes);
app.use('/api', uploadRoutes);

// ─── SPA catch-all ──────────────────────────────────────────────────────────
app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ─── Global error handler ───────────────────────────────────────────────────
app.use((err, _req, res, _next) => {
  console.error('Unhandled error:', err);
  if (!res.headersSent) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

module.exports = app;
