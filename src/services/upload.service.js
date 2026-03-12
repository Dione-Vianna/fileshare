'use strict';

const fs = require('fs');
const path = require('path');
const { UPLOADS_DIR } = require('../config');
const { resolveSafePath } = require('../helpers/path');

/**
 * Process uploaded files — move them to the correct directory,
 * preserving folder structure when relativePaths are provided.
 */
async function processUpload(files, basePath, relativePaths) {
  if (!files?.length) {
    const err = new Error('No files received');
    err.statusCode = 400;
    throw err;
  }

  // Folder upload: move files to correct subdirectories preserving structure
  if (relativePaths.length) {
    if (relativePaths.length !== files.length) {
      await Promise.all(files.map(f => fs.promises.unlink(f.path).catch(() => {})));
      const err = new Error('Mismatch between files and relative paths');
      err.statusCode = 400;
      throw err;
    }

    for (let i = 0; i < files.length; i++) {
      const relPath = relativePaths[i];
      const dirPart = path.dirname(relPath);
      const filePart = path.basename(relPath);

      const subDir = basePath ? path.join(basePath, dirPart) : dirPart;
      const targetDir = resolveSafePath(UPLOADS_DIR, subDir);
      await fs.promises.mkdir(targetDir, { recursive: true });

      const sanitized = filePart
        .replace(/[^a-zA-Z0-9._\-\u00C0-\u017E ]/g, '_')
        .replace(/\s+/g, '_');
      const targetFile = path.join(targetDir, `${Date.now()}_${sanitized}`);

      await fs.promises.rename(files[i].path, targetFile);
    }
  } else if (basePath) {
    // Regular file upload into a subdirectory (current folder)
    const targetDir = resolveSafePath(UPLOADS_DIR, basePath);
    await fs.promises.mkdir(targetDir, { recursive: true });

    for (const file of files) {
      const dest = path.join(targetDir, path.basename(file.path));
      await fs.promises.rename(file.path, dest);
    }
  }
  // If no basePath and no relativePaths, files stay in UPLOADS_DIR (default multer behavior)

  return files.length;
}

module.exports = { processUpload };
