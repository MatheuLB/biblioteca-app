const bcrypt = require('bcrypt');
const db = require('../db');

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 15 * 60 * 1000; // janela de contagem de tentativas
const LOCKOUT_MS = 15 * 60 * 1000; // tempo de bloqueio após exceder o limite

// Contador simples em memória de tentativas de login por IP. Como é um app
// de usuário único, isso já é suficiente para dificultar força bruta na
// senha sem precisar de dependências novas ou de um banco extra.
const loginAttempts = new Map();

function getPasswordHash() {
  const row = db.prepare('SELECT value FROM config WHERE key = ?').get('password_hash');
  return row ? row.value : null;
}

function isPasswordSet() {
  return !!getPasswordHash();
}

// bcrypt.compare (sem callback) retorna uma Promise, então usamos a versão
// assíncrona em vez de compareSync para não bloquear o event loop do Node
// a cada tentativa de login.
async function verifyPassword(password) {
  const hash = getPasswordHash();
  if (!hash) return false;
  return bcrypt.compare(password, hash);
}

function isRateLimited(ip) {
  const entry = loginAttempts.get(ip);
  if (!entry) return false;
  return !!(entry.lockedUntil && entry.lockedUntil > Date.now());
}

function registerFailedAttempt(ip) {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now - entry.firstAttemptAt > WINDOW_MS) {
    loginAttempts.set(ip, { count: 1, firstAttemptAt: now, lockedUntil: null });
    return;
  }
  entry.count += 1;
  if (entry.count >= MAX_ATTEMPTS) {
    entry.lockedUntil = now + LOCKOUT_MS;
  }
}

function clearAttempts(ip) {
  loginAttempts.delete(ip);
}

// Limpeza periódica para o Map não crescer indefinidamente. unref() evita
// que esse timer impeça o processo de encerrar normalmente.
setInterval(() => {
  const now = Date.now();
  for (const [ip, entry] of loginAttempts) {
    const expired = (!entry.lockedUntil || entry.lockedUntil < now) && now - entry.firstAttemptAt > WINDOW_MS;
    if (expired) loginAttempts.delete(ip);
  }
}, WINDOW_MS).unref();

function requireAuth(req, res, next) {
  if (req.session && req.session.authenticated) {
    return next();
  }
  return res.redirect('/login');
}

module.exports = {
  isPasswordSet,
  verifyPassword,
  requireAuth,
  isRateLimited,
  registerFailedAttempt,
  clearAttempts,
};
