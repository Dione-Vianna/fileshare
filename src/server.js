'use strict';

const express = require('express');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const mime = require('mime-types');
const archiver = require('archiver');
const rateLimit = require('express-rate-limit');

const app = express();
const PORT = process.env.PORT || 3000;
const PIN_CODE = process.env.PIN_CODE || '123456';
const SESSION_SECRET = process.env.SESSION_SECRET || 'fallback_secret_change_me';
const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');
const JWT_EXPIRY = '7d';
const COOKIE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;
const MAX_DIR_DEPTH = 10;

// Warn if SESSION_SECRET is using the default value
if (SESSION_SECRET === 'fallback_secret_change_me') {
  console.warn(
    '\x1b[33m⚠  WARNING: SESSION_SECRET is using the default value. ' +
    'Set the SESSION_SECRET environment variable to a secure random string before deploying to production.\x1b[0m'
  );
}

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

// Rate limiter for login endpoint
const loginLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 5,              // 5 attempts per minute
  message: { error: 'Too many login attempts. Try again in a minute.' },
  standardHeaders: true,
  legacyHeaders: false,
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

// ─── Helpers ───────────────────────────────────────────────────────────────

/**
 * Resolve a user-supplied path safely within a base directory.
 * Prevents path traversal attacks (../, absolute paths, etc.)
 * Returns the resolved absolute path or throws an error.
 */
function resolveSafePath(basePath, userPath) {
  if (!userPath) return basePath;

  // Reject paths containing null bytes
  if (userPath.includes('\0')) {
    throw new Error('Invalid path');
  }

  // Reject paths with explicit traversal patterns
  const normalized = userPath.replace(/\\/g, '/');
  if (normalized.split('/').some(seg => seg === '..')) {
    throw new Error('Path traversal detected');
  }

  // Normalize and resolve the full path
  const resolved = path.resolve(basePath, userPath);

  // Ensure the resolved path starts with basePath
  const normalizedBase = path.resolve(basePath) + path.sep;
  if (!resolved.startsWith(normalizedBase) && resolved !== path.resolve(basePath)) {
    throw new Error('Path traversal detected');
  }

  // Enforce maximum directory depth
  const relativePart = path.relative(basePath, resolved);
  const depth = relativePart.split(path.sep).filter(Boolean).length;
  if (depth > MAX_DIR_DEPTH) {
    throw new Error(`Maximum directory depth of ${MAX_DIR_DEPTH} exceeded`);
  }

  return resolved;
}

/**
 * Sanitize a folder name using the same rules as file sanitization.
 * Returns the sanitized name or throws if the result is empty.
 */
function sanitizeName(name) {
  const sanitized = name
    .replace(/[^a-zA-Z0-9._\-\u00C0-\u017E ]/g, '_')
    .replace(/\s+/g, '_')
    .replace(/^\.+/, '');        // strip leading dots
  if (!sanitized) throw new Error('Invalid name');
  return sanitized;
}

/**
 * Check if an error is a path validation error (traversal, invalid, or depth).
 */
function isPathError(err) {
  return ['Path traversal detected', 'Invalid path', 'Invalid name'].includes(err.message)
    || err.message.startsWith('Maximum directory depth');
}

// ─── Routes ────────────────────────────────────────────────────────────────

// POST /api/login
app.post('/api/login', loginLimiter, (req, res) => {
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

// GET /api/files?path=/optional/subdir
app.get('/api/files', requireAuth, async (req, res) => {
  try {
    const userPath = req.query.path || '';
    const targetDir = resolveSafePath(UPLOADS_DIR, userPath);

    // Verify the target is a directory
    const dirStat = await fs.promises.stat(targetDir);
    if (!dirStat.isDirectory()) {
      return res.status(400).json({ error: 'Path is not a directory' });
    }

    const entries = await fs.promises.readdir(targetDir);
    const files = await Promise.all(
      entries.map(async (name) => {
        const full = path.join(targetDir, name);
        const stat = await fs.promises.stat(full);
        const isDir = stat.isDirectory();
        // Strip timestamp prefix to recover original name (files only)
        const original = isDir ? name : name.replace(/^\d+_/, '');
        // Build the relative path from UPLOADS_DIR for use in other API calls
        const relativePath = path.relative(UPLOADS_DIR, full);
        return {
          saved: relativePath,  // relative path on disk (used for download/delete)
          name: original,       // display name
          type: isDir ? 'directory' : 'file',
          size: isDir ? 0 : stat.size,
          mtime: stat.mtime.toISOString(),
        };
      })
    );
    // Sort: directories first, then by date descending
    files.sort((a, b) => {
      if (a.type !== b.type) return a.type === 'directory' ? -1 : 1;
      return new Date(b.mtime) - new Date(a.mtime);
    });
    res.json(files);
  } catch (err) {
    if (isPathError(err)) {
      return res.status(400).json({ error: err.message });
    }
    if (err.code === 'ENOENT') {
      return res.status(404).json({ error: 'Directory not found' });
    }
    res.status(500).json({ error: 'Failed to list files' });
  }
});

// POST /api/folders
app.post('/api/folders', requireAuth, async (req, res) => {
  try {
    const { path: folderPath } = req.body;
    if (!folderPath || typeof folderPath !== 'string') {
      return res.status(400).json({ error: 'Path is required' });
    }

    // Sanitize the folder name using the same rules as file names
    const rawName = path.basename(folderPath);
    let sanitizedFolderName;
    try {
      sanitizedFolderName = sanitizeName(rawName);
    } catch {
      return res.status(400).json({ error: 'Invalid folder name' });
    }

    // Rebuild path with sanitized folder name
    const parentDir = path.dirname(folderPath);
    const sanitizedPath = parentDir && parentDir !== '.'
      ? path.join(parentDir, sanitizedFolderName)
      : sanitizedFolderName;

    const targetPath = resolveSafePath(UPLOADS_DIR, sanitizedPath);

    // Check if already exists
    try {
      await fs.promises.access(targetPath);
      return res.status(409).json({ error: 'Folder already exists' });
    } catch {
      // Does not exist — good, proceed
    }

    await fs.promises.mkdir(targetPath, { recursive: true });
    const relativePath = path.relative(UPLOADS_DIR, targetPath);
    res.json({ ok: true, path: relativePath });
  } catch (err) {
    if (isPathError(err)) {
      return res.status(400).json({ error: err.message });
    }
    res.status(500).json({ error: 'Failed to create folder' });
  }
});

// POST /api/upload
app.post('/api/upload', requireAuth, upload.array('files', 50), async (req, res) => {
  try {
    if (!req.files?.length) return res.status(400).json({ error: 'No files received' });

    const basePath = req.body.basePath || '';
    let relativePaths = [];

    // Parse relativePaths — sent as repeated form fields (one per file)
    if (req.body.relativePaths) {
      relativePaths = Array.isArray(req.body.relativePaths)
        ? req.body.relativePaths
        : [req.body.relativePaths];
    }

    // Folder upload: move files to correct subdirectories preserving structure
    if (relativePaths.length) {
      if (relativePaths.length !== req.files.length) {
        // Clean up uploaded files on mismatch
        await Promise.all(req.files.map(f => fs.promises.unlink(f.path).catch(() => {})));
        return res.status(400).json({ error: 'Mismatch between files and relative paths' });
      }

      for (let i = 0; i < req.files.length; i++) {
        const relPath = relativePaths[i];
        const dirPart = path.dirname(relPath);
        const filePart = path.basename(relPath);

        // Build target directory: basePath + relative directory structure
        const subDir = basePath ? path.join(basePath, dirPart) : dirPart;
        const targetDir = resolveSafePath(UPLOADS_DIR, subDir);
        await fs.promises.mkdir(targetDir, { recursive: true });

        // Sanitize the original filename and add timestamp prefix
        const sanitized = filePart
          .replace(/[^a-zA-Z0-9._\-\u00C0-\u017E ]/g, '_')
          .replace(/\s+/g, '_');
        const targetFile = path.join(targetDir, `${Date.now()}_${sanitized}`);

        await fs.promises.rename(req.files[i].path, targetFile);
      }
    } else if (basePath) {
      // Regular file upload into a subdirectory (current folder)
      const targetDir = resolveSafePath(UPLOADS_DIR, basePath);
      await fs.promises.mkdir(targetDir, { recursive: true });

      for (const file of req.files) {
        const dest = path.join(targetDir, path.basename(file.path));
        await fs.promises.rename(file.path, dest);
      }
    }
    // If no basePath and no relativePaths, files stay in UPLOADS_DIR (default multer behavior)

    res.json({ uploaded: req.files.length });
  } catch (err) {
    if (isPathError(err)) {
      return res.status(400).json({ error: err.message });
    }
    res.status(500).json({ error: 'Failed to upload files' });
  }
});

// GET /api/download/* (supports subdirectory paths, e.g. /api/download/folder/file.txt)
app.get('/api/download/*', requireAuth, async (req, res) => {
  try {
    const userPath = req.params[0];
    if (!userPath) return res.status(400).json({ error: 'No file specified' });

    const filepath = resolveSafePath(UPLOADS_DIR, userPath);

    try {
      await fs.promises.access(filepath);
    } catch {
      return res.status(404).json({ error: 'File not found' });
    }

    const stat = await fs.promises.stat(filepath);
    if (stat.isDirectory()) {
      return res.status(400).json({ error: 'Cannot download a directory directly' });
    }

    const basename = path.basename(userPath);
    const original = basename.replace(/^\d+_/, '');
    const mimeType = mime.lookup(original) || 'application/octet-stream';

    res.setHeader('Content-Type', mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(original)}`
    );
    res.sendFile(filepath);
  } catch (err) {
    if (isPathError(err)) {
      return res.status(400).json({ error: err.message });
    }
    res.status(500).json({ error: 'Failed to download file' });
  }
});

// GET /api/download-folder?path=/caminho/da/pasta
app.get('/api/download-folder', requireAuth, async (req, res) => {
  try {
    const userPath = req.query.path;
    if (!userPath) return res.status(400).json({ error: 'No path specified' });

    const targetDir = resolveSafePath(UPLOADS_DIR, userPath);

    let stat;
    try {
      stat = await fs.promises.stat(targetDir);
    } catch {
      return res.status(404).json({ error: 'Directory not found' });
    }

    if (!stat.isDirectory()) {
      return res.status(400).json({ error: 'Path is not a directory' });
    }

    const folderName = path.basename(userPath);
    res.setHeader('Content-Type', 'application/zip');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(folderName)}.zip`
    );

    const archive = archiver('zip', { zlib: { level: 5 } });

    archive.on('error', (err) => {
      if (!res.headersSent) {
        res.status(500).json({ error: 'Failed to create ZIP' });
      } else {
        res.end();
      }
    });

    archive.pipe(res);
    archive.directory(targetDir, folderName);
    await archive.finalize();
  } catch (err) {
    if (isPathError(err)) {
      return res.status(400).json({ error: err.message });
    }
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to download folder' });
    }
  }
});

// DELETE /api/files/* (supports subdirectory paths, deletes folders recursively)
app.delete('/api/files/*', requireAuth, async (req, res) => {
  try {
    const userPath = req.params[0];
    if (!userPath) return res.status(400).json({ error: 'No path specified' });

    const filepath = resolveSafePath(UPLOADS_DIR, userPath);

    // Prevent deleting the uploads root itself
    if (filepath === path.resolve(UPLOADS_DIR)) {
      return res.status(400).json({ error: 'Cannot delete root directory' });
    }

    try {
      await fs.promises.access(filepath);
    } catch {
      return res.status(404).json({ error: 'File not found' });
    }

    const stat = await fs.promises.stat(filepath);
    if (stat.isDirectory()) {
      await fs.promises.rm(filepath, { recursive: true });
    } else {
      await fs.promises.unlink(filepath);
    }
    res.json({ ok: true });
  } catch (err) {
    if (isPathError(err)) {
      return res.status(400).json({ error: err.message });
    }
    res.status(500).json({ error: 'Failed to delete file' });
  }
});

// Catch-all → SPA
app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Global error handler — catches unhandled errors from all routes/middleware
app.use((err, _req, res, _next) => {
  console.error('Unhandled error:', err);
  if (!res.headersSent) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`FileShare running on port ${PORT}`);
});
