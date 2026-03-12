'use strict';

const jwt = require('jsonwebtoken');
const { SESSION_SECRET } = require('../config');

/**
 * Express middleware that requires a valid JWT token in cookies.
 * Attaches decoded payload to req.user on success.
 */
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

module.exports = { requireAuth };
