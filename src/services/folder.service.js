'use strict';

const fs = require('fs');
const path = require('path');
const archiver = require('archiver');
const { UPLOADS_DIR } = require('../config');
const { resolveSafePath, sanitizeName } = require('../helpers/path');

/**
 * Create a new folder. Returns the relative path of the created folder.
 */
async function createFolder(folderPath) {
  if (!folderPath || typeof folderPath !== 'string') {
    const err = new Error('Path is required');
    err.statusCode = 400;
    throw err;
  }

  const rawName = path.basename(folderPath);
  const sanitizedFolderName = sanitizeName(rawName);

  const parentDir = path.dirname(folderPath);
  const sanitizedPath = parentDir && parentDir !== '.'
    ? path.join(parentDir, sanitizedFolderName)
    : sanitizedFolderName;

  const targetPath = resolveSafePath(UPLOADS_DIR, sanitizedPath);

  try {
    await fs.promises.access(targetPath);
    const err = new Error('Folder already exists');
    err.statusCode = 409;
    throw err;
  } catch (e) {
    if (e.statusCode === 409) throw e;
    // Does not exist — good, proceed
  }

  await fs.promises.mkdir(targetPath, { recursive: true });
  return path.relative(UPLOADS_DIR, targetPath);
}

/**
 * Stream a folder as a ZIP archive to the response.
 */
async function streamFolderAsZip(userPath, res) {
  if (!userPath) {
    const err = new Error('No path specified');
    err.statusCode = 400;
    throw err;
  }

  const targetDir = resolveSafePath(UPLOADS_DIR, userPath);

  let stat;
  try {
    stat = await fs.promises.stat(targetDir);
  } catch {
    const err = new Error('Directory not found');
    err.statusCode = 404;
    throw err;
  }

  if (!stat.isDirectory()) {
    const err = new Error('Path is not a directory');
    err.statusCode = 400;
    throw err;
  }

  const folderName = path.basename(userPath);
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename*=UTF-8''${encodeURIComponent(folderName)}.zip`
  );

  const archive = archiver('zip', { zlib: { level: 5 } });

  archive.on('error', () => {
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to create ZIP' });
    } else {
      res.end();
    }
  });

  archive.pipe(res);
  archive.directory(targetDir, folderName);
  await archive.finalize();
}

module.exports = { createFolder, streamFolderAsZip };
