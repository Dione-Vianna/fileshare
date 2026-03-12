'use strict';

const path = require('path');
const { MAX_DIR_DEPTH } = require('../config');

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

module.exports = { resolveSafePath, sanitizeName, isPathError };
