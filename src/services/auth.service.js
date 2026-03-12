'use strict';

const jwt = require('jsonwebtoken');
const { PIN_CODE, SESSION_SECRET, JWT_EXPIRY } = require('../config');

function validatePin(pin) {
  return pin && String(pin) === String(PIN_CODE);
}

function generateToken() {
  return jwt.sign({ authenticated: true }, SESSION_SECRET, { expiresIn: JWT_EXPIRY });
}

module.exports = { validatePin, generateToken };
