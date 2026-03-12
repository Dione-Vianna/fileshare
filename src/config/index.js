'use strict';

const path = require('path');

const PORT = process.env.PORT || 3000;
const PIN_CODE = process.env.PIN_CODE || '123456';
const SESSION_SECRET = process.env.SESSION_SECRET || 'fallback_secret_change_me';
const UPLOADS_DIR = path.join(__dirname, '..', '..', 'uploads');
const JWT_EXPIRY = '7d';
const COOKIE_MAX_AGE = 7 * 24 * 60 * 60 * 1000; // 7 days
const MAX_DIR_DEPTH = 10;

// Warn if SESSION_SECRET is using the default value
if (SESSION_SECRET === 'fallback_secret_change_me') {
  console.warn(
    '\x1b[33m⚠  WARNING: SESSION_SECRET is using the default value. ' +
    'Set the SESSION_SECRET environment variable to a secure random string before deploying to production.\x1b[0m'
  );
}

module.exports = {
  PORT,
  PIN_CODE,
  SESSION_SECRET,
  UPLOADS_DIR,
  JWT_EXPIRY,
  COOKIE_MAX_AGE,
  MAX_DIR_DEPTH,
};
