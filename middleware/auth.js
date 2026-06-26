const bcrypt = require('bcrypt');
const db = require('../db');

function getPasswordHash() {
  const row = db.prepare('SELECT value FROM config WHERE key = ?').get('password_hash');
  return row ? row.value : null;
}

function isPasswordSet() {
  return !!getPasswordHash();
}

function verifyPassword(password) {
  const hash = getPasswordHash();
  if (!hash) return false;
  return bcrypt.compareSync(password, hash);
}

function requireAuth(req, res, next) {
  if (req.session && req.session.authenticated) {
    return next();
  }
  return res.redirect('/login');
}

module.exports = { isPasswordSet, verifyPassword, requireAuth };
