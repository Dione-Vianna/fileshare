'use strict';

const { COOKIE_MAX_AGE } = require('../config');
const authService = require('../services/auth.service');

function login(req, res) {
  const { pin } = req.body;
  if (!authService.validatePin(pin)) {
    return res.status(401).json({ error: 'Invalid PIN' });
  }

  const token = authService.generateToken();
  res
    .cookie('token', token, {
      httpOnly: true,
      sameSite: 'strict',
      maxAge: COOKIE_MAX_AGE,
    })
    .json({ ok: true });
}

function logout(_req, res) {
  res.clearCookie('token').json({ ok: true });
}

function me(_req, res) {
  res.json({ authenticated: true });
}

module.exports = { login, logout, me };
