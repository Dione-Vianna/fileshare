'use strict';

const express = require('express');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const mime = require('mime-types');

const app = express();
const PORT = process.env.PORT || 3000;
const PIN_CODE = process.env.PIN_CODE || '123456';
const SESSION_SECRET = process.env.SESSION_SECRET || 'fallback_secret_change_me';
const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');
const JWT_EXPIRY = '7d';
const COOKIE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

// Ensure uploads directory exists
async function ensureUploadsDir() {
  try {
    await fs.promises.access(UPLOADS_DIR);
  } catch {
    await fs.promises.mkdir(UPLOADS_DIR, { recursive: true });
  }
}
ensureUploadsDir();

// Multer DiskStorage — files never loaded into memory
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const sanitized = file.originalname
      .replace(/[^a-zA-Z0-9._\-\u00C0-\u017E ]/g, '_')
      .replace(/\s+/g, '_');
    cb(null, `${Date.now()}_${sanitized}`);
  },
});

const upload = multer({
  storage,
  limits: { files: 50, fileSize: 10 * 1024 * 1024 * 1024 }, // 10 GB per file
});

// Middleware
app.use(express.json());
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

// JWT auth middleware
function requireAuth(req, res, next) {
  const token = req.cookies?.token;
  if (!token) return res.status(401).json({ error: 'Unauthorized' });

  try {
    req.user = jwt.verify(token, SESSION_SECRET);
    next();
  } catch {
    res.clearCookie('token');
    res.status(401).json({ error: 'Session expired' });
  }
}

// ─── Routes ────────────────────────────────────────────────────────────────

// POST /api/login
app.post('/api/login', (req, res) => {
  const { pin } = req.body;
  if (!pin || String(pin) !== String(PIN_CODE)) {
    return res.status(401).json({ error: 'Invalid PIN' });
  }

  const token = jwt.sign({ authenticated: true }, SESSION_SECRET, { expiresIn: JWT_EXPIRY });
  res
    .cookie('token', token, {
      httpOnly: true,
      sameSite: 'strict',
      maxAge: COOKIE_MAX_AGE,
    })
    .json({ ok: true });
});

// POST /api/logout
app.post('/api/logout', (_req, res) => {
  res.clearCookie('token').json({ ok: true });
});

// GET /api/me
app.get('/api/me', requireAuth, (_req, res) => {
  res.json({ authenticated: true });
});

// GET /api/files
app.get('/api/files', requireAuth, async (_req, res) => {
  try {
    const entries = await fs.promises.readdir(UPLOADS_DIR);
    const files = await Promise.all(
      entries.map(async (saved) => {
        const full = path.join(UPLOADS_DIR, saved);
        const stat = await fs.promises.stat(full);
        // Strip timestamp prefix to recover original name
        const original = saved.replace(/^\d+_/, '');
        return {
          saved,          // name on disk (used for download/delete)
          name: original, // display name
          size: stat.size,
          mtime: stat.mtime.toISOString(),
        };
      })
    );
    files.sort((a, b) => new Date(b.mtime) - new Date(a.mtime));
    res.json(files);
  } catch (err) {
    res.status(500).json({ error: 'Failed to list files' });
  }
});

// POST /api/upload
app.post('/api/upload', requireAuth, upload.array('files', 50), (req, res) => {
  if (!req.files?.length) return res.status(400).json({ error: 'No files received' });
  res.json({ uploaded: req.files.length });
});

// GET /api/download/:filename
app.get('/api/download/:filename', requireAuth, async (req, res) => {
  try {
    const filename = path.basename(req.params.filename);
    const filepath = path.join(UPLOADS_DIR, filename);

    try {
      await fs.promises.access(filepath);
    } catch {
      return res.status(404).json({ error: 'File not found' });
    }

    const original = filename.replace(/^\d+_/, '');
    const mimeType = mime.lookup(original) || 'application/octet-stream';

    res.setHeader('Content-Type', mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(original)}`
    );
    res.sendFile(filepath);
  } catch (err) {
    res.status(500).json({ error: 'Failed to download file' });
  }
});

// DELETE /api/files/:filename
app.delete('/api/files/:filename', requireAuth, async (req, res) => {
  try {
    const filename = path.basename(req.params.filename);
    const filepath = path.join(UPLOADS_DIR, filename);

    try {
      await fs.promises.access(filepath);
    } catch {
      return res.status(404).json({ error: 'File not found' });
    }

    await fs.promises.unlink(filepath);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Failed to delete file' });
  }
});

// Catch-all → SPA
app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`FileShare running on port ${PORT}`);
});
