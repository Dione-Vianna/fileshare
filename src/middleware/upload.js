'use strict';

const multer = require('multer');
const { UPLOADS_DIR } = require('../config');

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

module.exports = { upload };
