'use strict';

const fs = require('fs');
const path = require('path');
const mime = require('mime-types');
const { UPLOADS_DIR } = require('../config');
const { resolveSafePath } = require('../helpers/path');

/**
 * List files and folders in a directory.
 * Returns sorted array: directories first, then by date descending.
 */
async function listFiles(userPath) {
  const targetDir = resolveSafePath(UPLOADS_DIR, userPath || '');

  const dirStat = await fs.promises.stat(targetDir);
  if (!dirStat.isDirectory()) {
    const err = new Error('Path is not a directory');
    err.statusCode = 400;
    throw err;
  }

  const entries = await fs.promises.readdir(targetDir);
  const files = await Promise.all(
    entries.map(async (name) => {
      const full = path.join(targetDir, name);
      const stat = await fs.promises.stat(full);
      const isDir = stat.isDirectory();
      const original = isDir ? name : name.replace(/^\d+_/, '');
      const relativePath = path.relative(UPLOADS_DIR, full);
      return {
        saved: relativePath,
        name: original,
        type: isDir ? 'directory' : 'file',
        size: isDir ? 0 : stat.size,
        mtime: stat.mtime.toISOString(),
      };
    })
  );

  files.sort((a, b) => {
    if (a.type !== b.type) return a.type === 'directory' ? -1 : 1;
    return new Date(b.mtime) - new Date(a.mtime);
  });

  return files;
}

/**
 * Resolve a file for download. Returns { filepath, original, mimeType }.
 */
async function resolveDownload(userPath) {
  if (!userPath) {
    const err = new Error('No file specified');
    err.statusCode = 400;
    throw err;
  }

  const filepath = resolveSafePath(UPLOADS_DIR, userPath);

  try {
    await fs.promises.access(filepath);
  } catch {
    const err = new Error('File not found');
    err.statusCode = 404;
    throw err;
  }

  const stat = await fs.promises.stat(filepath);
  if (stat.isDirectory()) {
    const err = new Error('Cannot download a directory directly');
    err.statusCode = 400;
    throw err;
  }

  const basename = path.basename(userPath);
  const original = basename.replace(/^\d+_/, '');
  const mimeType = mime.lookup(original) || 'application/octet-stream';

  return { filepath, original, mimeType };
}

/**
 * Delete a file or folder (recursively).
 */
async function deleteFile(userPath) {
  if (!userPath) {
    const err = new Error('No path specified');
    err.statusCode = 400;
    throw err;
  }

  const filepath = resolveSafePath(UPLOADS_DIR, userPath);

  if (filepath === path.resolve(UPLOADS_DIR)) {
    const err = new Error('Cannot delete root directory');
    err.statusCode = 400;
    throw err;
  }

  try {
    await fs.promises.access(filepath);
  } catch {
    const err = new Error('File not found');
    err.statusCode = 404;
    throw err;
  }

  const stat = await fs.promises.stat(filepath);
  if (stat.isDirectory()) {
    await fs.promises.rm(filepath, { recursive: true });
  } else {
    await fs.promises.unlink(filepath);
  }
}

module.exports = { listFiles, resolveDownload, deleteFile };
