const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const DEV_FALLBACK_SECRET = 'lunchmate_dev_jwt_secret_minimum_32_characters_2026';

/**
 * Resolves JWT signing secret and fails fast in production if unset or < 32 chars.
 */
function getJwtSecret() {
  const secret = process.env.JWT_SECRET || '';
  if (process.env.NODE_ENV === 'production') {
    if (!secret || secret.length < 32) {
      throw new Error('FATAL: JWT_SECRET must be set with at least 32 characters in production.');
    }
    return secret;
  }
  return secret.length >= 16 ? secret : DEV_FALLBACK_SECRET;
}

function assertProductionSecrets() {
  if (process.env.NODE_ENV === 'production') {
    getJwtSecret();
  }
}

/**
 * Hashes a user password with Node built-in scrypt and a random 16-byte salt.
 */
function hashPassword(password) {
  const raw = String(password || '');
  if (raw.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(raw, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

/**
 * Constant-time verification of a password against a stored `scrypt$salt$hash` string.
 */
function verifyPassword(password, storedHash) {
  if (!password || !storedHash || typeof storedHash !== 'string') return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hexHash] = parts;
  if (!salt || !hexHash) return false;
  try {
    const derivedBuf = crypto.scryptSync(String(password), salt, 64);
    const storedBuf = Buffer.from(hexHash, 'hex');
    if (derivedBuf.length !== storedBuf.length) return false;
    return crypto.timingSafeEqual(derivedBuf, storedBuf);
  } catch (_) {
    return false;
  }
}

function issueAuthJwt(user, expiresIn = '7d') {
  return jwt.sign(
    {
      sub: user.id,
      role: user.role,
      phone: user.phone,
      name: user.name,
    },
    getJwtSecret(),
    { algorithm: 'HS256', expiresIn }
  );
}

function verifyAuthJwt(token) {
  return jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
}

module.exports = {
  getJwtSecret,
  assertProductionSecrets,
  hashPassword,
  verifyPassword,
  issueAuthJwt,
  verifyAuthJwt,
};
