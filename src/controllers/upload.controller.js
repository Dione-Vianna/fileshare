'use strict';

const { isPathError } = require('../helpers/path');
const uploadService = require('../services/upload.service');

async function upload(req, res) {
  try {
    const basePath = req.body.basePath || '';
    let relativePaths = [];

    if (req.body.relativePaths) {
      relativePaths = Array.isArray(req.body.relativePaths)
        ? req.body.relativePaths
        : [req.body.relativePaths];
    }

    const count = await uploadService.processUpload(req.files, basePath, relativePaths);
    res.json({ uploaded: count });
  } catch (err) {
    if (isPathError(err)) return res.status(400).json({ error: err.message });
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message });
    res.status(500).json({ error: 'Failed to upload files' });
  }
}

module.exports = { upload };
