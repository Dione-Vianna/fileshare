'use strict';

const { isPathError } = require('../helpers/path');
const folderService = require('../services/folder.service');

async function create(req, res) {
  try {
    const relativePath = await folderService.createFolder(req.body.path);
    res.json({ ok: true, path: relativePath });
  } catch (err) {
    if (err.message === 'Invalid name') return res.status(400).json({ error: 'Invalid folder name' });
    if (isPathError(err)) return res.status(400).json({ error: err.message });
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message });
    res.status(500).json({ error: 'Failed to create folder' });
  }
}

async function downloadAsZip(req, res) {
  try {
    await folderService.streamFolderAsZip(req.query.path, res);
  } catch (err) {
    if (isPathError(err)) return res.status(400).json({ error: err.message });
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message });
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to download folder' });
    }
  }
}

module.exports = { create, downloadAsZip };
