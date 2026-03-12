'use strict';

const { isPathError } = require('../helpers/path');
const fileService = require('../services/file.service');

async function list(req, res) {
  try {
    const files = await fileService.listFiles(req.query.path);
    res.json(files);
  } catch (err) {
    if (isPathError(err)) return res.status(400).json({ error: err.message });
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message });
    if (err.code === 'ENOENT') return res.status(404).json({ error: 'Directory not found' });
    res.status(500).json({ error: 'Failed to list files' });
  }
}

async function download(req, res) {
  try {
    const { filepath, original, mimeType } = await fileService.resolveDownload(req.params[0]);
    res.setHeader('Content-Type', mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(original)}`
    );
    res.sendFile(filepath);
  } catch (err) {
    if (isPathError(err)) return res.status(400).json({ error: err.message });
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message });
    res.status(500).json({ error: 'Failed to download file' });
  }
}

async function remove(req, res) {
  try {
    await fileService.deleteFile(req.params[0]);
    res.json({ ok: true });
  } catch (err) {
    if (isPathError(err)) return res.status(400).json({ error: err.message });
    if (err.statusCode) return res.status(err.statusCode).json({ error: err.message });
    res.status(500).json({ error: 'Failed to delete file' });
  }
}

module.exports = { list, download, remove };
